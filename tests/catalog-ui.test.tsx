import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {describe, expect, it} from 'vitest';
import {CatalogFilters} from '../components/shop/CatalogFilters';
import {ProductFallback} from '../components/shop/ProductFallback';
import {StorefrontPage} from '../components/shop/StorefrontPage';
import {getSceneProducts, sceneProductState} from '../components/scene/scene-products';
import type {CatalogPage, CatalogProduct, CatalogQuery} from '../lib/catalog/types';

const query: CatalogQuery = {q: '', category: '', inStock: false, sort: 'featured', page: 1, pageSize: 24};
const product: CatalogProduct = {
  id: 'prod-db-arc', slug: 'arc-one', name: 'Arc One', description: 'Persisted description',
  priceGrosz: 89900, inStock: true, category: {slug: 'audio', name: 'Audio'}, accent: '#8b5cf6',
  scenePosition: [-3, 1, -1],
};

describe('catalog filters', () => {
  it('renders URL-backed search, category, stock, price and sort controls', () => {
    render(<CatalogFilters query={{...query, q: 'arc', category: 'audio', inStock: true}} categories={[product.category]}/>);

    expect(screen.getByRole('searchbox', {name: 'Search products'})).toHaveValue('arc');
    expect(screen.getByRole('combobox', {name: 'Category'})).toHaveValue('audio');
    expect(screen.getByRole('checkbox', {name: 'In stock only'})).toBeChecked();
    expect(screen.getByRole('spinbutton', {name: 'Minimum price in PLN'})).toBeInTheDocument();
    expect(screen.getByRole('combobox', {name: 'Sort products'})).toHaveValue('featured');
    expect(screen.getByRole('button', {name: 'Apply filters'})).toBeInTheDocument();
    const minimum = screen.getByRole('spinbutton', {name: 'Minimum price in PLN'});
    expect(minimum).toHaveAttribute('step', '0.01');
    minimum.setAttribute('value', '479.50');
    expect(minimum).toBeValid();
  });
});

describe('persisted product inspection', () => {
  it('inspects a product by its database ID without canvas interaction', async () => {
    const user = userEvent.setup();
    const second = {...product, id: 'prod-db-light', name: 'Halo Light', slug: 'halo-light'};
    render(<ProductFallback products={[product, second]}/>);

    await user.click(screen.getByRole('button', {name: 'Inspect Halo Light'}));
    expect(screen.getByRole('region', {name: 'Selected product'})).toHaveTextContent('Halo Light');
  });

  it('omits coordinate-less products from the scene without hiding them from HTML', () => {
    const unplaced = {...product, id: 'prod-unplaced', scenePosition: null};
    expect(getSceneProducts([product, unplaced])).toEqual([product]);
    expect(sceneProductState(product, product.id)).toBe('selected');
    expect(sceneProductState(unplaced, unplaced.id)).toBe('unplaced');
  });

  it('shows an explicit empty result instead of an empty scene', () => {
    const page: CatalogPage = {items: [], total: 0, page: 1, pageSize: 24, totalPages: 0, categories: []};
    render(<StorefrontPage page={page} query={query}/>);
    expect(screen.getByRole('status')).toHaveTextContent('No products match these filters');
    expect(screen.queryByRole('button', {name: 'Explore in 3D'})).not.toBeInTheDocument();
  });

  it('keeps active filters in server-rendered pagination links', () => {
    const page: CatalogPage = {items: [product], total: 25, page: 1, pageSize: 24, totalPages: 2, categories: [product.category]};
    render(<StorefrontPage page={page} query={{...query, q: 'arc', inStock: true}}/>);

    expect(screen.getByRole('link', {name: 'Next page'})).toHaveAttribute(
      'href',
      '/?q=arc&inStock=true&sort=featured&page=2#showroom',
    );
  });
});
