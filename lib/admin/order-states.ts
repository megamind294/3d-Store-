import {z} from 'zod';

export const orderStatus = z.enum(['PLACED', 'PROCESSING', 'COMPLETED', 'CANCELLED']);
export type OrderStatus = z.infer<typeof orderStatus>;
export const allowedTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
