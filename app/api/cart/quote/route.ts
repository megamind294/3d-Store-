import {ZodError} from 'zod';
import {PrismaCartRepository} from '../../../../lib/cart/prisma-repository';
import {parseCartInput, quoteParsedCart} from '../../../../lib/cart/query';
import type {CartRepository} from '../../../../lib/cart/types';
import {getPrisma} from '../../../../lib/db/prisma';

type RepositoryFactory = () => CartRepository;

export function createCartQuoteHandler(
  repositoryFactory: RepositoryFactory = () => new PrismaCartRepository(getPrisma()),
) {
  return async function cartQuoteHandler(request: Request): Promise<Response> {
    try {
      const input = parseCartInput(await request.json());
      const quote = await quoteParsedCart(repositoryFactory(), input);
      return Response.json(quote);
    } catch (error) {
      if (error instanceof ZodError || error instanceof SyntaxError) {
        return Response.json({error: 'Invalid cart.'}, {status: 400});
      }
      return Response.json({error: 'Cart temporarily unavailable.'}, {status: 503});
    }
  };
}

export const POST = createCartQuoteHandler();
