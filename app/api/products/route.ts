import {ZodError} from 'zod';
import {getPrisma} from '../../../lib/db/prisma';
import {listParsedCatalog, parseCatalogQuery, queryInputFromSearchParams} from '../../../lib/catalog/query';
import {PrismaCatalogRepository} from '../../../lib/catalog/prisma-repository';
import type {CatalogRepository} from '../../../lib/catalog/types';

type RepositoryFactory = () => CatalogRepository;

export function createProductsHandler(
  repositoryFactory: RepositoryFactory = () => new PrismaCatalogRepository(getPrisma()),
) {
  return async function productsHandler(request: Request): Promise<Response> {
    try {
      const input = queryInputFromSearchParams(new URL(request.url).searchParams);
      const query = parseCatalogQuery(input);
      const page = await listParsedCatalog(repositoryFactory(), query);
      return Response.json(page);
    } catch (error) {
      if (error instanceof ZodError) {
        return Response.json({error: 'Invalid catalog query.'}, {status: 400});
      }
      return Response.json({error: 'Catalog temporarily unavailable.'}, {status: 503});
    }
  };
}

export const GET = createProductsHandler();
