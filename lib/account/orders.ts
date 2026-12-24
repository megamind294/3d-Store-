import type {PrismaClient} from '../../generated/prisma/client';

export async function listAccountOrders(prisma: PrismaClient, userId: string) {
  const orders = await prisma.order.findMany({
    where: {userId},
    orderBy: [{createdAt: 'desc'}, {id: 'desc'}],
    take: 20,
    select: {
      id: true, status: true, currency: true, totalGrosz: true, createdAt: true,
      items: {
        orderBy: {id: 'asc'},
        select: {productId: true, productName: true, quantity: true, unitPriceGrosz: true, lineTotalGrosz: true},
      },
    },
  });
  return orders.map((order) => ({...order, createdAt: order.createdAt.toISOString()}));
}
