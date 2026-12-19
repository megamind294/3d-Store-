import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {PrismaCartRepository} from '../lib/cart/prisma-repository';
import {quoteCart} from '../lib/cart/query';
import {createPrismaClient} from '../lib/db/prisma';
import type {PrismaClient} from '../generated/prisma/client';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('persisted cart quote', () => {
  let prisma: PrismaClient;

  beforeAll(() => { prisma = createPrismaClient(testDatabaseUrl!); });
  afterAll(async () => { await prisma.$disconnect(); });

  it('prices active products and excludes unpublished products through Prisma', async () => {
    const quote = await quoteCart(new PrismaCartRepository(prisma), {items: [
      {productId: 'prod-halo-light', quantity: 2},
      {productId: 'prod-draft-concept', quantity: 1},
    ]});

    expect(quote.items).toEqual([expect.objectContaining({
      productId: 'prod-halo-light', quantity: 2, unitPriceGrosz: 47900, lineTotalGrosz: 95800,
    })]);
    expect(quote.conflicts).toContainEqual({productId: 'prod-draft-concept', code: 'unavailable'});
    expect(quote.subtotalGrosz).toBe(95800);
  });
});
