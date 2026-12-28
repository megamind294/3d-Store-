import {z, ZodError} from 'zod';
import {adjustInventory, adjustmentSchema, listAdjustments, StockConflict, type Adjustment} from '../../../../lib/admin/inventory';
import {AdminAccessError, requireAdmin} from '../../../../lib/auth/admin';
import {readSessionToken} from '../../../../lib/auth/session';
import {getPrisma} from '../../../../lib/db/prisma';
import {requestIsCrossSite} from '../../../../lib/security/request';

const headers = {'cache-control': 'private, no-store'};
const query = z.object({productId: z.string().min(1).max(100), offset: z.string().regex(/^\d{1,5}$/).transform(Number)});
const defaults = {
  async list(token: string, productId: string, offset: number) {
    const db = getPrisma();
    await requireAdmin(db, token);
    return listAdjustments(db, productId, offset);
  },
  async mutate(token: string, input: Adjustment) {
    return getPrisma().$transaction(async (db) => {
      const actor = await requireAdmin(db, token);
      return adjustInventory(db, actor.id, input);
    });
  },
};
function failure(error: unknown) {
  if (error instanceof AdminAccessError) return Response.json({error: error.message}, {status: error.status, headers});
  if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({error: 'Invalid inventory request.'}, {status: 400, headers});
  if (error instanceof StockConflict) return Response.json({error: 'Stock or product state changed, or adjustment is out of bounds. Refresh inventory before retrying.'}, {status: 409, headers});
  return Response.json({error: 'Inventory administration temporarily unavailable.'}, {status: 503, headers});
}

export function createInventoryHandlers(operations = defaults) {
  return {
    async GET(request: Request) {
      try {
        const token = readSessionToken(request);
        if (!token) throw new AdminAccessError(401);
        const params = new URL(request.url).searchParams;
        const {productId, offset} = query.parse({productId: params.get('productId'), offset: params.get('offset') ?? '0'});
        return Response.json({adjustments: await operations.list(token, productId, offset)}, {headers});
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
        const input = adjustmentSchema.parse(await request.json());
        return Response.json({adjustment: await operations.mutate(token, input)}, {status: 201, headers});
      } catch (error) {
        return failure(error);
      }
    },
  };
}

const handlers = createInventoryHandlers();
export const GET = handlers.GET;
export const POST = handlers.POST;
