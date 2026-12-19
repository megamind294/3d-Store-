import {describe, expect, it} from 'vitest';
import {addCartLine, readCart, removeCartLine, setCartQuantity, writeCart} from '../lib/cart/storage';

function memoryStorage(initial: string | null = null) {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => { value = next; },
    value: () => value,
  };
}

describe('versioned cart storage', () => {
  it.each([null, '{', '{"version":2,"items":[]}', '{"version":1,"items":[{"productId":"x","quantity":0}]}'])('recovers unsafe data to an empty cart', (stored) => {
    expect(readCart(memoryStorage(stored))).toEqual([]);
  });

  it('writes and reads only versioned IDs and quantities', () => {
    const storage = memoryStorage();
    expect(writeCart(storage, [{productId: 'prod-arc-one', quantity: 2}])).toBe(true);

    expect(JSON.parse(storage.value()!)).toEqual({version: 1, items: [{productId: 'prod-arc-one', quantity: 2}]});
    expect(readCart(storage)).toEqual([{productId: 'prod-arc-one', quantity: 2}]);
  });

  it('contains storage quota failures instead of breaking the storefront', () => {
    expect(writeCart({setItem: () => { throw new DOMException('quota'); }}, [])).toBe(false);
  });
});

describe('cart line operations', () => {
  it('adds existing products and caps each quantity at 20', () => {
    expect(addCartLine([{productId: 'p1', quantity: 19}], 'p1', 5)).toEqual([{productId: 'p1', quantity: 20}]);
    expect(addCartLine([], 'p1')).toEqual([{productId: 'p1', quantity: 1}]);
  });

  it('updates and removes products without mutating other lines', () => {
    const cart = [{productId: 'p1', quantity: 1}, {productId: 'p2', quantity: 2}];
    expect(setCartQuantity(cart, 'p1', 3)).toEqual([{productId: 'p1', quantity: 3}, {productId: 'p2', quantity: 2}]);
    expect(removeCartLine(cart, 'p1')).toEqual([{productId: 'p2', quantity: 2}]);
  });

  it('ignores non-finite quantities', () => {
    const cart = [{productId: 'p1', quantity: 2}];
    expect(setCartQuantity(cart, 'p1', Number.NaN)).toEqual(cart);
    expect(addCartLine(cart, 'p1', Number.POSITIVE_INFINITY)).toEqual(cart);
  });
});
