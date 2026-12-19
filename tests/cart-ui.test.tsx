import {render, screen, waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {CartProvider} from '../components/cart/CartProvider';
import {CartStatus} from '../components/cart/CartStatus';
import {ProductFallback} from '../components/shop/ProductFallback';
import {CART_STORAGE_KEY} from '../lib/cart/storage';
import {formatPrice} from '../lib/catalog/format';
import type {CatalogProduct} from '../lib/catalog/types';

const product: CatalogProduct = {
  id: 'prod-arc-one', slug: 'arc-one-headphones', name: 'Arc One Headphones', description: 'Spatial audio.',
  priceGrosz: 1, inStock: true, category: {slug: 'audio', name: 'Audio'}, accent: '#8b5cf6', scenePosition: null,
};

const quote = {
  currency: 'PLN', subtotalGrosz: 89900,
  items: [{productId: product.id, slug: product.slug, name: product.name, quantity: 1, unitPriceGrosz: 89900, lineTotalGrosz: 89900, inStock: true, canFulfill: true}],
  conflicts: [],
};

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(quote), {status: 200})));
});

afterEach(() => vi.unstubAllGlobals());

describe('persistent cart experience', () => {
  it('adds a product, persists its ID and opens an authoritative quote', async () => {
    const user = userEvent.setup();
    render(<CartProvider><ProductFallback products={[product]}/><CartStatus/></CartProvider>);

    await user.click(screen.getByRole('button', {name: 'Add Arc One Headphones to cart'}));
    expect(screen.getByRole('button', {name: 'Open cart, 1 item'})).toBeInTheDocument();
    await waitFor(() => expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!)).toEqual({
      version: 1, items: [{productId: product.id, quantity: 1}],
    }));

    await user.click(screen.getByRole('button', {name: 'Open cart, 1 item'}));
    expect(await screen.findByRole('dialog', {name: 'Shopping cart'})).toBeInTheDocument();
    expect(await screen.findAllByText(formatPrice(89900))).not.toHaveLength(0);
    expect(screen.getByText('Simulated checkout — no payment is taken.')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith('/api/cart/quote', expect.objectContaining({method: 'POST'}));
  });

  it('rehydrates, updates, removes and closes with conventional controls', async () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({version: 1, items: [{productId: product.id, quantity: 2}]}));
    const user = userEvent.setup();
    render(<CartProvider><CartStatus/></CartProvider>);

    const trigger = await screen.findByRole('button', {name: 'Open cart, 2 items'});
    await user.click(trigger);
    const quantity = await screen.findByRole('spinbutton', {name: 'Quantity for Arc One Headphones'});
    await user.clear(quantity);
    await user.type(quantity, '3');
    expect(screen.getByRole('button', {name: 'Open cart, 3 items'})).toBeInTheDocument();

    await user.click(screen.getByRole('button', {name: 'Remove Arc One Headphones from cart'}));
    expect(screen.getByText('Your cart is empty.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', {name: 'Close cart'}));
    expect(screen.queryByRole('dialog', {name: 'Shopping cart'})).not.toBeInTheDocument();
  });

  it('shows a recoverable quote failure without losing the local cart', async () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({version: 1, items: [{productId: product.id, quantity: 1}]}));
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', {status: 503})));
    const user = userEvent.setup();
    render(<CartProvider><CartStatus/></CartProvider>);

    await user.click(await screen.findByRole('button', {name: 'Open cart, 1 item'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not refresh cart prices');
    expect(screen.getByRole('button', {name: 'Open cart, 1 item'})).toBeInTheDocument();
  });

  it('contains malformed successful responses and restores trigger focus on close', async () => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify({version: 1, items: [{productId: product.id, quantity: 1}]}));
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', {status: 200})));
    const user = userEvent.setup();
    render(<CartProvider><CartStatus/></CartProvider>);

    const trigger = await screen.findByRole('button', {name: 'Open cart, 1 item'});
    await user.click(trigger);
    const close = screen.getByRole('button', {name: 'Close cart'});
    await waitFor(() => expect(close).toHaveFocus());
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not refresh cart prices');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', {name: 'Shopping cart'})).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
