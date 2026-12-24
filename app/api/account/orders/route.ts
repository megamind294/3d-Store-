import {listAccountOrders} from '../../../../lib/account/orders';
import {resolveSession} from '../../../../lib/auth/service';
import {readSessionToken} from '../../../../lib/auth/session';
import {getPrisma} from '../../../../lib/db/prisma';

type FindOwner = (token: string) => Promise<string | null>;
type ListOrders = (userId: string) => ReturnType<typeof listAccountOrders>;

const findOwner: FindOwner = async (token) => (await resolveSession(getPrisma(), token))?.user.id ?? null;

export function createAccountOrdersHandler(
  resolveOwner: FindOwner = findOwner,
  listOrders: ListOrders = (userId) => listAccountOrders(getPrisma(), userId),
) {
  return async function accountOrders(request: Request) {
    const headers = {'cache-control': 'private, no-store'};
    const unauthorized = () => Response.json({error: 'Sign in to see your orders.'}, {status: 401, headers});
    const token = readSessionToken(request);
    if (!token) return unauthorized();

    try {
      const userId = await resolveOwner(token);
      if (!userId) return unauthorized();
      return Response.json({orders: await listOrders(userId)}, {headers});
    } catch {
      return Response.json({error: 'Order history temporarily unavailable.'}, {status: 503, headers});
    }
  };
}

export const GET = createAccountOrdersHandler();
