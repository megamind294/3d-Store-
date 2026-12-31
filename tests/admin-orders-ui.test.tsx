import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {AdminOrders} from '../components/admin/AdminOrders';

afterEach(() => vi.unstubAllGlobals());

const order = {
  id: 'order-one', createdAt: '2026-12-31T12:00:00.000Z', status: 'PLACED', totalGrosz: 5900,
  items: [{productId: 'arc', productName: 'Arc One', quantity: 1}], statusHistory: [],
};
const list = (status = order.status) => Response.json({orders: [{...order, status}]});

describe('browser order administration', () => {
  it('filters orders and hides controls for terminal states', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(list()).mockResolvedValueOnce(list('COMPLETED'));
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminOrders/>);
    expect(await screen.findByRole('button', {name: 'Start processing'})).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Order status'), {target: {value: 'COMPLETED'}});
    expect(await screen.findByRole('heading', {name: /Completed/})).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/admin/orders?offset=0&status=COMPLETED', expect.anything());
    expect(screen.queryByRole('button', {name: 'Cancel order'})).not.toBeInTheDocument();
  });

  it('asks before cancelling and hides stale controls until refresh', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(list())
      .mockResolvedValueOnce(new Response(null, {status: 409})).mockResolvedValueOnce(list('CANCELLED'));
    vi.stubGlobal('fetch', fetchMock);
    render(<AdminOrders/>);
    fireEvent.click(await screen.findByRole('button', {name: 'Cancel order'}));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {name: 'Confirm cancellation'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Refresh orders before retrying');
    expect(fetchMock).toHaveBeenCalledWith('/api/admin/orders', expect.objectContaining({
      method: 'POST', body: JSON.stringify({orderId: 'order-one', from: 'PLACED', to: 'CANCELLED'}),
    }));
    expect(screen.queryByRole('button', {name: 'Cancel order'})).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Refresh orders'}));
    expect(await screen.findByRole('heading', {name: /Cancelled/})).toBeInTheDocument();
  });
});
