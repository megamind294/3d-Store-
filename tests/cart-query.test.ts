import {describe, expect, it} from 'vitest';
import {parseCartInput, quoteCart} from '../lib/cart/query';
import type {CartRepository} from '../lib/cart/types';

const repository: CartRepository = {
  findActiveByIds: async () => [
    {id: 'prod-arc-one', slug: 'arc-one-headphones', name: 'Arc One Headphones', priceGrosz: 89900, stock: 2},
  ],
};

describe('cart input validation', () => {
  it('accepts bounded product IDs and quantities', () => {
    expect(parseCartInput({items: [{productId: 'prod-arc-one', quantity: 2}]})).toEqual({
      items: [{productId: 'prod-arc-one', quantity: 2}],
    });
  });

  it.each([
    {items: [{productId: 'prod-arc-one', quantity: 0}]},
    {items: [{productId: 'prod-arc-one', quantity: 21}]},
    {items: [{productId: 'prod-arc-one', quantity: 1}, {productId: 'prod-arc-one', quantity: 2}]},
    {items: [{productId: '', quantity: 1}]},
    {items: [{productId: 'prod-arc-one', quantity: 1, priceGrosz: 1}]},
    {items: Array.from({length: 51}, (_, index) => ({productId: `prod-${index}`, quantity: 1}))},
  ])('rejects unsafe cart input %#', (input) => {
    expect(() => parseCartInput(input)).toThrow();
  });
});

describe('authoritative cart quote', () => {
  it('calculates integer totals from repository prices', async () => {
    await expect(quoteCart(repository, {items: [{productId: 'prod-arc-one', quantity: 2}]})).resolves.toEqual({
      currency: 'PLN',
      subtotalGrosz: 179800,
      items: [{
        productId: 'prod-arc-one', slug: 'arc-one-headphones', name: 'Arc One Headphones', quantity: 2,
        unitPriceGrosz: 89900, lineTotalGrosz: 179800, inStock: true, canFulfill: true,
      }],
      conflicts: [],
    });
  });

  it('returns item conflicts without exposing exact stock', async () => {
    const result = await quoteCart(repository, {items: [
      {productId: 'prod-arc-one', quantity: 3},
      {productId: 'prod-missing', quantity: 1},
    ]});

    expect(result.conflicts).toEqual([
      {productId: 'prod-arc-one', code: 'insufficient_stock'},
      {productId: 'prod-missing', code: 'unavailable'},
    ]);
    expect(result.items[0]).not.toHaveProperty('stock');
  });
});
