import {z} from 'zod';
import type {CheckoutInput, CheckoutResult} from './types';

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

const checkoutResultSchema = z.object({
  order: z.object({
    id: z.string().min(1).max(100),
    status: z.enum(['PLACED', 'PROCESSING', 'COMPLETED', 'CANCELLED']),
    currency: z.literal('PLN'),
    subtotalGrosz: z.number().int().nonnegative(),
    totalGrosz: z.number().int().nonnegative(),
    createdAt: z.string().datetime(),
    items: z.array(z.object({
      productId: z.string().min(1).max(100),
      productName: z.string().min(1).max(200),
      unitPriceGrosz: z.number().int().nonnegative(),
      quantity: z.number().int().min(1).max(20),
      lineTotalGrosz: z.number().int().nonnegative(),
    }).strict()).min(1).max(50),
  }).strict(),
  receiptToken: z.string().min(1).max(200),
  replayed: z.boolean(),
}).strict().superRefine((result, context) => {
  result.order.items.forEach((item, index) => {
    if (item.lineTotalGrosz !== item.unitPriceGrosz * item.quantity) {
      context.addIssue({code: 'custom', path: ['order', 'items', index, 'lineTotalGrosz'], message: 'Invalid line total.'});
    }
  });
  const subtotal = result.order.items.reduce((total, item) => total + item.lineTotalGrosz, 0);
  if (result.order.subtotalGrosz !== subtotal || result.order.totalGrosz !== subtotal) {
    context.addIssue({code: 'custom', path: ['order', 'totalGrosz'], message: 'Invalid order total.'});
  }
});

export function parseCheckoutResult(input: unknown): CheckoutResult {
  return checkoutResultSchema.parse(input);
}
