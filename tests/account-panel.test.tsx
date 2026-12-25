import {fireEvent, render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {AccountPanel} from '../components/account/AccountPanel';

afterEach(() => vi.unstubAllGlobals());

const guest = () => Response.json({user: null});
const signedIn = () => Response.json({user: {email: 'shopper@example.com'}});
const orders = () => Response.json({orders: [{
  id: 'order-1', createdAt: '2026-12-25T12:00:00.000Z', status: 'PLACED', totalGrosz: 2500,
  items: [{productId: 'arc', productName: 'Arc One', quantity: 2}],
}]});

describe('customer account', () => {
  it('registers via POST, checks the server session, shows orders, and clears them on sign-out', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(guest())
      .mockResolvedValueOnce(new Response(null, {status: 201}))
      .mockResolvedValueOnce(signedIn()).mockResolvedValueOnce(orders())
      .mockResolvedValueOnce(new Response(null, {status: 204})).mockResolvedValueOnce(guest());
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<AccountPanel/>);

    await user.click(await screen.findByRole('button', {name: 'Create an account'}));
    const email = screen.getByLabelText('Email');
    const form = email.closest('form')!;
    expect(form).toHaveAttribute('method', 'post');
    await user.type(email, 'shopper@example.com');
    await user.type(screen.getByLabelText('Password'), 'demo-password-value');
    fireEvent.submit(form);
    expect(await screen.findByRole('heading', {name: 'Recent simulated orders'})).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({
      method: 'POST', body: JSON.stringify({email: 'shopper@example.com', password: 'demo-password-value'}),
    }));
    await user.click(screen.getByText(/Placed.*25 zł/));
    expect(screen.getByText('2 × Arc One')).toBeVisible();
    await user.click(screen.getByRole('button', {name: 'Sign out'}));
    expect(await screen.findByRole('heading', {name: 'Sign in'})).toBeInTheDocument();
    expect(screen.queryByText('2 × Arc One')).not.toBeInTheDocument();
  });

  it('handles throttled sign-in without attempting to load orders', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(guest()).mockResolvedValueOnce(new Response(null, {status: 429}));
    vi.stubGlobal('fetch', fetchMock);
    render(<AccountPanel/>);
    fireEvent.submit((await screen.findByLabelText('Email')).closest('form')!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('recovers from an unavailable history without treating it as an empty order list', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(signedIn())
      .mockResolvedValueOnce(new Response(null, {status: 503})).mockResolvedValueOnce(signedIn()).mockResolvedValueOnce(orders()));
    const user = userEvent.setup();
    render(<AccountPanel/>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Order history is temporarily unavailable');
    await user.click(screen.getByRole('button', {name: 'Retry order history'}));
    expect(await screen.findByText(/Placed.*25 zł/)).toBeInTheDocument();
  });
});
