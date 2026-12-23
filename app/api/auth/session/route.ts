import {getPrisma} from '../../../../lib/db/prisma';
import {resolveSession} from '../../../../lib/auth/service';
import {expiredSessionCookie, readSessionToken} from '../../../../lib/auth/session';
import type {AuthSession} from '../../../../lib/auth/types';

type ResolveFunction = (token: string) => Promise<AuthSession | null>;
const defaultResolve: ResolveFunction = (token) => resolveSession(getPrisma(), token);

export function createSessionHandler(runResolve: ResolveFunction = defaultResolve) {
  return async function sessionHandler(request: Request): Promise<Response> {
    const token = readSessionToken(request);
    if (!token) return Response.json({user: null}, {headers: {'cache-control': 'no-store'}});
    try {
      const session = await runResolve(token);
      if (!session) {
        return Response.json({user: null}, {
          headers: {'cache-control': 'no-store', 'set-cookie': expiredSessionCookie()},
        });
      }
      return Response.json(session, {headers: {'cache-control': 'no-store'}});
    } catch {
      return Response.json({error: 'Session temporarily unavailable.'}, {status: 503, headers: {'cache-control': 'no-store'}});
    }
  };
}

export const GET = createSessionHandler();
