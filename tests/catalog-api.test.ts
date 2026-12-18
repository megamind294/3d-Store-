import {describe, expect, it} from 'vitest';
import {createProductsHandler} from '../app/api/products/route';
import type {CatalogRepository} from '../lib/catalog/types';

const emptyRepository: CatalogRepository = {
  findPage: async () => ({items: [], total: 0, categories: []}),
};

describe('GET /api/products', () => {
  it('returns a validated catalog page', async () => {
    const response = await createProductsHandler(() => emptyRepository)(
      new Request('http://shop.test/api/products?q=arc&inStock=true'),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({page: 1, pageSize: 24, total: 0, items: []});
  });

  it('returns 400 for repeated or malformed filters', async () => {
    const response = await createProductsHandler(() => { throw new Error('database must not be constructed'); })(
      new Request('http://shop.test/api/products?q=arc&q=watch'),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({error: 'Invalid catalog query.'});
  });

  it('returns 503 without exposing a database failure', async () => {
    const repository: CatalogRepository = {findPage: async () => { throw new Error('secret connection details'); }};
    const response = await createProductsHandler(() => repository)(new Request('http://shop.test/api/products'));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({error: 'Catalog temporarily unavailable.'});
  });
});
