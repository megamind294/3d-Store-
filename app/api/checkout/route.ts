import {resolveSession} from '../../../lib/auth/service';
import {expiredSessionCookie, readSessionToken} from '../../../lib/auth/session';
import {ZodError} from 'zod';
import {checkout} from '../../../lib/checkout/service';
import {parseCheckoutInput} from '../../../lib/checkout/query';
import {CheckoutConflictError, CheckoutIdentityConflictError, type CheckoutInput, type CheckoutResult} from '../../../lib/checkout/types';
import {getPrisma} from '../../../lib/db/prisma';
import {consumeRateLimit, createRateLimitIdentity, RateLimitExceededError} from '../../../lib/security/rate-limit';
import {requestIsCrossSite} from '../../../lib/security/request';

type CheckoutFunction = (input: CheckoutInput, request: Request) => Promise<CheckoutResult>;
class InvalidCheckoutSessionError extends Error {}
type LimitCheck = (request: Request) => Promise<void>;

const defaultCheckout: CheckoutFunction = async (input, request) => {
  const prisma = getPrisma();
  const token = readSessionToken(request);
  const session = token ? await resolveSession(prisma, token) : null;
  if (token && !session) throw new InvalidCheckoutSessionError();
  return checkout(prisma, input, process.env.RECEIPT_TOKEN_SECRET ?? '', session?.user.id ?? null);
};
const defaultLimitCheck: LimitCheck = (request) => {
  const identityHash = createRateLimitIdentity(request, process.env.RATE_LIMIT_SECRET ?? '');
  return consumeRateLimit(getPrisma(), {
    scope: 'guest-checkout', identityHash, limit: 5, windowMs: 10 * 60 * 1000,
  });
};

export function createCheckoutHandler(
  runCheckout: CheckoutFunction = defaultCheckout,
  checkLimit: LimitCheck = runCheckout === defaultCheckout ? defaultLimitCheck : async () => undefined,
) {
  return async function checkoutHandler(request: Request): Promise<Response> {
    if (requestIsCrossSite(request)) {
      return Response.json({error: 'Forbidden.'}, {status: 403});
    }
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return Response.json({error: 'Invalid checkout.'}, {status: 400});
    }

    try {
      const input = parseCheckoutInput(await request.json());
      await checkLimit(request);
      const result = await runCheckout(input, request);
      return Response.json(result, {
        status: result.replayed ? 200 : 201,
        headers: {'cache-control': 'no-store'},
      });
    } catch (error) {
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return Response.json({error: 'Invalid checkout.'}, {status: 400});
      }
      if (error instanceof InvalidCheckoutSessionError) {
        return Response.json({error: 'Session expired. Refresh your account session before retrying.'}, {
          status: 401, headers: {'cache-control': 'no-store', 'set-cookie': expiredSessionCookie()},
        });
      }
      if (error instanceof CheckoutIdentityConflictError) {
        return Response.json({error: 'Checkout could not be replayed for this session.'}, {
          status: 409, headers: {'cache-control': 'no-store'},
        });
      }
      if (error instanceof CheckoutConflictError) {
        return Response.json({error: 'Inventory conflict.', conflicts: error.conflicts}, {status: 409});
      }
      if (error instanceof RateLimitExceededError) {
        return Response.json({error: 'Too many checkout attempts.'}, {
          status: 429, headers: {'retry-after': String(error.retryAfterSeconds)},
        });
      }
      return Response.json({error: 'Checkout temporarily unavailable.'}, {status: 503});
    }
  };
}

export const POST = createCheckoutHandler();
