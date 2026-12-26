import {AdminAccessError, requireAdmin} from '../../../../lib/auth/admin';
import {readSessionToken} from '../../../../lib/auth/session';
import {getPrisma} from '../../../../lib/db/prisma';

type VerifyAdmin = (token: string) => Promise<unknown>;

export function createAdminAccessHandler(verify: VerifyAdmin = (token) => requireAdmin(getPrisma(), token)) {
  return async function adminAccess(request: Request): Promise<Response> {
    const headers = {'cache-control': 'private, no-store'};
    try {
      const token = readSessionToken(request);
      if (!token) throw new AdminAccessError(401);
      await verify(token);
      return new Response(null, {status: 204, headers});
    } catch (error) {
      if (error instanceof AdminAccessError) return Response.json({error: error.message}, {status: error.status, headers});
      return Response.json({error: 'Admin access temporarily unavailable.'}, {status: 503, headers});
    }
  };
}

export const GET = createAdminAccessHandler();
