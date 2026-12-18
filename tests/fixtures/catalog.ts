import {catalogCategories, catalogProducts} from '../../lib/catalog/seed-data';
import type {CatalogPage, CatalogProduct, CatalogQuery} from '../../lib/catalog/types';

export const testProducts: CatalogProduct[] = catalogProducts.filter(
  (product) => !('status' in product),
).map((product) => ({
  id: product.id,
  slug: product.slug,
  name: product.name,
  description: product.description,
  priceGrosz: product.priceGrosz,
  inStock: product.stock > 0,
  accent: product.accent,
  category: catalogCategories.find((category) => category.id === product.categoryId)!,
  scenePosition: product.sceneX !== null && product.sceneY !== null && product.sceneZ !== null
    ? [product.sceneX, product.sceneY, product.sceneZ]
    : null,
}));

export const testQuery: CatalogQuery = {
  q: '', category: '', inStock: false, sort: 'featured', page: 1, pageSize: 24,
};

export const testCatalogPage: CatalogPage = {
  items: testProducts,
  total: testProducts.length,
  page: 1,
  pageSize: 24,
  totalPages: 1,
  categories: catalogCategories.map(({slug, name}) => ({slug, name})),
};
