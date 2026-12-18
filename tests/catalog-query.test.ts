import {describe, expect, it} from 'vitest';
import {listCatalog, parseCatalogQuery} from '../lib/catalog/query';
import type {CatalogProduct, CatalogRepository} from '../lib/catalog/types';

const product: CatalogProduct = {
  id: 'prod-arc-one',
  slug: 'arc-one-headphones',
  name: 'Arc One Headphones',
  description: 'Spatial audio headphones.',
  priceGrosz: 89900,
  inStock: true,
  category: {slug: 'audio', name: 'Audio'},
  accent: '#8b5cf6',
  scenePosition: [-3.6, 1.15, -1.5],
};

describe('catalog query validation', () => {
  it('uses bounded public defaults', () => {
    expect(parseCatalogQuery({})).toEqual({
      q: '', category: '', inStock: false, sort: 'featured', page: 1, pageSize: 24,
    });
  });

  it('normalizes safe filters', () => {
    expect(parseCatalogQuery({q: '  ARC  ', category: 'audio', inStock: 'true', sort: 'price-desc', page: '2'})).toMatchObject({
      q: 'ARC', category: 'audio', inStock: true, sort: 'price-desc', page: 2,
    });
  });

  it('converts URL prices in PLN to integer grosz', () => {
    expect(parseCatalogQuery({minPrice: '479.50', maxPrice: '1299'})).toMatchObject({
      minPrice: 47950,
      maxPrice: 129900,
    });
  });

  it.each([
    {page: '0'},
    {page: '10001'},
    {q: ['arc', 'watch']},
    {category: '../admin'},
    {minPrice: '90000', maxPrice: '1000'},
    {page: '0x10'},
    {minPrice: '0x10'},
    {minPrice: ' '},
    {q: '\u0000'},
    {category: 'a'.repeat(65)},
  ])('rejects invalid or unbounded input %#', (input) => {
    expect(() => parseCatalogQuery(input)).toThrow();
  });
});

describe('catalog service', () => {
  it('returns pagination metadata from a repository result', async () => {
    const repository: CatalogRepository = {
      findPage: async () => ({items: [product], total: 25, categories: [{slug: 'audio', name: 'Audio'}]}),
    };

    await expect(listCatalog(repository, {page: '2'})).resolves.toEqual({
      items: [product], total: 25, page: 2, pageSize: 24, totalPages: 2,
      categories: [{slug: 'audio', name: 'Audio'}],
    });
  });
});
