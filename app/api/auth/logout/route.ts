import {getPrisma} from '../../../../lib/db/prisma';
import {revokeSession} from '../../../../lib/auth/service';
import {expiredSessionCookie, readSessionToken} from '../../../../lib/auth/session';
import {requestIsCrossSite} from '../../../../lib/security/request';

type RevokeFunction = (token: string) => Promise<void>;
const defaultRevoke: RevokeFunction = (token) => revokeSession(getPrisma(), token);

export function createLogoutHandler(runRevoke: RevokeFunction = defaultRevoke) {
  return async function logoutHandler(request: Request): Promise<Response> {
    if (requestIsCrossSite(request)) return Response.json({error: 'Forbidden.'}, {status: 403});
    const token = readSessionToken(request);
    try {
      if (token) await runRevoke(token);
      return new Response(null, {
        status: 204,
        headers: {'cache-control': 'no-store', 'set-cookie': expiredSessionCookie()},
      });
    } catch {
      return Response.json({error: 'Logout temporarily unavailable.'}, {status: 503, headers: {'cache-control': 'no-store'}});
    }
  };
}

export const POST = createLogoutHandler();
