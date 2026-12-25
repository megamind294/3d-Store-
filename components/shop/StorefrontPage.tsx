import Link from 'next/link';
import type {CatalogPage, CatalogQuery} from '../../lib/catalog/types';
import {CatalogFilters} from './CatalogFilters';
import {StorefrontExperience} from './StorefrontExperience';
import {CartProvider} from '../cart/CartProvider';
import {CartStatus} from '../cart/CartStatus';

type StorefrontPageProps = {page: CatalogPage; query: CatalogQuery; errorMessage?: string};

function pageHref(query: CatalogQuery, page: number) {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.category) params.set('category', query.category);
  if (query.inStock) params.set('inStock', 'true');
  if (query.minPrice !== undefined) params.set('minPrice', String(query.minPrice / 100));
  if (query.maxPrice !== undefined) params.set('maxPrice', String(query.maxPrice / 100));
  params.set('sort', query.sort);
  params.set('page', String(page));
  return `/?${params.toString()}#showroom`;
}

export function StorefrontPage({page, query, errorMessage}: StorefrontPageProps) {
  return (
    <CartProvider><main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="NOVA home"><span className="brand-mark" aria-hidden="true">N</span>NOVA</a>
        <p className="demo-label">Portfolio demo — no payment is taken.</p>
        <div className="storefront-tools"><Link href="/account">Account</Link><CartStatus/></div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">A DIGITAL FLAGSHIP STORE</p>
          <h1>Step into the future of shopping</h1>
          <p className="hero-summary">Explore original technology concepts in a spatial showroom, or use the fast, accessible product catalog. The choice is always yours.</p>
          <div className="hero-actions">
            <a className="primary-button" href="#showroom">Enter the showroom</a>
            <a className="secondary-button" href="#showroom">See the catalog</a>
          </div>
          <dl className="trust-row">
            <div><dt>3D</dt><dd>Optional experience</dd></div>
            <div><dt>0</dt><dd>External visual assets</dd></div>
            <div><dt>100%</dt><dd>Simulated checkout</dd></div>
          </dl>
        </div>
        <div className="hero-preview" aria-hidden="true">
          <div className="preview-glow"/><div className="preview-room"><div className="preview-shelf shelf-one"/><div className="preview-shelf shelf-two"/><div className="preview-table"><span/></div></div>
          <p>Interactive showroom loads only when requested</p>
        </div>
      </section>

      <section id="showroom" className="showroom-section">
        <CatalogFilters query={query} categories={page.categories}/>
        {errorMessage
          ? <p className="catalog-message" role="alert">{errorMessage}</p>
          : page.items.length === 0
            ? <p className="catalog-message" role="status">No products match these filters. Try clearing one or more filters.</p>
            : <>
                <p className="catalog-result-count">Showing {page.items.length} of {page.total} products</p>
                <StorefrontExperience products={page.items}/>
                {page.totalPages > 1 && <nav className="catalog-pagination" aria-label="Catalog pages">
                  {page.page > 1
                    ? <Link href={pageHref(query, page.page - 1)} aria-label="Previous page">Previous</Link>
                    : <span/>}
                  <span>Page {page.page} of {page.totalPages}</span>
                  {page.page < page.totalPages
                    ? <Link href={pageHref(query, page.page + 1)} aria-label="Next page">Next</Link>
                    : <span/>}
                </nav>}
              </>}
      </section>
    </main></CartProvider>
  );
}
