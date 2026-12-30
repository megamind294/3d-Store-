import {randomUUID} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import {listAdminOrders, OrderConflict, transitionOrder} from '../lib/admin/orders';
import {requireAdmin} from '../lib/auth/admin';
import {register} from '../lib/auth/service';
import {checkout} from '../lib/checkout/service';
import {createPrismaClient} from '../lib/db/prisma';

const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('order administration persistence', () => {
  it('guards cancellations, rolls back overflow, and restores stock just once under concurrent requests', async () => {
    const db = createPrismaClient(url!);
    const other = createPrismaClient(url!);
    const id = randomUUID();
    const email = id + '@orders.example';
    const orders: string[] = [];
    try {
      await db.category.create({data: {id, name: 'Order fixture', slug: id}});
      await db.product.create({data: {
        id, sku: id, slug: id, name: 'Order fixture', description: 'Fixture', categoryId: id,
        priceGrosz: 100, stock: 3, status: 'ACTIVE', accent: '#123456',
      }});
      const {user, token} = await register(db, {email, password: 'fixture admin password'});
      const placed = await checkout(db, {idempotencyKey: randomUUID(), items: [{productId: id, quantity: 2}]}, 'fixture-receipt-secret-at-least-thirty-two-characters');
      const orderId = placed.order.id;
      orders.push(orderId);
      const mutate = (client: typeof db, from: 'PLACED' | 'PROCESSING' | 'CANCELLED', to: 'PROCESSING' | 'COMPLETED' | 'CANCELLED') =>
        client.$transaction(async (tx) => transitionOrder(tx, (await requireAdmin(tx, token)).id, {orderId, from, to}));
      await expect(mutate(db, 'PLACED', 'CANCELLED')).rejects.toMatchObject({status: 403});
      await db.user.update({where: {id: user.id}, data: {role: 'ADMIN'}});
      await expect(mutate(db, 'PLACED', 'COMPLETED')).rejects.toBeInstanceOf(OrderConflict);
      await expect(mutate(db, 'PLACED', 'PROCESSING')).resolves.toMatchObject({status: 'PROCESSING'});

      await db.product.update({where: {id}, data: {stock: 2_147_483_647}});
      await expect(mutate(db, 'PROCESSING', 'CANCELLED')).rejects.toBeInstanceOf(OrderConflict);
      await expect(db.order.findUniqueOrThrow({where: {id: orderId}, select: {status: true}})).resolves.toEqual({status: 'PROCESSING'});
      await db.product.update({where: {id}, data: {stock: 1, status: 'ARCHIVED'}});
      const results = await Promise.allSettled([mutate(db, 'PROCESSING', 'CANCELLED'), mutate(other, 'PROCESSING', 'CANCELLED')]);
      expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
      expect(results.find(result => result.status === 'rejected')).toMatchObject({reason: expect.any(OrderConflict)});
      await expect(mutate(db, 'CANCELLED', 'PROCESSING')).rejects.toBeInstanceOf(OrderConflict);
      await expect(db.product.findUniqueOrThrow({where: {id}, select: {stock: true}})).resolves.toEqual({stock: 3});
      const recent = await listAdminOrders(db, 'CANCELLED', 0);
      const order = recent.find(order => order.id === orderId);
      expect(order?.statusHistory.filter(event => event.newStatus === 'CANCELLED')).toEqual([
        expect.objectContaining({actor: 'ADMIN:' + user.id, previousStatus: 'PROCESSING'}),
      ]);
      expect(order).not.toHaveProperty('receiptTokenHash');
      expect(order).not.toHaveProperty('idempotencyKey');
    } finally {
      await db.order.deleteMany({where: {id: {in: orders}}});
      await db.product.deleteMany({where: {id}});
      await db.category.deleteMany({where: {id}});
      await db.user.deleteMany({where: {email}});
      await Promise.all([db.$disconnect(), other.$disconnect()]);
    }
  });
});
