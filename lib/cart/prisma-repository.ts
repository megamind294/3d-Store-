import type {PrismaClient} from '../../generated/prisma/client';
import type {CartProduct, CartRepository} from './types';

export class PrismaCartRepository implements CartRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findActiveByIds(ids: string[]): Promise<CartProduct[]> {
    if (ids.length === 0) return [];
    return this.prisma.product.findMany({
      where: {id: {in: ids}, status: 'ACTIVE'},
      select: {id: true, slug: true, name: true, priceGrosz: true, stock: true},
    });
  }
}
