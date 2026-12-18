import type {Prisma, PrismaClient} from '../../generated/prisma/client';
import type {CatalogProduct, CatalogQuery, CatalogRepository, CatalogRepositoryResult} from './types';

function orderByFor(sort: CatalogQuery['sort']): Prisma.ProductOrderByWithRelationInput[] {
  if (sort === 'price-asc') return [{priceGrosz: 'asc'}, {name: 'asc'}];
  if (sort === 'price-desc') return [{priceGrosz: 'desc'}, {name: 'asc'}];
  if (sort === 'name') return [{name: 'asc'}];
  return [{featured: 'desc'}, {name: 'asc'}];
}

type ProductRow = Prisma.ProductGetPayload<{include: {category: {select: {slug: true; name: true}}}}>;

export function toCatalogProduct(product: ProductRow): CatalogProduct {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    priceGrosz: product.priceGrosz,
    inStock: product.stock > 0,
    category: product.category,
    accent: product.accent,
    scenePosition: product.sceneX !== null && product.sceneY !== null && product.sceneZ !== null
      ? [product.sceneX, product.sceneY, product.sceneZ]
      : null,
  };
}

export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findPage(query: CatalogQuery): Promise<CatalogRepositoryResult> {
    const where: Prisma.ProductWhereInput = {
      status: 'ACTIVE',
      ...(query.q ? {OR: [
        {name: {contains: query.q, mode: 'insensitive'}},
        {description: {contains: query.q, mode: 'insensitive'}},
      ]} : {}),
      ...(query.category ? {category: {slug: query.category}} : {}),
      ...(query.inStock ? {stock: {gt: 0}} : {}),
      ...(query.minPrice !== undefined || query.maxPrice !== undefined ? {
        priceGrosz: {gte: query.minPrice, lte: query.maxPrice},
      } : {}),
    };

    const [rows, total, categories] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: {category: {select: {slug: true, name: true}}},
        orderBy: orderByFor(query.sort),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.product.count({where}),
      this.prisma.category.findMany({
        where: {products: {some: {status: 'ACTIVE'}}},
        select: {slug: true, name: true},
        orderBy: {name: 'asc'},
      }),
    ]);

    const items: CatalogProduct[] = rows.map(toCatalogProduct);

    return {items, total, categories};
  }
}
