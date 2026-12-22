import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CartProvider} from '../components/cart/CartProvider';
import {CartStatus} from '../components/cart/CartStatus';
import {CART_STORAGE_KEY} from '../lib/cart/storage';
import {CHECKOUT_STORAGE_KEY} from '../lib/checkout/storage';

const productId = 'prod-arc-one';
const quote = {
  currency: 'PLN', subtotalGrosz: 89900,
  items: [{productId, slug: 'arc-one', name: 'Arc One Headphones', quantity: 1, unitPriceGrosz: 89900, lineTotalGrosz: 89900, inStock: true, canFulfill: true}],
  conflicts: [],
};
const checkoutResult = {
  order: {
    id: 'order-verified-1', status: 'PLACED', currency: 'PLN', subtotalGrosz: 89900, totalGrosz: 89900,
    createdAt: '2026-12-21T12:00:00.000Z',
    items: [{productId, productName: 'Arc One Headphones', unitPriceGrosz: 89900, quantity: 1, lineTotalGrosz: 89900}],
  },
  receiptToken: 'private-receipt-token', replayed: false,
};

function seedCart() {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({version: 1, items: [{productId, quantity: 1}]}));
}

async function openQuotedCart(user: ReturnType<typeof userEvent.setup>) {
  render(<CartProvider><CartStatus/></CartProvider>);
  await user.click(await screen.findByRole('button', {name: 'Open cart, 1 item'}));
  await waitFor(() => expect(screen.getByRole('button', {name: 'Continue to simulated checkout'})).toBeEnabled());
}

beforeEach(() => {
  localStorage.clear();
  seedCart();
});

afterEach(() => vi.unstubAllGlobals());

describe('simulated checkout experience', () => {
  it('reviews, creates, persists, and renders a no-payment receipt', async () => {
    const fetchMock = vi.fn(async (...args: Parameters<typeof fetch>) => String(args[0]).includes('/api/checkout')
      ? new Response(JSON.stringify(checkoutResult), {status: 201, headers: {'content-type': 'application/json'}})
      : new Response(JSON.stringify(quote), {status: 200, headers: {'content-type': 'application/json'}}));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    await openQuotedCart(user);

    await user.click(screen.getByRole('button', {name: 'Continue to simulated checkout'}));
    const reviewHeading = screen.getByRole('heading', {name: 'Review simulated order'});
    expect(reviewHeading).toBeInTheDocument();
    await waitFor(() => expect(reviewHeading).toHaveFocus());
    expect(screen.getByText('No card details are collected and no payment is taken.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Place simulated order'}));

    const receiptHeading = await screen.findByRole('heading', {name: 'Simulated order placed'});
    await waitFor(() => expect(receiptHeading).toHaveFocus());
    expect(screen.getByText('order-verified-1')).toBeInTheDocument();
    expect(screen.getByText('This was a demonstration. You were not charged.')).toBeInTheDocument();
    const checkoutCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/api/checkout'))!;
    const submitted = JSON.parse((checkoutCall[1] as RequestInit).body as string);
    expect(submitted.items).toEqual([{productId, quantity: 1}]);
    expect(submitted.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!)).toEqual({version: 1, items: []});
    expect(JSON.parse(localStorage.getItem(CHECKOUT_STORAGE_KEY)!)).toMatchObject({
      version: 1, pending: null, receipts: [{orderId: 'order-verified-1', receiptToken: 'private-receipt-token', totalGrosz: 89900}],
    });
    await user.click(screen.getByRole('button', {name: 'Close cart'}));
    await user.click(screen.getByRole('button', {name: 'Open cart, 0 items'}));
    expect(screen.getByRole('region', {name: 'Recent simulated receipts'})).toHaveTextContent('order-verified-1');
  });

  it('preserves the cart and returns to reviewable state after an inventory conflict', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => String(url).includes('/api/checkout')
      ? new Response(JSON.stringify({error: 'Inventory conflict.', conflicts: [{productId, code: 'out_of_stock'}]}), {status: 409})
      : new Response(JSON.stringify(quote), {status: 200})));
    const user = userEvent.setup();
    await openQuotedCart(user);
    await user.click(screen.getByRole('button', {name: 'Continue to simulated checkout'}));
    await user.click(screen.getByRole('button', {name: 'Place simulated order'}));

    expect(await screen.findByRole('alert')).toHaveTextContent('Inventory changed before checkout');
    expect(screen.getByRole('button', {name: 'Open cart, 1 item'})).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!)).toEqual({version: 1, items: [{productId, quantity: 1}]});
  });

  it('reuses the pending idempotency key when an uncertain request is retried', async () => {
    let checkoutAttempts = 0;
    const submittedKeys: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      if (!String(url).includes('/api/checkout')) return new Response(JSON.stringify(quote), {status: 200});
      submittedKeys.push(JSON.parse(init?.body as string).idempotencyKey);
      checkoutAttempts += 1;
      if (checkoutAttempts === 1) throw new TypeError('connection lost after submit');
      return new Response(JSON.stringify({...checkoutResult, replayed: true}), {status: 200});
    }));
    const user = userEvent.setup();
    await openQuotedCart(user);
    await user.click(screen.getByRole('button', {name: 'Continue to simulated checkout'}));
    await user.click(screen.getByRole('button', {name: 'Place simulated order'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not confirm');
    await user.click(screen.getByRole('button', {name: 'Try simulated checkout again'}));

    expect(await screen.findByRole('heading', {name: 'Simulated order placed'})).toBeInTheDocument();
    expect(submittedKeys).toHaveLength(2);
    expect(submittedKeys[1]).toBe(submittedKeys[0]);
  });

  it('contains a malformed success response without clearing the cart', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string | URL | Request) => String(url).includes('/api/checkout')
      ? new Response('{}', {status: 201})
      : new Response(JSON.stringify(quote), {status: 200})));
    const user = userEvent.setup();
    await openQuotedCart(user);
    await user.click(screen.getByRole('button', {name: 'Continue to simulated checkout'}));
    await user.click(screen.getByRole('button', {name: 'Place simulated order'}));

    expect(await screen.findByRole('alert')).toHaveTextContent('could not confirm');
    expect(screen.getByRole('button', {name: 'Open cart, 1 item'})).toBeInTheDocument();
  });

  it('recovers a saved receipt by POST body without exposing its token in the URL', async () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({version: 1, items: []}));
    localStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify({
      version: 1, pending: null,
      receipts: [{orderId: 'order-verified-1', receiptToken: 'private-receipt-token', createdAt: checkoutResult.order.createdAt, totalGrosz: 89900}],
    }));
    const fetchMock = vi.fn(async (...args: Parameters<typeof fetch>) => {
      void args;
      return new Response(JSON.stringify({order: checkoutResult.order}), {status: 200});
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<CartProvider><CartStatus/></CartProvider>);

    await user.click(await screen.findByRole('button', {name: 'Open cart, 0 items'}));
    await user.click(screen.getByRole('button', {name: 'View receipt order-verified-1'}));
    expect(await screen.findByRole('heading', {name: 'Recovered simulated receipt'})).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/receipts');
    expect(String(url)).not.toContain('private-receipt-token');
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({receiptToken: 'private-receipt-token'});
  });
});
