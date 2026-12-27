import {ZodError} from 'zod';
import {applyProductMutation, listAdminProducts, ProductAdminConflict, productMutation, type ProductMutation} from '../../../../lib/admin/products';
import {AdminAccessError, requireAdmin} from '../../../../lib/auth/admin';
import {readSessionToken} from '../../../../lib/auth/session';
import {getPrisma} from '../../../../lib/db/prisma';
import {requestIsCrossSite} from '../../../../lib/security/request';

const headers = {'cache-control': 'private, no-store'};
const defaults = {
  async list(token: string, offset: number) {
    const prisma = getPrisma();
    await requireAdmin(prisma, token);
    return listAdminProducts(prisma, offset);
  },
  async mutate(token: string, input: ProductMutation) {
    return getPrisma().$transaction(async (db) => {
      const actor = await requireAdmin(db, token);
      return applyProductMutation(db, actor.id, input);
    });
  },
};

function failure(error: unknown) {
  if (error instanceof AdminAccessError) return Response.json({error: error.message}, {status: error.status, headers});
  if (error instanceof SyntaxError || error instanceof ZodError) return Response.json({error: 'Invalid product request.'}, {status: 400, headers});
  if (error instanceof ProductAdminConflict) return Response.json({error: 'Product, category, SKU, slug, or lifecycle conflict.'}, {status: 409, headers});
  return Response.json({error: 'Product administration temporarily unavailable.'}, {status: 503, headers});
}

export function createProductAdminHandlers(operations = defaults) {
  return {
    async GET(request: Request) {
      try {
        const token = readSessionToken(request);
        if (!token) throw new AdminAccessError(401);
        const offset = new URL(request.url).searchParams.get('offset') ?? '0';
        if (!/^\d{1,5}$/.test(offset)) throw new SyntaxError();
        const products = await operations.list(token, Number(offset));
        return Response.json({products}, {headers});
      } catch (error) {
        return failure(error);
      }
    },
    async POST(request: Request) {
      try {
        if (requestIsCrossSite(request)) throw new AdminAccessError(403);
        const token = readSessionToken(request);
        if (!token) throw new AdminAccessError(401);
        if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new SyntaxError();
        const input = productMutation.parse(await request.json());
        const product = await operations.mutate(token, input);
        return Response.json({product}, {status: input.action === 'create' ? 201 : 200, headers});
      } catch (error) {
        return failure(error);
      }
    },
  };
}

const handlers = createProductAdminHandlers();
export const GET = handlers.GET;
export const POST = handlers.POST;
