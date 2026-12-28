import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {PrismaClient} from '../../generated/prisma/client';

const MAX_STOCK = 2_147_483_647;

export const adjustmentSchema = z.strictObject({
  productId: z.string().min(1).max(100),
  expectedStock: z.number().int().min(0).max(MAX_STOCK),
  delta: z.number().int().min(-10_000).max(10_000).refine((delta) => delta !== 0),
  reason: z.string().trim().min(3).max(240),
});
export type Adjustment = z.infer<typeof adjustmentSchema>;

export class StockConflict extends Error {}

type InventoryDb = Pick<PrismaClient, 'product' | 'inventoryAdjustment'>;

/** Run inside the same transaction as the administrator authorization check. */
export async function adjustInventory(db: InventoryDb, actorId: string, input: Adjustment) {
  const {productId, expectedStock, delta, reason} = input;
  const resultingStock = expectedStock + delta;
  if (resultingStock < 0 || resultingStock > MAX_STOCK) throw new StockConflict();
  const result = await db.product.updateMany({
    where: {id: productId, stock: expectedStock, status: {in: ['DRAFT', 'ACTIVE']}},
    data: {stock: resultingStock},
  });
  if (result.count !== 1) throw new StockConflict();

  return db.inventoryAdjustment.create({
    data: {id: randomUUID(), productId, actorId, previousStock: expectedStock, resultingStock, delta, reason},
  });
}

export function listAdjustments(db: InventoryDb, productId: string, offset: number) {
  return db.inventoryAdjustment.findMany({
    where: {productId}, orderBy: [{createdAt: 'desc'}, {id: 'desc'}], skip: offset, take: 25,
  });
}
