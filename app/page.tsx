import {ZodError} from 'zod';
import {StorefrontPage} from '../components/shop/StorefrontPage';
import {PrismaCatalogRepository} from '../lib/catalog/prisma-repository';
import {listCatalog, parseCatalogQuery} from '../lib/catalog/query';
import type {CatalogPage, CatalogQuery} from '../lib/catalog/types';
import {getPrisma} from '../lib/db/prisma';

export const dynamic = 'force-dynamic';

const emptyPage: CatalogPage = {items: [], total: 0, page: 1, pageSize: 24, totalPages: 0, categories: []};
const defaultQuery: CatalogQuery = {q: '', category: '', inStock: false, sort: 'featured', page: 1, pageSize: 24};

export default async function Home({searchParams}: {searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const input = await searchParams;
  let page = emptyPage;
  let query = defaultQuery;
  let errorMessage: string | undefined;
  try {
    query = parseCatalogQuery(input);
    page = await listCatalog(new PrismaCatalogRepository(getPrisma()), input);
  } catch (error) {
    errorMessage = error instanceof ZodError
      ? 'These catalog filters are invalid. Clear the filters and try again.'
      : 'The catalog is temporarily unavailable. Please try again later.';
  }
  return <StorefrontPage page={page} query={query} errorMessage={errorMessage}/>;
}
