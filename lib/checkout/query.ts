import {z} from 'zod';
import type {CheckoutInput} from './types';

const checkoutInputSchema = z.object({
  idempotencyKey: z.string().uuid(),
  items: z.array(z.object({
    productId: z.string().min(1).max(100),
    quantity: z.number().int().min(1).max(20),
  }).strict()).min(1).max(50),
}).strict().superRefine((checkout, context) => {
  const ids = new Set<string>();
  checkout.items.forEach((item, index) => {
    if (ids.has(item.productId)) {
      context.addIssue({code: 'custom', path: ['items', index, 'productId'], message: 'Duplicate product ID.'});
    }
    ids.add(item.productId);
  });
});

export function parseCheckoutInput(input: unknown): CheckoutInput {
  return checkoutInputSchema.parse(input);
}
