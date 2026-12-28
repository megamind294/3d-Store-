import {randomUUID} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import {adjustInventory, listAdjustments, StockConflict, type Adjustment} from '../lib/admin/inventory';
import {requireAdmin} from '../lib/auth/admin';
import {register} from '../lib/auth/service';
import {createPrismaClient} from '../lib/db/prisma';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('manual inventory adjustments in PostgreSQL', () => {
  it('commits only one of two competing adjustments and records its exact stock change and actor', async () => {
    const db = createPrismaClient(url!);
    const other = createPrismaClient(url!);
    const id = randomUUID();
    const email = id + '@inventory.example';
    try {
      await db.category.create({data: {id, name: 'Inventory fixture', slug: id}});
      await db.product.create({data: {
        id, sku: id, slug: id, name: 'Inventory fixture', description: 'Fixture', categoryId: id,
        priceGrosz: 100, stock: 2, status: 'ACTIVE', accent: '#aa3322',
      }});
      const {user, token} = await register(db, {email, password: 'fixture inventory password'});
      const input = {productId: id, expectedStock: 2, delta: -2, reason: 'Count correction'};
      const mutate = (client: typeof db, value: Adjustment) => client.$transaction(async (tx) => {
        const actor = await requireAdmin(tx, token);
        return adjustInventory(tx, actor.id, value);
      });
      await expect(mutate(db, input)).rejects.toMatchObject({status: 403});
      await db.user.update({where: {id: user.id}, data: {role: 'ADMIN'}});
      const results = await Promise.allSettled([mutate(db, input), mutate(other, input)]);
      expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.find(r => r.status === 'rejected')).toMatchObject({reason: expect.any(StockConflict)});
      await expect(mutate(db, {...input, expectedStock: 0, delta: -1})).rejects.toBeInstanceOf(StockConflict);
      await expect(db.product.findUniqueOrThrow({where: {id}, select: {stock: true}})).resolves.toEqual({stock: 0});
      await expect(listAdjustments(other, id, 0)).resolves.toEqual([expect.objectContaining({
        actorId: user.id, productId: id, previousStock: 2, resultingStock: 0, delta: -2, reason: input.reason,
      })]);
      await db.product.update({where: {id}, data: {status: 'ARCHIVED'}});
      await expect(mutate(db, {...input, expectedStock: 0, delta: 1})).rejects.toBeInstanceOf(StockConflict);
    } finally {
      await db.inventoryAdjustment.deleteMany({where: {productId: id}});
      await db.product.deleteMany({where: {id}});
      await db.category.deleteMany({where: {id}});
      await db.user.deleteMany({where: {email}});
      await Promise.all([db.$disconnect(), other.$disconnect()]);
    }
  });
});
