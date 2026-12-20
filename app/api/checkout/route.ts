import {ZodError} from 'zod';
import {checkout} from '../../../lib/checkout/service';
import {parseCheckoutInput} from '../../../lib/checkout/query';
import {CheckoutConflictError, type CheckoutInput, type CheckoutResult} from '../../../lib/checkout/types';
import {getPrisma} from '../../../lib/db/prisma';

type CheckoutFunction = (input: CheckoutInput) => Promise<CheckoutResult>;

function requestIsCrossSite(request: Request): boolean {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return true;
  const origin = request.headers.get('origin');
  return Boolean(origin && origin !== new URL(request.url).origin);
}

export function createCheckoutHandler(
  runCheckout: CheckoutFunction = (input) => checkout(
    getPrisma(),
    input,
    process.env.RECEIPT_TOKEN_SECRET ?? '',
  ),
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
      const result = await runCheckout(input);
      return Response.json(result, {status: result.replayed ? 200 : 201});
    } catch (error) {
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return Response.json({error: 'Invalid checkout.'}, {status: 400});
      }
      if (error instanceof CheckoutConflictError) {
        return Response.json({error: 'Inventory conflict.', conflicts: error.conflicts}, {status: 409});
      }
      return Response.json({error: 'Checkout temporarily unavailable.'}, {status: 503});
    }
  };
}

export const POST = createCheckoutHandler();
