import {randomUUID} from 'node:crypto';
import type {PrismaClient} from '../../generated/prisma/client';
import {createReceiptToken, hashReceiptToken} from './token';
import {CheckoutConflictError, CheckoutIdentityConflictError, type CheckoutConflict, type CheckoutInput, type CheckoutResult} from './types';

type StoredOrder = Awaited<ReturnType<PrismaClient['order']['findUnique']>>;

function prismaCode(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as {code: unknown}).code)
    : undefined;
}

async function findOrder(prisma: PrismaClient, idempotencyKey: string) {
  return prisma.order.findUnique({
    where: {idempotencyKey},
    include: {items: {orderBy: {id: 'asc'}}},
  });
}

function toResult(
  order: NonNullable<StoredOrder> & {items: Array<{
    productId: string; productName: string; unitPriceGrosz: number; quantity: number; lineTotalGrosz: number;
  }>},
  receiptToken: string,
  replayed: boolean,
  ownerId: string | null,
): CheckoutResult {
  if (order.userId !== ownerId) throw new CheckoutIdentityConflictError();
  if (order.receiptTokenHash !== hashReceiptToken(receiptToken)) {
    throw new Error('Receipt token secret does not match the stored order.');
  }
  return {
    order: {
      id: order.id,
      status: order.status,
      currency: 'PLN',
      subtotalGrosz: order.subtotalGrosz,
      totalGrosz: order.totalGrosz,
      createdAt: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        unitPriceGrosz: item.unitPriceGrosz,
        quantity: item.quantity,
        lineTotalGrosz: item.lineTotalGrosz,
      })),
    },
    receiptToken,
    replayed,
  };
}

export async function checkout(
  prisma: PrismaClient,
  input: CheckoutInput,
  receiptSecret: string,
  ownerId: string | null = null,
): Promise<CheckoutResult> {
  const receiptToken = createReceiptToken(receiptSecret, input.idempotencyKey);
  const receiptTokenHash = hashReceiptToken(receiptToken);
  const existing = await findOrder(prisma, input.idempotencyKey);
  if (existing) return toResult(existing, receiptToken, true, ownerId);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const created = await prisma.$transaction(async (transaction) => {
        const replay = await transaction.order.findUnique({
          where: {idempotencyKey: input.idempotencyKey},
          include: {items: {orderBy: {id: 'asc'}}},
        });
        if (replay) return {order: replay, replayed: true};

        const products = await transaction.product.findMany({
          where: {id: {in: input.items.map((item) => item.productId)}, status: 'ACTIVE'},
          select: {id: true, name: true, priceGrosz: true, stock: true},
        });
        const productsById = new Map(products.map((product) => [product.id, product]));
        const initialConflicts: CheckoutConflict[] = input.items.flatMap((line): CheckoutConflict[] => {
          const product = productsById.get(line.productId);
          if (!product) return [{productId: line.productId, code: 'unavailable' as const}];
          if (product.stock === 0) return [{productId: line.productId, code: 'out_of_stock' as const}];
          if (product.stock < line.quantity) return [{productId: line.productId, code: 'insufficient_stock' as const}];
          return [];
        });
        if (initialConflicts.length) throw new CheckoutConflictError(initialConflicts);

        for (const line of input.items) {
          const updated = await transaction.product.updateMany({
            where: {id: line.productId, status: 'ACTIVE', stock: {gte: line.quantity}},
            data: {stock: {decrement: line.quantity}},
          });
          if (updated.count !== 1) {
            const product = await transaction.product.findUnique({
              where: {id: line.productId}, select: {status: true, stock: true},
            });
            const code = !product || product.status !== 'ACTIVE'
              ? 'unavailable'
              : product.stock === 0 ? 'out_of_stock' : 'insufficient_stock';
            throw new CheckoutConflictError([{productId: line.productId, code}]);
          }
        }

        const snapshots = input.items.map((line) => {
          const product = productsById.get(line.productId)!;
          return {
            id: randomUUID(), productId: product.id, productName: product.name,
            unitPriceGrosz: product.priceGrosz, quantity: line.quantity,
            lineTotalGrosz: product.priceGrosz * line.quantity,
          };
        });
        const subtotalGrosz = snapshots.reduce((total, item) => total + item.lineTotalGrosz, 0);
        const order = await transaction.order.create({
          data: {
            id: randomUUID(), idempotencyKey: input.idempotencyKey, receiptTokenHash,
            currency: 'PLN', subtotalGrosz, totalGrosz: subtotalGrosz, userId: ownerId,
            items: {create: snapshots},
            statusHistory: {create: {id: randomUUID(), newStatus: 'PLACED', actor: ownerId === null ? 'GUEST' : 'CUSTOMER'}},
          },
          include: {items: {orderBy: {id: 'asc'}}},
        });
        return {order, replayed: false};
      }, {isolationLevel: 'Serializable'});

      return toResult(created.order, receiptToken, created.replayed, ownerId);
    } catch (error) {
      if (error instanceof CheckoutConflictError) throw error;
      if (prismaCode(error) === 'P2002') {
        const replay = await findOrder(prisma, input.idempotencyKey);
        if (replay) return toResult(replay, receiptToken, true, ownerId);
      }
      if (prismaCode(error) === 'P2034' && attempt < 2) continue;
      throw error;
    }
  }
  throw new Error('Checkout retry limit exceeded.');
}
