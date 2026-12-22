'use client';

import {useEffect, useRef, useState} from 'react';
import {formatPrice} from '../../lib/catalog/format';
import {parseCartQuote} from '../../lib/cart/query';
import type {CartQuote} from '../../lib/cart/types';
import {parseCheckoutResult} from '../../lib/checkout/query';
import {getOrCreatePendingCheckout, readCheckoutState, saveGuestReceipt, type GuestReceipt} from '../../lib/checkout/storage';
import type {CheckoutResult} from '../../lib/checkout/types';
import {parseGuestReceiptResponse} from '../../lib/receipts/query';
import type {GuestReceiptOrder} from '../../lib/receipts/types';
import {useCart} from './CartProvider';

const emptyQuote: CartQuote = {currency: 'PLN', items: [], subtotalGrosz: 0, conflicts: []};

function conflictMessage(code: string): string {
  if (code === 'out_of_stock') return 'This product is out of stock.';
  if (code === 'insufficient_stock') return 'The requested quantity is not available.';
  return 'This product is no longer available.';
}

export function CartStatus() {
  const {items, itemCount, setQuantity, removeItem, clear} = useCart();
  const [open, setOpen] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<CheckoutResult | null>(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [receiptWarning, setReceiptWarning] = useState('');
  const [recentReceipts, setRecentReceipts] = useState<GuestReceipt[]>([]);
  const [recoveredReceipt, setRecoveredReceipt] = useState<GuestReceiptOrder | null>(null);
  const [recoveringReceiptId, setRecoveringReceiptId] = useState('');
  const [recoveryError, setRecoveryError] = useState('');
  const [quoteRefresh, setQuoteRefresh] = useState(0);
  const [quoteState, setQuoteState] = useState<{key: string; quote: CartQuote} | null>(null);
  const [errorState, setErrorState] = useState<{key: string; message: string} | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const viewHeadingRef = useRef<HTMLHeadingElement>(null);
  const cartKey = JSON.stringify(items);

  useEffect(() => {
    if (!open) return;
    if (reviewing || checkoutResult || recoveredReceipt) viewHeadingRef.current?.focus();
    else closeRef.current?.focus();
  }, [open, reviewing, checkoutResult, recoveredReceipt]);

  useEffect(() => {
    if (!open || items.length === 0 || checkoutResult) return;
    const controller = new AbortController();
    fetch('/api/cart/quote', {
      method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({items}), signal: controller.signal,
    }).then(async (response) => {
      if (!response.ok) throw new Error('Quote request failed.');
      setQuoteState({key: cartKey, quote: parseCartQuote(await response.json())});
      setErrorState(null);
    }).catch((requestError: unknown) => {
      if (!(requestError instanceof DOMException && requestError.name === 'AbortError')) {
        setErrorState({key: cartKey, message: 'Could not refresh cart prices. Your saved cart is still available.'});
      }
    });
    return () => controller.abort();
  }, [open, items, cartKey, quoteRefresh, checkoutResult]);

  const countLabel = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  const displayedQuote = items.length === 0 || quoteState?.key !== cartKey ? emptyQuote : quoteState.quote;
  const error = errorState?.key === cartKey ? errorState.message : '';
  const loading = open && items.length > 0 && quoteState?.key !== cartKey && !error;
  const canCheckout = !loading && !error && displayedQuote.items.length > 0
    && displayedQuote.conflicts.length === 0 && displayedQuote.items.every((item) => item.canFulfill);

  function openCart() {
    setRecentReceipts(readCheckoutState(window.localStorage).receipts);
    setOpen(true);
  }

  function closeCart() {
    setOpen(false);
    setReviewing(false);
    setCheckoutError('');
    setCheckoutResult(null);
    setRecoveredReceipt(null);
    setRecoveryError('');
    setReceiptWarning('');
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }

  async function placeSimulatedOrder() {
    setSubmitting(true);
    setCheckoutError('');
    const idempotencyKey = getOrCreatePendingCheckout(window.localStorage, cartKey);
    if (!idempotencyKey) {
      setCheckoutError('Checkout could not be prepared safely because browser storage is unavailable. Your cart was not changed.');
      setSubmitting(false);
      return;
    }
    try {
      const response = await fetch('/api/checkout', {
        method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({idempotencyKey, items}),
      });
      if (response.status === 409) {
        setCheckoutError('Inventory changed before checkout. Review the refreshed cart and try again.');
        setReviewing(false);
        setQuoteState(null);
        setQuoteRefresh((value) => value + 1);
        return;
      }
      if (!response.ok) throw new Error('Checkout request failed.');
      const result = parseCheckoutResult(await response.json());
      const stored = saveGuestReceipt(window.localStorage, {
        orderId: result.order.id, receiptToken: result.receiptToken,
        createdAt: result.order.createdAt, totalGrosz: result.order.totalGrosz,
      });
      if (!stored) setReceiptWarning('The order was created, but this browser could not save the private receipt token. Keep this page open.');
      else setRecentReceipts(readCheckoutState(window.localStorage).receipts);
      setCheckoutResult(result);
      clear();
    } catch {
      setCheckoutError('We could not confirm the simulated order. Your cart is unchanged; retrying safely reuses the same request key.');
    } finally {
      setSubmitting(false);
    }
  }

  async function recoverReceipt(receipt: GuestReceipt) {
    setRecoveringReceiptId(receipt.orderId);
    setRecoveryError('');
    try {
      const response = await fetch('/api/receipts', {
        method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({receiptToken: receipt.receiptToken}),
      });
      if (response.status === 429) {
        setRecoveryError('Too many receipt attempts. Wait before trying again.');
        return;
      }
      if (!response.ok) throw new Error('Receipt request failed.');
      setRecoveredReceipt(parseGuestReceiptResponse(await response.json()).order);
    } catch {
      setRecoveryError('This receipt could not be recovered. The saved reference remains on this device.');
    } finally {
      setRecoveringReceiptId('');
    }
  }

  const displayedReceipt = checkoutResult?.order ?? recoveredReceipt;

  return <>
    <button ref={triggerRef} className="cart-status" type="button" aria-label={`Open cart, ${countLabel}`} onClick={openCart}>
      Cart <span>{itemCount}</span>
    </button>
    {open && <div className="cart-backdrop">
      <section className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping cart" onKeyDown={(event) => {
        if (event.key === 'Escape') closeCart();
      }}>
        <header>
          <div>
            <p className="eyebrow">{displayedReceipt ? 'RECEIPT' : reviewing ? 'FINAL REVIEW' : 'YOUR CART'}</p>
            <h2 ref={viewHeadingRef} tabIndex={-1}>{displayedReceipt ? (checkoutResult ? 'Simulated order placed' : 'Recovered simulated receipt') : reviewing ? 'Review simulated order' : 'Shopping cart'}</h2>
          </div>
          <button ref={closeRef} type="button" aria-label="Close cart" onClick={closeCart}>Close</button>
        </header>

        {displayedReceipt ? <section className="checkout-receipt" aria-label="Simulated order receipt">
          <p className="receipt-success">This was a demonstration. You were not charged.</p>
          <dl>
            <div><dt>Order reference</dt><dd>{displayedReceipt.id}</dd></div>
            <div><dt>Status</dt><dd>{displayedReceipt.status}</dd></div>
            <div><dt>Created</dt><dd>{new Date(displayedReceipt.createdAt).toLocaleString()}</dd></div>
          </dl>
          <div className="receipt-lines">
            {displayedReceipt.items.map((item) => <p key={item.productId}>
              <span>{item.quantity} × {item.productName}</span><strong>{formatPrice(item.lineTotalGrosz)}</strong>
            </p>)}
          </div>
          <p className="receipt-total"><span>Simulated total</span><strong>{formatPrice(displayedReceipt.totalGrosz)}</strong></p>
          <p className="receipt-storage-note">The private receipt token is stored only in this browser, not shown in the URL.</p>
          {receiptWarning && <div role="alert" className="receipt-token-fallback">
            <p>{receiptWarning}</p>
            <label>Private receipt recovery token
              <textarea readOnly value={checkoutResult?.receiptToken ?? ''}/>
            </label>
          </div>}
        </section> : reviewing ? <>
          <p className="cart-demo-notice">No card details are collected and no payment is taken.</p>
          <div className="checkout-review-lines">
            {displayedQuote.items.map((item) => <p key={item.productId}>
              <span>{item.quantity} × {item.name}</span><strong>{formatPrice(item.lineTotalGrosz)}</strong>
            </p>)}
          </div>
          <p className="receipt-total"><span>Authoritative total</span><strong>{formatPrice(displayedQuote.subtotalGrosz)}</strong></p>
          {checkoutError && <p role="alert">{checkoutError}</p>}
          <div className="checkout-actions">
            <button type="button" disabled={submitting} onClick={() => { setReviewing(false); setCheckoutError(''); }}>Back to cart</button>
            <button className="checkout-primary" type="button" disabled={submitting} onClick={placeSimulatedOrder}>
              {submitting ? 'Placing simulated order…' : checkoutError ? 'Try simulated checkout again' : 'Place simulated order'}
            </button>
          </div>
        </> : <>
          <p className="cart-demo-notice">Simulated checkout — no payment is taken.</p>
          {checkoutError && <p role="alert">{checkoutError}</p>}
          {loading && <p role="status">Refreshing prices and availability…</p>}
          {items.length > 0 && error && <p role="alert">{error}</p>}
          {!loading && items.length === 0 && <>
            <p>Your cart is empty.</p>
            {recentReceipts.length > 0 && <section className="recent-receipts" aria-label="Recent simulated receipts">
              <h3>Receipts saved on this device</h3>
              {recentReceipts.map((receipt) => <p key={receipt.orderId}>
                <span>{receipt.orderId}</span><strong>{formatPrice(receipt.totalGrosz)}</strong>
                <button type="button" disabled={Boolean(recoveringReceiptId)} onClick={() => recoverReceipt(receipt)}>
                  {recoveringReceiptId === receipt.orderId ? 'Recovering…' : `View receipt ${receipt.orderId}`}
                </button>
              </p>)}
              {recoveryError && <p role="alert">{recoveryError}</p>}
            </section>}
          </>}
          <div className="cart-lines">
            {displayedQuote.items.map((item) => <article className="cart-line" key={item.productId}>
              <div><h3>{item.name}</h3><p>{formatPrice(item.unitPriceGrosz)} each</p></div>
              <label>
                <span>Quantity for {item.name}</span>
                <input aria-label={`Quantity for ${item.name}`} type="number" min="1" max="20"
                  defaultValue={items.find((line) => line.productId === item.productId)?.quantity ?? item.quantity}
                  onChange={(event) => { if (event.target.value !== '') setQuantity(item.productId, Number(event.target.value)); }}/>
              </label>
              <strong>{formatPrice(item.lineTotalGrosz)}</strong>
              <button type="button" aria-label={`Remove ${item.name} from cart`} onClick={() => removeItem(item.productId)}>Remove</button>
            </article>)}
            {displayedQuote.conflicts.map((conflict) => <p className="cart-conflict" role="alert" key={conflict.productId}>
              {conflictMessage(conflict.code)} <button type="button" onClick={() => removeItem(conflict.productId)}>Remove item</button>
            </p>)}
          </div>
          {items.length > 0 && <footer>
            <button type="button" onClick={clear}>Clear cart</button>
            <p><span>Authoritative subtotal</span><strong>{formatPrice(displayedQuote.subtotalGrosz)}</strong></p>
            <button className="checkout-primary" type="button" disabled={!canCheckout} onClick={() => { setReviewing(true); setCheckoutError(''); }}>
              Continue to simulated checkout
            </button>
          </footer>}
        </>}
      </section>
    </div>}
  </>;
}
