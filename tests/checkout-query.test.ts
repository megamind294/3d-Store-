import {describe, expect, it} from 'vitest';
import {parseCheckoutInput} from '../lib/checkout/query';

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
