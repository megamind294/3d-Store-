import {randomUUID} from 'node:crypto';
import {describe, expect, it} from 'vitest';
import {applyProductMutation, ProductAdminConflict, type ProductMutation} from '../lib/admin/products';
import {requireAdmin} from '../lib/auth/admin';
import {register} from '../lib/auth/service';
import {createPrismaClient} from '../lib/db/prisma';

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('admin product persistence', () => {
  it('allows only admins to mutate and records the draft, edit, publish, and archive snapshots', async () => {
    const db = createPrismaClient(url!);
    const fixture = randomUUID();
    const email = fixture + '@products.example';
    const fields = {sku: fixture.toUpperCase(), slug: fixture, name: 'Draft item', description: 'Demo product',
      priceGrosz: 3500, categoryId: fixture, accent: '#abc123', featured: false};
    try {
      await db.category.create({data: {id: fixture, slug: fixture, name: 'Admin fixture'}});
      const issued = await register(db, {email, password: 'fixture password phrase'});
      const actorId = issued.user.id;
      const mutate = (input: ProductMutation) => db.$transaction(async (tx) => {
        const actor = await requireAdmin(tx, issued.token);
        return applyProductMutation(tx, actor.id, input);
      });
      await expect(mutate({action: 'create', product: fields})).rejects.toMatchObject({status: 403});
      await db.user.update({where: {id: actorId}, data: {role: 'ADMIN'}});
      const draft = await mutate({action: 'create', product: fields});
      expect(draft).toMatchObject({status: 'DRAFT', stock: 0});
      const id = draft.id;
      await expect(mutate({action: 'create', product: fields})).rejects.toBeInstanceOf(ProductAdminConflict);
      await mutate({action: 'edit', id, product: {...fields, name: 'Edited item'}});
      await expect(mutate({action: 'publish', id})).resolves.toMatchObject({status: 'ACTIVE'});
      await expect(mutate({action: 'archive', id})).resolves.toMatchObject({status: 'ARCHIVED'});
      await expect(mutate({action: 'publish', id})).rejects.toBeInstanceOf(ProductAdminConflict);
      const events = await db.productAdminEvent.findMany({where: {productId: id, actorId}});
      expect(events).toHaveLength(4);
      expect(events).toEqual(expect.arrayContaining([
        expect.objectContaining({action: 'create', snapshot: expect.objectContaining({status: 'DRAFT'})}),
        expect.objectContaining({action: 'edit', snapshot: expect.objectContaining({name: 'Edited item'})}),
        expect.objectContaining({action: 'publish', snapshot: expect.objectContaining({status: 'ACTIVE'})}),
        expect.objectContaining({action: 'archive', snapshot: expect.objectContaining({status: 'ARCHIVED'})}),
      ]));
    } finally {
      await db.productAdminEvent.deleteMany({where: {product: {categoryId: fixture}}});
      await db.product.deleteMany({where: {categoryId: fixture}});
      await db.category.deleteMany({where: {id: fixture}});
      await db.user.deleteMany({where: {email}});
      await db.$disconnect();
    }
  });
});
