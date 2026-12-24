import {randomUUID} from 'node:crypto';
import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import type {PrismaClient} from '../generated/prisma/client';
import {checkout} from '../lib/checkout/service';
import {hashReceiptToken} from '../lib/checkout/token';
import {listAccountOrders} from '../lib/account/orders';
import {CheckoutConflictError, CheckoutIdentityConflictError} from '../lib/checkout/types';
import {createPrismaClient} from '../lib/db/prisma';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const secret = 'integration-receipt-secret-at-least-thirty-two-characters';
const categoryId = 'category-checkout-test';
const firstId = 'product-checkout-first';
const secondId = 'product-checkout-second';

describe.skipIf(!testDatabaseUrl)('transactional checkout', () => {
  let prisma: PrismaClient;

  beforeAll(() => { prisma = createPrismaClient(testDatabaseUrl!); });
  afterAll(async () => {
    await prisma.order.deleteMany({where: {items: {some: {productId: {in: [firstId, secondId]}}}}});
    await prisma.product.deleteMany({where: {id: {in: [firstId, secondId]}}});
    await prisma.category.deleteMany({where: {id: categoryId}});
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.order.deleteMany({where: {items: {some: {productId: {in: [firstId, secondId]}}}}});
    await prisma.category.upsert({
      where: {id: categoryId}, update: {}, create: {id: categoryId, slug: 'checkout-test', name: 'Checkout test'},
    });
    await prisma.product.deleteMany({where: {id: {in: [firstId, secondId]}}});
    await prisma.product.createMany({data: [
      {id: firstId, sku: 'CHECKOUT-FIRST', slug: 'checkout-first', name: 'Server price one', description: 'Fixture', priceGrosz: 1250, stock: 3, status: 'ACTIVE', accent: '#fff', categoryId},
      {id: secondId, sku: 'CHECKOUT-SECOND', slug: 'checkout-second', name: 'Server price two', description: 'Fixture', priceGrosz: 2750, stock: 1, status: 'ACTIVE', accent: '#fff', categoryId},
    ]});
  });

  it('owns totals, decrements stock, and persists immutable snapshots and history', async () => {
    const result = await checkout(prisma, {
      idempotencyKey: randomUUID(), items: [{productId: firstId, quantity: 2}],
    }, secret);

    expect(result.replayed).toBe(false);
    expect(result.order).toMatchObject({status: 'PLACED', currency: 'PLN', subtotalGrosz: 2500, totalGrosz: 2500});
    expect(result.order.items).toEqual([expect.objectContaining({productId: firstId, productName: 'Server price one', unitPriceGrosz: 1250, quantity: 2, lineTotalGrosz: 2500})]);
    await expect(prisma.product.findUniqueOrThrow({where: {id: firstId}, select: {stock: true}})).resolves.toEqual({stock: 1});
    const stored = await prisma.order.findUniqueOrThrow({where: {id: result.order.id}, include: {statusHistory: true}});
    expect(stored.receiptTokenHash).toBe(hashReceiptToken(result.receiptToken));
    expect(stored.receiptTokenHash).not.toBe(result.receiptToken);
    expect(stored.statusHistory).toEqual([expect.objectContaining({previousStatus: null, newStatus: 'PLACED', actor: 'GUEST'})]);
  });

  it('replays an idempotency key without decrementing twice', async () => {
    const idempotencyKey = randomUUID();
    const input = {idempotencyKey, items: [{productId: firstId, quantity: 1}]};
    const first = await checkout(prisma, input, secret);
    const replay = await checkout(prisma, input, secret);

    expect(replay).toEqual({...first, replayed: true});
    await expect(prisma.product.findUniqueOrThrow({where: {id: firstId}, select: {stock: true}})).resolves.toEqual({stock: 2});
  });

  it('isolates account order history and prevents replays across account and guest contexts', async () => {
    const ownerId = randomUUID();
    const otherId = randomUUID();
    await prisma.user.createMany({data: [ownerId, otherId].map((id) => ({
      id, email: id + '@checkout.example', passwordHash: 'unused-test-fixture'.repeat(5),
    }))});
    try {
      const input = {idempotencyKey: randomUUID(), items: [{productId: firstId, quantity: 1}]};
      const guestInput = {...input, idempotencyKey: randomUUID()};
      const owned = await checkout(prisma, input, secret, ownerId);
      await checkout(prisma, guestInput, secret);
      await expect(checkout(prisma, input, secret, ownerId)).resolves.toEqual({...owned, replayed: true});
      await expect(checkout(prisma, input, secret, otherId)).rejects.toBeInstanceOf(CheckoutIdentityConflictError);
      await expect(checkout(prisma, input, secret)).rejects.toBeInstanceOf(CheckoutIdentityConflictError);
      await expect(checkout(prisma, guestInput, secret, ownerId)).rejects.toBeInstanceOf(CheckoutIdentityConflictError);

      const history = await listAccountOrders(prisma, ownerId);
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({id: owned.order.id, totalGrosz: 1250});
      expect(history[0]).not.toHaveProperty('receiptTokenHash');
      expect(history[0]).not.toHaveProperty('idempotencyKey');
      await expect(listAccountOrders(prisma, otherId)).resolves.toEqual([]);
      await expect(prisma.product.findUniqueOrThrow({where: {id: firstId}, select: {stock: true}})).resolves.toEqual({stock: 1});
    } finally {
      await prisma.user.deleteMany({where: {id: {in: [ownerId, otherId]}}});
    }
  });

  it('rolls back every decrement when any item conflicts', async () => {
    await expect(checkout(prisma, {
      idempotencyKey: randomUUID(), items: [{productId: firstId, quantity: 1}, {productId: secondId, quantity: 2}],
    }, secret)).rejects.toBeInstanceOf(CheckoutConflictError);

    const products = await prisma.product.findMany({where: {id: {in: [firstId, secondId]}}, orderBy: {id: 'asc'}, select: {id: true, stock: true}});
    expect(products).toEqual([{id: firstId, stock: 3}, {id: secondId, stock: 1}]);
  });

  it('allows only one concurrent checkout for the final unit', async () => {
    const settled = await Promise.allSettled([
      checkout(prisma, {idempotencyKey: randomUUID(), items: [{productId: secondId, quantity: 1}]}, secret),
      checkout(prisma, {idempotencyKey: randomUUID(), items: [{productId: secondId, quantity: 1}]}, secret),
    ]);

    expect(settled.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(settled.filter((result) => result.status === 'rejected')).toHaveLength(1);
    await expect(prisma.product.findUniqueOrThrow({where: {id: secondId}, select: {stock: true}})).resolves.toEqual({stock: 0});
  });
});
