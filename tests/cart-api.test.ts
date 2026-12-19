import {describe, expect, it} from 'vitest';
import {createCartQuoteHandler} from '../app/api/cart/quote/route';
import type {CartRepository} from '../lib/cart/types';

const emptyRepository: CartRepository = {findActiveByIds: async () => []};

describe('POST /api/cart/quote', () => {
  it('returns an authoritative PLN quote', async () => {
    const response = await createCartQuoteHandler(() => emptyRepository)(new Request('http://shop.test/api/cart/quote', {
      method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({items: []}),
    }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({currency: 'PLN', subtotalGrosz: 0, items: [], conflicts: []});
  });

  it('validates before constructing the database repository', async () => {
    const response = await createCartQuoteHandler(() => { throw new Error('database must not be constructed'); })(
      new Request('http://shop.test/api/cart/quote', {
        method: 'POST', headers: {'content-type': 'application/json'},
        body: JSON.stringify({items: [{productId: 'prod-arc-one', quantity: 1, priceGrosz: 1}]}),
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({error: 'Invalid cart.'});
  });

  it('returns 400 for malformed JSON', async () => {
    const response = await createCartQuoteHandler(() => emptyRepository)(new Request('http://shop.test/api/cart/quote', {
      method: 'POST', body: '{',
    }));
    expect(response.status).toBe(400);
  });

  it('returns 503 without exposing repository details', async () => {
    const repository: CartRepository = {findActiveByIds: async () => { throw new Error('secret database details'); }};
    const response = await createCartQuoteHandler(() => repository)(new Request('http://shop.test/api/cart/quote', {
      method: 'POST', headers: {'content-type': 'application/json'},
      body: JSON.stringify({items: [{productId: 'prod-arc-one', quantity: 1}]}),
    }));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({error: 'Cart temporarily unavailable.'});
  });
});
