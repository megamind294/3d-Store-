import {z} from 'zod';
import type {CartLine} from './types';

export const CART_STORAGE_KEY = 'nova-cart-v1';

const storedCartSchema = z.object({
  version: z.literal(1),
  items: z.array(z.object({
    productId: z.string().min(1).max(100),
    quantity: z.number().int().min(1).max(20),
  }).strict()).max(50),
}).strict().superRefine((cart, context) => {
  const ids = new Set<string>();
  cart.items.forEach((item, index) => {
    if (ids.has(item.productId)) context.addIssue({code: 'custom', path: ['items', index], message: 'Duplicate product.'});
    ids.add(item.productId);
  });
});

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'setItem'>;

export function readCart(storage: ReadStorage): CartLine[] {
  try {
    const raw = storage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    return storedCartSchema.parse(JSON.parse(raw)).items;
  } catch {
    return [];
  }
}

export function writeCart(storage: WriteStorage, items: CartLine[]): boolean {
  try {
    storage.setItem(CART_STORAGE_KEY, JSON.stringify(storedCartSchema.parse({version: 1, items})));
    return true;
  } catch {
    return false;
  }
}

export function addCartLine(items: CartLine[], productId: string, quantity = 1): CartLine[] {
  if (!Number.isFinite(quantity)) return items;
  const existing = items.find((item) => item.productId === productId);
  if (existing) return items.map((item) => item.productId === productId
    ? {...item, quantity: Math.min(20, item.quantity + quantity)}
    : item);
  if (items.length >= 50) return items;
  return [...items, {productId, quantity: Math.max(1, Math.min(20, quantity))}];
}

export function setCartQuantity(items: CartLine[], productId: string, quantity: number): CartLine[] {
  if (!Number.isFinite(quantity)) return items;
  if (quantity <= 0) return removeCartLine(items, productId);
  return items.map((item) => item.productId === productId
    ? {...item, quantity: Math.min(20, Math.max(1, Math.trunc(quantity)))}
    : item);
}

export function removeCartLine(items: CartLine[], productId: string): CartLine[] {
  return items.filter((item) => item.productId !== productId);
}
