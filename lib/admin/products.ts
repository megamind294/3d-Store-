import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {PrismaClient} from '../../generated/prisma/client';

const fields = z.strictObject({
  sku: z.string().trim().min(1).max(64).regex(/^[A-Z0-9-]+$/),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2_000),
  priceGrosz: z.number().int().min(0).max(2_000_000),
  categoryId: z.string().min(1).max(100),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  featured: z.boolean(),
});

export const productMutation = z.discriminatedUnion('action', [
  z.strictObject({action: z.literal('create'), product: fields}),
  z.strictObject({action: z.literal('edit'), id: z.string().min(1).max(100), product: fields}),
  z.strictObject({action: z.literal('publish'), id: z.string().min(1).max(100)}),
  z.strictObject({action: z.literal('archive'), id: z.string().min(1).max(100)}),
]);
export type ProductMutation = z.infer<typeof productMutation>;

export class ProductAdminConflict extends Error {}

type ProductDb = Pick<PrismaClient, 'product' | 'productAdminEvent'>;

export function listAdminProducts(db: ProductDb, offset: number) {
  return db.product.findMany({orderBy: {id: 'asc'}, skip: offset, take: 25});
}

/** Called within the caller's transaction, after checking the actor's live role. */
export async function applyProductMutation(db: ProductDb, actorId: string, input: ProductMutation) {
  const id = input.action === 'create' ? randomUUID() : input.id;
  try {
    if (input.action === 'create') {
      await db.product.create({data: {...input.product, id, stock: 0, status: 'DRAFT'}});
    } else {
      const result = await db.product.updateMany({
        where: {
          id,
          status: input.action === 'publish' ? 'DRAFT' : {in: ['DRAFT', 'ACTIVE']},
        },
        data: input.action === 'edit' ? input.product : {status: input.action === 'publish' ? 'ACTIVE' : 'ARCHIVED'},
      });
      if (result.count !== 1) throw new ProductAdminConflict();
    }
    const product = await db.product.findUniqueOrThrow({where: {id}});
    await db.productAdminEvent.create({data: {
      id: randomUUID(), productId: id, actorId, action: input.action,
      snapshot: {
        sku: product.sku, slug: product.slug, name: product.name, description: product.description,
        priceGrosz: product.priceGrosz, categoryId: product.categoryId, accent: product.accent,
        featured: product.featured, status: product.status,
      },
    }});
    return product;
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && (error.code === 'P2002' || error.code === 'P2003')) {
      throw new ProductAdminConflict();
    }
    throw error;
  }
}
