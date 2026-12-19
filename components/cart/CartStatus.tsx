'use client';

import {useEffect, useRef, useState} from 'react';
import {formatPrice} from '../../lib/catalog/format';
import {parseCartQuote} from '../../lib/cart/query';
import type {CartQuote} from '../../lib/cart/types';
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
  const [quoteState, setQuoteState] = useState<{key: string; quote: CartQuote} | null>(null);
  const [errorState, setErrorState] = useState<{key: string; message: string} | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const cartKey = JSON.stringify(items);

  useEffect(() => {
    if (open) closeRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (items.length === 0) return;

    const controller = new AbortController();
    fetch('/api/cart/quote', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({items}),
      signal: controller.signal,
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
  }, [open, items, cartKey]);

  const countLabel = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  const displayedQuote = items.length === 0 || quoteState?.key !== cartKey ? emptyQuote : quoteState.quote;
  const error = errorState?.key === cartKey ? errorState.message : '';
  const loading = open && items.length > 0 && quoteState?.key !== cartKey && !error;

  function closeCart() {
    setOpen(false);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }

  return (
    <>
      <button ref={triggerRef} className="cart-status" type="button" aria-label={`Open cart, ${countLabel}`} onClick={() => setOpen(true)}>
        Cart <span>{itemCount}</span>
      </button>
      {open && <div className="cart-backdrop">
        <section className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping cart" onKeyDown={(event) => {
          if (event.key === 'Escape') closeCart();
        }}>
          <header>
            <div><p className="eyebrow">YOUR CART</p><h2>Shopping cart</h2></div>
            <button ref={closeRef} type="button" aria-label="Close cart" onClick={closeCart}>Close</button>
          </header>
          <p className="cart-demo-notice">Simulated checkout — no payment is taken.</p>
          {loading && <p role="status">Refreshing prices and availability…</p>}
          {items.length > 0 && error && <p role="alert">{error}</p>}
          {!loading && items.length === 0 && <p>Your cart is empty.</p>}
          <div className="cart-lines">
            {displayedQuote.items.map((item) => <article className="cart-line" key={item.productId}>
              <div><h3>{item.name}</h3><p>{formatPrice(item.unitPriceGrosz)} each</p></div>
              <label>
                <span>Quantity for {item.name}</span>
                <input
                  aria-label={`Quantity for ${item.name}`}
                  type="number"
                  min="1"
                  max="20"
                  defaultValue={items.find((line) => line.productId === item.productId)?.quantity ?? item.quantity}
                  onChange={(event) => {
                    if (event.target.value !== '') setQuantity(item.productId, Number(event.target.value));
                  }}
                />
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
            <button type="button" disabled>Continue to simulated checkout</button>
          </footer>}
        </section>
      </div>}
    </>
  );
}
