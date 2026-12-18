import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {createPrismaClient} from '../lib/db/prisma';
import {PrismaCatalogRepository, toCatalogProduct} from '../lib/catalog/prisma-repository';
import {listCatalog} from '../lib/catalog/query';
import {seedCatalog} from '../prisma/seed';
import type {PrismaClient} from '../generated/prisma/client';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const databaseAvailable = Boolean(testDatabaseUrl);

describe.skipIf(!databaseAvailable)('persisted catalog', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createPrismaClient(testDatabaseUrl!);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('reads the seven records already created by the CI migration and seed', async () => {
    const products = await prisma.product.findMany({include: {category: true}, orderBy: {id: 'asc'}});

    expect(products).toHaveLength(7);
    expect(new Set(products.map((product) => product.slug))).toHaveProperty('size', 7);
    expect(new Set(products.map((product) => product.sku))).toHaveProperty('size', 7);
    expect(products.every((product) => Number.isSafeInteger(product.priceGrosz) && product.priceGrosz >= 0)).toBe(true);
    expect(products.every((product) => Number.isSafeInteger(product.stock) && product.stock >= 0)).toBe(true);
    expect(products.every((product) => product.category.slug.length > 0)).toBe(true);
    expect(products.filter((product) => product.sceneX !== null)).toHaveLength(6);
    expect(products.filter((product) => product.status === 'ACTIVE')).toHaveLength(6);
  });

  it('is idempotent when the seed is applied again', async () => {
    await seedCatalog(prisma);
    expect(await prisma.product.count()).toBe(7);
  });

  it('executes active catalog filters through the real Prisma repository', async () => {
    const page = await listCatalog(new PrismaCatalogRepository(prisma), {
      category: 'workspace', inStock: 'true', minPrice: '400', maxPrice: '700', sort: 'price-asc',
    });

    expect(page.items.map((product) => product.slug)).toEqual(['halo-desk-light', 'lumen-mechanical-keyboard']);
    expect(page.items.every((product) => product.inStock)).toBe(true);
    expect(page.items[0]).not.toHaveProperty('stock');
  });

  it('maps partial or absent coordinates to a safe non-scene product', async () => {
    const draft = await prisma.product.findUniqueOrThrow({
      where: {id: 'prod-draft-concept'},
      include: {category: {select: {slug: true, name: true}}},
    });

    expect(toCatalogProduct(draft)).toMatchObject({scenePosition: null, inStock: true});
  });
});
