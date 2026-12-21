import {describe, expect, it} from 'vitest';
import {parseCheckoutInput, parseCheckoutResult} from '../lib/checkout/query';

const key = '2f43895b-aa17-4ca2-8c9b-950805ffd5aa';

describe('checkout input', () => {
  it('accepts a UUID idempotency key and bounded cart lines', () => {
    expect(parseCheckoutInput({idempotencyKey: key, items: [{productId: 'prod-arc-one', quantity: 2}]}))
      .toEqual({idempotencyKey: key, items: [{productId: 'prod-arc-one', quantity: 2}]});
  });

  it.each([
    {idempotencyKey: 'not-a-uuid', items: []},
    {idempotencyKey: key, items: []},
    {idempotencyKey: key, items: [{productId: 'p', quantity: 0}]},
    {idempotencyKey: key, items: [{productId: 'p', quantity: 21}]},
    {idempotencyKey: key, items: [{productId: 'p', quantity: 1, priceGrosz: 1}]},
    {idempotencyKey: key, items: [{productId: 'p', quantity: 1}, {productId: 'p', quantity: 1}]},
  ])('rejects invalid or client-priced payload %#', (value) => {
    expect(() => parseCheckoutInput(value)).toThrow();
  });
});

describe('checkout result', () => {
  const result = {
    order: {
      id: 'order-1', status: 'PLACED', currency: 'PLN', subtotalGrosz: 1250, totalGrosz: 1250,
      createdAt: '2026-12-21T12:00:00.000Z',
      items: [{productId: 'product-1', productName: 'Server product', unitPriceGrosz: 1250, quantity: 1, lineTotalGrosz: 1250}],
    },
    receiptToken: 'private-token', replayed: false,
  };

  it('accepts the strict server response', () => {
    expect(parseCheckoutResult(result)).toEqual(result);
  });

  it.each([
    {...result, receiptToken: ''},
    {...result, order: {...result.order, totalGrosz: -1}},
    {...result, order: {...result.order, totalGrosz: 9999}},
    {...result, order: {...result.order, currency: 'USD'}},
    {...result, debug: 'secret'},
  ])('rejects malformed successful responses %#', (value) => {
    expect(() => parseCheckoutResult(value)).toThrow();
  });
});
