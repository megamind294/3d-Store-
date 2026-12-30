import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {PrismaClient} from '../../generated/prisma/client';

export const orderStatus = z.enum(['PLACED', 'PROCESSING', 'COMPLETED', 'CANCELLED']);
type Status = z.infer<typeof orderStatus>;
export const orderTransition = z.strictObject({
  orderId: z.string().min(1).max(100),
  from: orderStatus,
  to: orderStatus,
});
export class OrderConflict extends Error {}

const allowed: Record<Status, readonly Status[]> = {
  PLACED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
type OrderDb = Pick<PrismaClient, 'order' | 'orderItem' | 'product' | 'orderStatusHistory'>;

export function listAdminOrders(db: OrderDb, status: Status | undefined, offset: number) {
  return db.order.findMany({
    where: status ? {status} : {}, orderBy: [{createdAt: 'desc'}, {id: 'desc'}], take: 25, skip: offset,
    select: {
      id: true, status: true, totalGrosz: true, currency: true, createdAt: true,
      items: {orderBy: {id: 'asc'}, select: {productId: true, productName: true, quantity: true}},
      statusHistory: {
        orderBy: [{createdAt: 'desc'}, {id: 'desc'}], take: 5,
        select: {newStatus: true, previousStatus: true, actor: true, createdAt: true},
      },
    },
  });
}

/** Requires an open transaction and a verified administrator. */
export async function transitionOrder(db: OrderDb, actorId: string, input: z.infer<typeof orderTransition>) {
  const {orderId, from, to} = input;
  if (!allowed[from].includes(to)) throw new OrderConflict();
  const changed = await db.order.updateMany({where: {id: orderId, status: from}, data: {status: to}});
  if (changed.count !== 1) throw new OrderConflict();

  if (to === 'CANCELLED') {
    // Stable ordering reduces deadlocks with other multi-product cancellations.
    const lines = await db.orderItem.findMany({
      where: {orderId}, orderBy: {productId: 'asc'}, select: {productId: true, quantity: true},
    });
    for (const {productId, quantity} of lines) {
      const restored = await db.product.updateMany({
        where: {id: productId, stock: {lte: 2_147_483_647 - quantity}},
        data: {stock: {increment: quantity}},
      });
      if (restored.count !== 1) throw new OrderConflict();
    }
  }
  await db.orderStatusHistory.create({data: {
    id: randomUUID(), orderId, previousStatus: from, newStatus: to, actor: 'ADMIN:' + actorId,
  }});
  return {id: orderId, status: to};
}
