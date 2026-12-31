'use client';

import {useEffect, useState} from 'react';
import {z} from 'zod';
import {allowedTransitions, orderStatus, type OrderStatus} from '../../lib/admin/order-states';
import {formatPrice} from '../../lib/catalog/format';

const endpoint = '/api/admin/orders';
const labels: Record<OrderStatus, string> = {PLACED: 'Placed', PROCESSING: 'Processing', COMPLETED: 'Completed', CANCELLED: 'Cancelled'};
const actions: Record<OrderStatus, string> = {PLACED: 'Place order', PROCESSING: 'Start processing', COMPLETED: 'Mark completed', CANCELLED: 'Cancel order'};
const listSchema = z.object({orders: z.array(z.object({
  id: z.string(), createdAt: z.iso.datetime(), status: orderStatus, totalGrosz: z.number().int().nonnegative(),
  items: z.array(z.object({productId: z.string(), productName: z.string(), quantity: z.number().int().positive()})),
  statusHistory: z.array(z.object({newStatus: orderStatus, actor: z.string(), createdAt: z.iso.datetime()})),
})).max(25)});

type Row = z.infer<typeof listSchema>['orders'][number];

function showError(status: number) {
  if (status === 401) return 'Your session ended. Sign in again.';
  if (status === 403) return 'Administrator access is required.';
  if (status === 409) return 'The order changed or stock could not be restored. Refresh orders before retrying.';
  return 'Could not confirm the request. Refresh orders before retrying.';
}

export function AdminOrders() {
  const [status, setStatus] = useState<OrderStatus | ''>('');
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [orders, setOrders] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{error: boolean; text: string} | null>(null);
  const [candidate, setCandidate] = useState<Row | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({offset: String(offset)});
    if (status) params.set('status', status);
    void (async () => {
      try {
        const response = await fetch(endpoint + '?' + params, {cache: 'no-store', signal: controller.signal});
        if (!response.ok) {
          if (!controller.signal.aborted) setNotice({error: true, text: showError(response.status)});
          return;
        }
        const list = listSchema.parse(await response.json());
        if (!controller.signal.aborted) setOrders(list.orders);
      } catch {
        if (!controller.signal.aborted) setNotice({error: true, text: showError(0)});
      }
    })();
    return () => controller.abort();
  }, [offset, revision, status]);

  function clearList() {
    setOrders(null);
    setCandidate(null);
    setNotice(null);
  }

  async function change(order: Row, to: OrderStatus) {
    if (!orders || busy) return;
    setBusy(true);
    clearList();
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({orderId: order.id, from: order.status, to}),
      });
      if (!response.ok) {
        setNotice({error: true, text: showError(response.status)});
        return;
      }
      setNotice({error: false, text: 'Order updated.'});
      setRevision((value) => value + 1);
    } catch {
      setNotice({error: true, text: showError(0)});
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="hero-actions">
      <label>Order status <select value={status} disabled={busy} onChange={(event) => {
        clearList();
        setOffset(0);
        setStatus(event.target.value as OrderStatus | '');
      }}>
        <option value="">All statuses</option>
        {orderStatus.options.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
      </select></label>
      <button className="secondary-button" disabled={busy} onClick={() => {clearList(); setRevision((value) => value + 1);}}>Refresh orders</button>
    </div>
    {notice && <p role={notice.error ? 'alert' : 'status'}>{notice.text}</p>}
    {!orders && !notice?.error && <p role="status">{busy ? 'Updating order…' : 'Loading orders…'}</p>}
    {orders?.length === 0 && <p>No orders on this page.</p>}
    {orders?.map((order) => <article className="account-card" key={order.id}>
      <h2>{labels[order.status]} · {formatPrice(order.totalGrosz)}</h2>
      <p>Order <code>{order.id}</code> · <time dateTime={order.createdAt}>{order.createdAt.slice(0, 10)}</time></p>
      <ul>{order.items.map((item) => <li key={item.productId}>{item.quantity} × {item.productName}</li>)}</ul>
      <details>
        <summary>Recent status history</summary>
        <ul>{order.statusHistory.map((event) =>
          <li key={event.newStatus}>{labels[event.newStatus]} · {event.actor} · <time dateTime={event.createdAt}>{event.createdAt}</time></li>)}</ul>
      </details>
      <div className="hero-actions">
        {candidate?.id === order.id ? <>
          <p>Cancel this order and return its reserved units to stock?</p>
          <button className="secondary-button" onClick={() => {void change(order, 'CANCELLED');}}>Confirm cancellation</button>
          <button className="secondary-button" onClick={() => setCandidate(null)}>Keep order</button>
        </> : allowedTransitions[order.status].map((to) =>
          <button key={to} className="secondary-button" onClick={() => {
            if (to === 'CANCELLED') setCandidate(order);
            else void change(order, to);
          }}>{actions[to]}</button>)}
      </div>
    </article>)}
    {orders && <nav className="hero-actions" aria-label="Order pages">
      <button className="secondary-button" disabled={offset === 0} onClick={() => {clearList(); setOffset(offset - 25);}}>Previous orders</button>
      <button className="secondary-button" disabled={orders.length < 25 || offset >= 99975} onClick={() => {clearList(); setOffset(offset + 25);}}>Next orders</button>
    </nav>}
  </>;
}
