import {ZodError} from 'zod';
import {getPrisma} from '../../../lib/db/prisma';
import {parseReceiptLookup} from '../../../lib/receipts/query';
import {findGuestReceipt} from '../../../lib/receipts/service';
import type {GuestReceiptOrder} from '../../../lib/receipts/types';
import {consumeRateLimit, createRateLimitIdentity, RateLimitExceededError} from '../../../lib/security/rate-limit';
import {requestIsCrossSite} from '../../../lib/security/request';

type FindReceipt = (token: string) => Promise<GuestReceiptOrder | null>;
type LimitCheck = (request: Request) => Promise<void>;

const defaultFindReceipt: FindReceipt = (token) => findGuestReceipt(getPrisma(), token);
const defaultLimitCheck: LimitCheck = (request) => {
  const identityHash = createRateLimitIdentity(request, process.env.RATE_LIMIT_SECRET ?? '');
  return consumeRateLimit(getPrisma(), {
    scope: 'guest-receipt', identityHash, limit: 10, windowMs: 15 * 60 * 1000,
  });
};

export function createReceiptLookupHandler(
  findReceipt: FindReceipt = defaultFindReceipt,
  checkLimit: LimitCheck = findReceipt === defaultFindReceipt ? defaultLimitCheck : async () => undefined,
) {
  return async function receiptLookupHandler(request: Request): Promise<Response> {
    if (requestIsCrossSite(request)) return Response.json({error: 'Forbidden.'}, {status: 403});
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
      return Response.json({error: 'Invalid receipt.'}, {status: 400});
    }
    try {
      const {receiptToken} = parseReceiptLookup(await request.json());
      await checkLimit(request);
      const order = await findReceipt(receiptToken);
      return order
        ? Response.json({order}, {headers: {'cache-control': 'no-store'}})
        : Response.json({error: 'Receipt not found.'}, {status: 404, headers: {'cache-control': 'no-store'}});
    } catch (error) {
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return Response.json({error: 'Invalid receipt.'}, {status: 400});
      }
      if (error instanceof RateLimitExceededError) {
        return Response.json({error: 'Too many receipt attempts.'}, {
          status: 429, headers: {'retry-after': String(error.retryAfterSeconds)},
        });
      }
      return Response.json({error: 'Receipt temporarily unavailable.'}, {status: 503});
    }
  };
}

export const POST = createReceiptLookupHandler();
