import type {PrismaClient} from '../../generated/prisma/client';
import {hashReceiptToken} from '../checkout/token';
import type {GuestReceiptOrder} from './types';

export async function findGuestReceipt(prisma: PrismaClient, receiptToken: string): Promise<GuestReceiptOrder | null> {
  const order = await prisma.order.findUnique({
    where: {receiptTokenHash: hashReceiptToken(receiptToken)},
    include: {items: {orderBy: {id: 'asc'}}},
  });
  if (!order) return null;
  return {
    id: order.id,
    status: order.status,
    currency: 'PLN',
    subtotalGrosz: order.subtotalGrosz,
    totalGrosz: order.totalGrosz,
    createdAt: order.createdAt.toISOString(),
    items: order.items.map((item) => ({
      productId: item.productId, productName: item.productName,
      unitPriceGrosz: item.unitPriceGrosz, quantity: item.quantity, lineTotalGrosz: item.lineTotalGrosz,
    })),
  };
}
