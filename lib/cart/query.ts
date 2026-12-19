import {z} from 'zod';
import type {CartConflict, CartInput, CartQuote, CartRepository} from './types';

const cartInputSchema = z.object({
  items: z.array(z.object({
    productId: z.string().min(1).max(100),
    quantity: z.number().int().min(1).max(20),
  }).strict()).max(50),
}).strict().superRefine((cart, context) => {
  const ids = new Set<string>();
  cart.items.forEach((item, index) => {
    if (ids.has(item.productId)) {
      context.addIssue({code: 'custom', path: ['items', index, 'productId'], message: 'Duplicate product ID.'});
    }
    ids.add(item.productId);
  });
});

const cartQuoteSchema = z.object({
  currency: z.literal('PLN'),
  items: z.array(z.object({
    productId: z.string().min(1).max(100),
    slug: z.string().min(1),
    name: z.string().min(1),
    quantity: z.number().int().min(1).max(20),
    unitPriceGrosz: z.number().int().nonnegative(),
    lineTotalGrosz: z.number().int().nonnegative(),
    inStock: z.boolean(),
    canFulfill: z.boolean(),
  }).strict()),
  subtotalGrosz: z.number().int().nonnegative(),
  conflicts: z.array(z.object({
    productId: z.string().min(1).max(100),
    code: z.enum(['unavailable', 'out_of_stock', 'insufficient_stock']),
  }).strict()),
}).strict();

export function parseCartInput(input: unknown): CartInput {
  return cartInputSchema.parse(input);
}

export function parseCartQuote(input: unknown): CartQuote {
  return cartQuoteSchema.parse(input);
}

export async function quoteParsedCart(repository: CartRepository, input: CartInput): Promise<CartQuote> {
  const products = await repository.findActiveByIds(input.items.map((item) => item.productId));
  const productsById = new Map(products.map((product) => [product.id, product]));
  const conflicts: CartConflict[] = [];
  const items = input.items.flatMap((line) => {
    const product = productsById.get(line.productId);
    if (!product) {
      conflicts.push({productId: line.productId, code: 'unavailable'});
      return [];
    }

    const inStock = product.stock > 0;
    const canFulfill = product.stock >= line.quantity;
    if (!inStock) conflicts.push({productId: line.productId, code: 'out_of_stock'});
    else if (!canFulfill) conflicts.push({productId: line.productId, code: 'insufficient_stock'});

    return [{
      productId: product.id,
      slug: product.slug,
      name: product.name,
      quantity: line.quantity,
      unitPriceGrosz: product.priceGrosz,
      lineTotalGrosz: product.priceGrosz * line.quantity,
      inStock,
      canFulfill,
    }];
  });

  return {
    currency: 'PLN',
    items,
    subtotalGrosz: items.reduce((total, item) => total + item.lineTotalGrosz, 0),
    conflicts,
  };
}

export async function quoteCart(repository: CartRepository, input: unknown): Promise<CartQuote> {
  return quoteParsedCart(repository, parseCartInput(input));
}
