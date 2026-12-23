import {ZodError} from 'zod';
import {parseCredentials} from '../../../../lib/auth/query';
import {register} from '../../../../lib/auth/service';
import {sessionCookie} from '../../../../lib/auth/session';
import {AccountExistsError, type Credentials, type IssuedSession} from '../../../../lib/auth/types';
import {getPrisma} from '../../../../lib/db/prisma';
import {consumeRateLimit, createRateLimitIdentity, RateLimitExceededError} from '../../../../lib/security/rate-limit';
import {requestIsCrossSite} from '../../../../lib/security/request';

type RegisterFunction = (credentials: Credentials) => Promise<IssuedSession>;
type LimitCheck = (request: Request) => Promise<void>;
const defaultRegister: RegisterFunction = (credentials) => register(getPrisma(), credentials);
const defaultLimit: LimitCheck = (request) => consumeRateLimit(getPrisma(), {
  scope: 'auth-register',
  identityHash: createRateLimitIdentity(request, process.env.RATE_LIMIT_SECRET ?? ''),
  limit: 5,
  windowMs: 60 * 60 * 1000,
});

export function createRegisterHandler(
  runRegister: RegisterFunction = defaultRegister,
  checkLimit: LimitCheck = runRegister === defaultRegister ? defaultLimit : async () => undefined,
) {
  return async function registerHandler(request: Request): Promise<Response> {
    if (requestIsCrossSite(request)) return Response.json({error: 'Forbidden.'}, {status: 403});
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return Response.json({error: 'Invalid registration.'}, {status: 400});
    }
    try {
      const credentials = parseCredentials(await request.json());
      await checkLimit(request);
      const session = await runRegister(credentials);
      return Response.json({user: session.user, expiresAt: session.expiresAt}, {
        status: 201,
        headers: {'cache-control': 'no-store', 'set-cookie': sessionCookie(session.token, new Date(session.expiresAt))},
      });
    } catch (error) {
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return Response.json({error: 'Invalid registration.'}, {status: 400});
      }
      if (error instanceof AccountExistsError) {
        return Response.json({error: 'Account already exists.'}, {status: 409, headers: {'cache-control': 'no-store'}});
      }
      if (error instanceof RateLimitExceededError) {
        return Response.json({error: 'Too many registration attempts.'}, {
          status: 429, headers: {'cache-control': 'no-store', 'retry-after': String(error.retryAfterSeconds)},
        });
      }
      return Response.json({error: 'Registration temporarily unavailable.'}, {status: 503, headers: {'cache-control': 'no-store'}});
    }
  };
}

export const POST = createRegisterHandler();
