'use client';

import {useEffect, useState, type FormEvent} from 'react';
import {z} from 'zod';
import {formatPrice} from '../../lib/catalog/format';

const sessionShape = z.object({user: z.object({email: z.email()}).nullable()});
const historyShape = z.object({orders: z.array(z.object({
  id: z.string(), createdAt: z.iso.datetime(), totalGrosz: z.number().int().nonnegative(),
  status: z.enum(['PLACED', 'PROCESSING', 'COMPLETED', 'CANCELLED']),
  items: z.array(z.object({productId: z.string(), productName: z.string(), quantity: z.number().int().positive()})),
})).max(20)});
const statusLabel = {PLACED: 'Placed', PROCESSING: 'Processing', COMPLETED: 'Completed', CANCELLED: 'Cancelled'};
const formatDate = new Intl.DateTimeFormat('en-GB', {dateStyle: 'medium'});
type Orders = z.infer<typeof historyShape>['orders'];
type View =
  | {type: 'loading' | 'guest' | 'unavailable'}
  | {type: 'account'; email: string; orders: Orders | null};

async function loadAccount(signal?: AbortSignal): Promise<View> {
  const options = {cache: 'no-store' as const, signal};
  const response = await fetch('/api/auth/session', options);
  if (!response.ok) return {type: 'unavailable'};
  const {user} = sessionShape.parse(await response.json());
  return user ? loadOrders(user.email, signal) : {type: 'guest'};
}

async function loadOrders(email: string, signal?: AbortSignal): Promise<View> {
  try {
    const response = await fetch('/api/account/orders', {cache: 'no-store', signal});
    if (response.status === 401) return {type: 'guest'};
    if (!response.ok) return {type: 'account', email, orders: null};
    return {type: 'account', email, orders: historyShape.parse(await response.json()).orders};
  } catch {
    return {type: 'account', email, orders: null};
  }
}

export function AccountPanel() {
  const [view, setView] = useState<View>({type: 'loading'});
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void loadAccount(controller.signal).catch((): View => ({type: 'unavailable'})).then((next) => {
      if (!controller.signal.aborted) setView(next);
    });
    return () => controller.abort();
  }, [attempt]);

  function refresh() {
    setMessage('');
    setView({type: 'loading'});
    setAttempt((value) => value + 1);
  }

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const {email, password} = Object.fromEntries(new FormData(form));
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({email, password}),
      });
      if (response.ok) {
        form.reset();
        refresh();
      } else if (response.status === 401) setMessage('Email or password is incorrect.');
      else if (response.status === 409) setMessage('An account already exists. Try signing in.');
      else if (response.status === 429) setMessage('Too many attempts. Wait before trying again.');
      else if (response.status === 400) setMessage('Check your email and password and try again.');
      else setMessage('Account service temporarily unavailable. Try again.');
    } catch {
      setMessage('Account service temporarily unavailable. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/auth/logout', {method: 'POST'});
      if (!response.ok) throw new Error('Logout failed');
      setMode('login');
      refresh();
    } catch {
      setMessage('Could not sign out. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (view.type === 'loading') return <p role="status">Checking your session…</p>;
  if (view.type === 'unavailable') return <div><p role="alert">Account service temporarily unavailable.</p><button className="secondary-button" onClick={refresh}>Retry</button></div>;
  if (view.type === 'account') {
    return <section className="account-card" aria-labelledby="order-history">
      <p role="status">Signed in as <strong>{view.email}</strong>.</p>
      <button className="secondary-button" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>
      {message && <p role="alert">{message}</p>}
      <h2 id="order-history">Recent simulated orders</h2>
      {view.orders === null ? <>
        <p role="alert">Order history is temporarily unavailable.</p>
        <button className="secondary-button" onClick={refresh} disabled={busy}>Retry order history</button>
      </> : view.orders.length === 0 ? <p>No account orders yet. Guest orders stay in your device’s receipt history.</p> :
        <ul className="account-orders">{view.orders.map((order) => <li key={order.id}>
          <details>
            <summary><time dateTime={order.createdAt}>{formatDate.format(new Date(order.createdAt))}</time>{' · '}{statusLabel[order.status]}{' · '}{formatPrice(order.totalGrosz)}</summary>
            <p>Order reference: <code>{order.id}</code></p>
            <ul>{order.items.map((item) => <li key={item.productId}>{item.quantity} × {item.productName}</li>)}</ul>
          </details>
        </li>)}</ul>}
    </section>;
  }

  const registering = mode === 'register';
  return <section className="account-card" aria-labelledby="account-form-title">
    <h2 id="account-form-title">{registering ? 'Create a customer account' : 'Sign in'}</h2>
    <form method="post" action={`/api/auth/${mode}`} onSubmit={authenticate} key={mode} className="account-form">
      <label>Email<input type="email" name="email" required maxLength={254} autoComplete="username"/></label>
      <label>Password<input type="password" name="password" required minLength={12} maxLength={128} autoComplete={registering ? 'new-password' : 'current-password'} aria-describedby={registering ? 'password-hint' : undefined}/></label>
      {registering && <p id="password-hint">Use at least 12 characters. Use a unique password for this demo.</p>}
      {message && <p role="alert">{message}</p>}
      <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}</button>
    </form>
    <button className="secondary-button" disabled={busy} onClick={() => {setMessage(''); setMode(registering ? 'login' : 'register');}}>
      {registering ? 'Back to sign in' : 'Create an account'}
    </button>
  </section>;
}
