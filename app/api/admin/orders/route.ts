import {z, ZodError} from 'zod';
import {listAdminOrders, OrderConflict, orderStatus, orderTransition, transitionOrder} from '../../../../lib/admin/orders';
import {AdminAccessError, requireAdmin} from '../../../../lib/auth/admin';
import {readSessionToken} from '../../../../lib/auth/session';
import {getPrisma} from '../../../../lib/db/prisma';
import {requestIsCrossSite} from '../../../../lib/security/request';

const headers = {'cache-control': 'private, no-store'};
const query = z.object({status: orderStatus.optional(), offset: z.string().regex(/^\d{1,5}$/).transform(Number)});
const defaults = {
  async list(token: string, status: z.infer<typeof orderStatus> | undefined, offset: number) {
    const db = getPrisma();
    await requireAdmin(db, token);
    return listAdminOrders(db, status, offset);
  },
  async mutate(token: string, input: z.infer<typeof orderTransition>) {
    return getPrisma().$transaction(async (db) => {
      const actor = await requireAdmin(db, token);
      return transitionOrder(db, actor.id, input);
    });
  },
};
function failure(error: unknown) {
  if (error instanceof AdminAccessError) return Response.json({error: error.message}, {status: error.status, headers});
  if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({error: 'Invalid order request.'}, {status: 400, headers});
  if (error instanceof OrderConflict) return Response.json({error: 'Order state changed, transition not allowed, or stock could not be restored. Refresh orders before retrying.'}, {status: 409, headers});
  return Response.json({error: 'Order administration temporarily unavailable.'}, {status: 503, headers});
}

export function createAdminOrderHandlers(operations = defaults) {
  return {
    async GET(request: Request) {
      try {
        const token = readSessionToken(request);
        if (!token) throw new AdminAccessError(401);
        const params = new URL(request.url).searchParams;
        const {status, offset} = query.parse({status: params.get('status') ?? undefined, offset: params.get('offset') ?? '0'});
        return Response.json({orders: await operations.list(token, status, offset)}, {headers});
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
        const input = orderTransition.parse(await request.json());
        return Response.json({order: await operations.mutate(token, input)}, {headers});
      } catch (error) {
        return failure(error);
      }
    },
  };
}

const handlers = createAdminOrderHandlers();
export const GET = handlers.GET;
export const POST = handlers.POST;
