import Link from 'next/link';
import type {CatalogCategory, CatalogQuery} from '../../lib/catalog/types';

type CatalogFiltersProps = {query: CatalogQuery; categories: CatalogCategory[]};

export function CatalogFilters({query, categories}: CatalogFiltersProps) {
  return (
    <form className="catalog-filters" method="get" action="#showroom">
      <label className="filter-search">
        <span>Search products</span>
        <input type="search" name="q" defaultValue={query.q} placeholder="Headphones, workspace…"/>
      </label>
      <label>
        <span>Category</span>
        <select name="category" defaultValue={query.category}>
          <option value="">All categories</option>
          {categories.map((category) => <option value={category.slug} key={category.slug}>{category.name}</option>)}
        </select>
      </label>
      <label>
        <span>Minimum price in PLN</span>
        <input type="number" name="minPrice" min="0" max="1000000" step="0.01" defaultValue={query.minPrice === undefined ? '' : query.minPrice / 100}/>
      </label>
      <label>
        <span>Maximum price in PLN</span>
        <input type="number" name="maxPrice" min="0" max="1000000" step="0.01" defaultValue={query.maxPrice === undefined ? '' : query.maxPrice / 100}/>
      </label>
      <label>
        <span>Sort products</span>
        <select name="sort" defaultValue={query.sort}>
          <option value="featured">Featured</option>
          <option value="price-asc">Price: low to high</option>
          <option value="price-desc">Price: high to low</option>
          <option value="name">Name</option>
        </select>
      </label>
      <label className="stock-filter">
        <input type="checkbox" name="inStock" value="true" defaultChecked={query.inStock}/>
        <span>In stock only</span>
      </label>
      <div className="filter-actions">
        <button type="submit">Apply filters</button>
        <Link href="/#showroom">Clear</Link>
      </div>
    </form>
  );
}
