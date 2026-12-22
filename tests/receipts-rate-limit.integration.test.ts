import {randomUUID} from 'node:crypto';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import type {PrismaClient} from '../generated/prisma/client';
import {checkout} from '../lib/checkout/service';
import {createPrismaClient} from '../lib/db/prisma';
import {findGuestReceipt} from '../lib/receipts/service';
import {consumeRateLimit, RateLimitExceededError} from '../lib/security/rate-limit';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const categoryId = 'category-receipt-limit-test';
const productId = 'product-receipt-limit-test';
const scope = 'integration-shared-limit';
const identityHash = 'integration-identity-hash';
const receiptSecret = 'integration-receipt-secret-at-least-thirty-two-characters';

describe.skipIf(!testDatabaseUrl)('guest receipt and shared rate limits', () => {
  let firstClient: PrismaClient;
  let secondClient: PrismaClient;

  beforeAll(() => {
    firstClient = createPrismaClient(testDatabaseUrl!);
    secondClient = createPrismaClient(testDatabaseUrl!);
  });
  afterAll(async () => {
    await firstClient.order.deleteMany({where: {items: {some: {productId}}}});
    await firstClient.product.deleteMany({where: {id: productId}});
    await firstClient.category.deleteMany({where: {id: categoryId}});
    await firstClient.rateLimitBucket.deleteMany({where: {scope}});
    await Promise.all([firstClient.$disconnect(), secondClient.$disconnect()]);
  });
  beforeEach(async () => {
    await firstClient.order.deleteMany({where: {items: {some: {productId}}}});
    await firstClient.category.upsert({
      where: {id: categoryId}, update: {}, create: {id: categoryId, slug: 'receipt-limit-test', name: 'Receipt limit test'},
    });
    await firstClient.product.deleteMany({where: {id: productId}});
    await firstClient.product.create({data: {
      id: productId, sku: 'RECEIPT-LIMIT', slug: 'receipt-limit-product', name: 'Receipt fixture',
      description: 'Fixture', priceGrosz: 4200, stock: 10, status: 'ACTIVE', accent: '#fff', categoryId,
    }});
    await firstClient.rateLimitBucket.deleteMany({where: {scope}});
  });

  it('recovers only the order matching the private token', async () => {
    const result = await checkout(firstClient, {
      idempotencyKey: randomUUID(), items: [{productId, quantity: 2}],
    }, receiptSecret);

    await expect(findGuestReceipt(secondClient, 'wrong-private-token')).resolves.toBeNull();
    await expect(findGuestReceipt(secondClient, result.receiptToken)).resolves.toEqual(expect.objectContaining({
      id: result.order.id, totalGrosz: 8400,
      items: [expect.objectContaining({productId, quantity: 2, lineTotalGrosz: 8400})],
    }));
  });

  it('shares exhaustion across Prisma clients and recovers in a new window', async () => {
    const now = new Date('2026-12-22T12:00:10.000Z');
    const options = {scope, identityHash, limit: 2, windowMs: 60_000, now};
    await consumeRateLimit(firstClient, options);
    await consumeRateLimit(secondClient, options);
    await expect(consumeRateLimit(firstClient, options)).rejects.toMatchObject({
      name: 'RateLimitExceededError', retryAfterSeconds: 50,
    });
    await expect(consumeRateLimit(secondClient, {...options, now: new Date('2026-12-22T12:01:00.000Z')})).resolves.toBeUndefined();
  });

  it('atomically permits only the configured concurrent request count', async () => {
    const now = new Date('2026-12-22T14:00:00.000Z');
    const attempts = await Promise.allSettled(Array.from({length: 5}, (_, index) => consumeRateLimit(
      index % 2 ? firstClient : secondClient,
      {scope, identityHash, limit: 2, windowMs: 60_000, now},
    )));
    expect(attempts.filter((attempt) => attempt.status === 'fulfilled')).toHaveLength(2);
    const rejected = attempts.filter((attempt): attempt is PromiseRejectedResult => attempt.status === 'rejected');
    expect(rejected).toHaveLength(3);
    rejected.forEach((attempt) => expect(attempt.reason).toBeInstanceOf(RateLimitExceededError));
  });
});
