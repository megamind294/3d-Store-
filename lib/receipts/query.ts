import {z} from 'zod';
import type {GuestReceiptOrder} from './types';

const receiptLookupSchema = z.object({
  receiptToken: z.string().min(1).max(200),
}).strict();

export function parseReceiptLookup(input: unknown): {receiptToken: string} {
  return receiptLookupSchema.parse(input);
}

const guestReceiptResponseSchema = z.object({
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
}).strict().superRefine((result, context) => {
  result.order.items.forEach((item, index) => {
    if (item.lineTotalGrosz !== item.unitPriceGrosz * item.quantity) {
      context.addIssue({code: 'custom', path: ['order', 'items', index, 'lineTotalGrosz'], message: 'Invalid line total.'});
    }
  });
  const subtotal = result.order.items.reduce((sum, item) => sum + item.lineTotalGrosz, 0);
  if (result.order.subtotalGrosz !== subtotal || result.order.totalGrosz !== subtotal) {
    context.addIssue({code: 'custom', path: ['order', 'totalGrosz'], message: 'Invalid order total.'});
  }
});

export function parseGuestReceiptResponse(input: unknown): {order: GuestReceiptOrder} {
  return guestReceiptResponseSchema.parse(input);
}
