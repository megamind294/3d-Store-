import {ZodError} from 'zod';
import {parseCredentials} from '../../../../lib/auth/query';
import {login} from '../../../../lib/auth/service';
import {sessionCookie} from '../../../../lib/auth/session';
import {InvalidCredentialsError, type Credentials, type IssuedSession} from '../../../../lib/auth/types';
import {getPrisma} from '../../../../lib/db/prisma';
import {consumeRateLimit, createRateLimitIdentity, RateLimitExceededError} from '../../../../lib/security/rate-limit';
import {requestIsCrossSite} from '../../../../lib/security/request';

type LoginFunction = (credentials: Credentials) => Promise<IssuedSession>;
type LimitCheck = (request: Request) => Promise<void>;
const defaultLogin: LoginFunction = (credentials) => login(getPrisma(), credentials);
const defaultLimit: LimitCheck = (request) => consumeRateLimit(getPrisma(), {
  scope: 'auth-login',
  identityHash: createRateLimitIdentity(request, process.env.RATE_LIMIT_SECRET ?? ''),
  limit: 10,
  windowMs: 15 * 60 * 1000,
});

export function createLoginHandler(
  runLogin: LoginFunction = defaultLogin,
  checkLimit: LimitCheck = runLogin === defaultLogin ? defaultLimit : async () => undefined,
) {
  return async function loginHandler(request: Request): Promise<Response> {
    if (requestIsCrossSite(request)) return Response.json({error: 'Forbidden.'}, {status: 403});
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return Response.json({error: 'Invalid login.'}, {status: 400});
    }
    try {
      const credentials = parseCredentials(await request.json());
      await checkLimit(request);
      const session = await runLogin(credentials);
      return Response.json({user: session.user, expiresAt: session.expiresAt}, {
        headers: {'cache-control': 'no-store', 'set-cookie': sessionCookie(session.token, new Date(session.expiresAt))},
      });
    } catch (error) {
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return Response.json({error: 'Invalid login.'}, {status: 400, headers: {'cache-control': 'no-store'}});
      }
      if (error instanceof InvalidCredentialsError) {
        return Response.json({error: 'Invalid email or password.'}, {status: 401, headers: {'cache-control': 'no-store'}});
      }
      if (error instanceof RateLimitExceededError) {
        return Response.json({error: 'Too many login attempts.'}, {
          status: 429, headers: {'cache-control': 'no-store', 'retry-after': String(error.retryAfterSeconds)},
        });
      }
      return Response.json({error: 'Login temporarily unavailable.'}, {status: 503, headers: {'cache-control': 'no-store'}});
    }
  };
}

export const POST = createLoginHandler();
