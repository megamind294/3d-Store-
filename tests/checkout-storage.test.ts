import {describe, expect, it} from 'vitest';
import {
  CHECKOUT_STORAGE_KEY,
  getOrCreatePendingCheckout,
  readCheckoutState,
  saveGuestReceipt,
} from '../lib/checkout/storage';

function memoryStorage(initial?: string) {
  let value = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => { value = next; },
    value: () => value,
  };
}

describe('guest checkout persistence', () => {
  it('reuses a pending key for the same cart and rotates it after a cart change', () => {
    const storage = memoryStorage();
    const keyA = '2f43895b-aa17-4ca2-8c9b-950805ffd5aa';
    const keyB = '540a6a97-9f45-4cf2-8d86-1b992de8d212';
    const first = getOrCreatePendingCheckout(storage, 'cart-a', () => keyA);
    const retry = getOrCreatePendingCheckout(storage, 'cart-a', () => '53a65abe-ad8d-40fc-a190-ae8225a6f9cc');
    const changed = getOrCreatePendingCheckout(storage, 'cart-b', () => keyB);

    expect(first).toBe(keyA);
    expect(retry).toBe(keyA);
    expect(changed).toBe(keyB);
    expect(JSON.parse(storage.value()!)).toMatchObject({version: 1, pending: {cartKey: 'cart-b', idempotencyKey: keyB}});
  });

  it('stores a bounded newest-first receipt list and clears pending state', () => {
    const storage = memoryStorage();
    getOrCreatePendingCheckout(storage, 'cart', () => '2f43895b-aa17-4ca2-8c9b-950805ffd5aa');
    for (let index = 0; index < 12; index += 1) {
      expect(saveGuestReceipt(storage, {
        orderId: `order-${index}`, receiptToken: `token-${index}`, createdAt: '2026-12-21T00:00:00.000Z', totalGrosz: index,
      })).toBe(true);
    }

    const state = readCheckoutState(storage);
    expect(state.pending).toBeNull();
    expect(state.receipts).toHaveLength(10);
    expect(state.receipts[0].orderId).toBe('order-11');
    expect(state.receipts.at(-1)?.orderId).toBe('order-2');
  });

  it('recovers from corrupt storage and contains write failures', () => {
    expect(readCheckoutState(memoryStorage('{bad json'))).toEqual({pending: null, receipts: []});
    const broken = {getItem: () => null, setItem: () => { throw new Error('quota'); }};
    expect(getOrCreatePendingCheckout(broken, 'cart', () => '2f43895b-aa17-4ca2-8c9b-950805ffd5aa')).toBeNull();
    expect(getOrCreatePendingCheckout(memoryStorage(), 'cart', () => { throw new Error('unsupported'); })).toBeNull();
    expect(saveGuestReceipt(broken, {orderId: 'o', receiptToken: 't', createdAt: '2026-12-21T00:00:00.000Z', totalGrosz: 0})).toBe(false);
  });

  it('uses a dedicated storage key', () => {
    expect(CHECKOUT_STORAGE_KEY).toBe('nova-checkout-v1');
  });
});
