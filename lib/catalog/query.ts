import {z} from 'zod';
import type {CatalogPage, CatalogQuery, CatalogRepository} from './types';

const decimalMoney = z.string()
  .regex(/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/)
  .transform(Number)
  .pipe(z.number().min(0).max(1_000_000))
  .transform((value) => Math.round(value * 100));

const optionalMoney = z.preprocess(
  (value) => value === '' || value === undefined ? undefined : value,
  decimalMoney.optional(),
);

const pageNumber = z.string()
  .regex(/^[1-9]\d{0,4}$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(10_000));

const catalogQuerySchema = z.object({
  q: z.string().refine((value) => !value.includes('\u0000')).transform((value) => value.trim()).pipe(z.string().max(80)).default(''),
  category: z.string().trim().max(64).regex(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/).default(''),
  inStock: z.enum(['true', 'false']).transform((value) => value === 'true').default(false),
  sort: z.enum(['featured', 'price-asc', 'price-desc', 'name']).default('featured'),
  page: pageNumber.default(1),
  minPrice: optionalMoney,
  maxPrice: optionalMoney,
}).strict().superRefine((query, context) => {
  if (query.minPrice !== undefined && query.maxPrice !== undefined && query.minPrice > query.maxPrice) {
    context.addIssue({code: 'custom', path: ['minPrice'], message: 'Minimum price cannot exceed maximum price.'});
  }
});

export function parseCatalogQuery(input: Record<string, unknown>): CatalogQuery {
  return {...catalogQuerySchema.parse(input), pageSize: 24};
}

export function queryInputFromSearchParams(searchParams: URLSearchParams): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const [key, value] of searchParams) {
    const existing = input[key];
    input[key] = existing === undefined ? value : Array.isArray(existing) ? [...existing, value] : [existing, value];
  }
  return input;
}

export async function listParsedCatalog(repository: CatalogRepository, query: CatalogQuery): Promise<CatalogPage> {
  const result = await repository.findPage(query);
  return {
    ...result,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.ceil(result.total / query.pageSize),
  };
}

export async function listCatalog(repository: CatalogRepository, input: Record<string, unknown>): Promise<CatalogPage> {
  return listParsedCatalog(repository, parseCatalogQuery(input));
}
