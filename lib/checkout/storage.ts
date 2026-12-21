import {z} from 'zod';

export const CHECKOUT_STORAGE_KEY = 'nova-checkout-v1';

const receiptSchema = z.object({
  orderId: z.string().min(1).max(100),
  receiptToken: z.string().min(1).max(200),
  createdAt: z.string().datetime(),
  totalGrosz: z.number().int().nonnegative(),
}).strict();

const checkoutStateSchema = z.object({
  version: z.literal(1),
  pending: z.object({
    cartKey: z.string().min(1),
    idempotencyKey: z.string().uuid(),
  }).strict().nullable(),
  receipts: z.array(receiptSchema).max(10),
}).strict();

export type GuestReceipt = z.infer<typeof receiptSchema>;
export type CheckoutStorageState = {
  pending: {cartKey: string; idempotencyKey: string} | null;
  receipts: GuestReceipt[];
};

type CheckoutStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function readCheckoutState(storage: Pick<Storage, 'getItem'>): CheckoutStorageState {
  try {
    const raw = storage.getItem(CHECKOUT_STORAGE_KEY);
    if (!raw) return {pending: null, receipts: []};
    const parsed = checkoutStateSchema.parse(JSON.parse(raw));
    return {pending: parsed.pending, receipts: parsed.receipts};
  } catch {
    return {pending: null, receipts: []};
  }
}

function writeCheckoutState(storage: Pick<Storage, 'setItem'>, state: CheckoutStorageState): boolean {
  try {
    storage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(checkoutStateSchema.parse({version: 1, ...state})));
    return true;
  } catch {
    return false;
  }
}

export function getOrCreatePendingCheckout(
  storage: CheckoutStorage,
  cartKey: string,
  createId: () => string = () => crypto.randomUUID(),
): string | null {
  try {
    const state = readCheckoutState(storage);
    if (state.pending?.cartKey === cartKey) return state.pending.idempotencyKey;
    const idempotencyKey = createId();
    return writeCheckoutState(storage, {pending: {cartKey, idempotencyKey}, receipts: state.receipts})
      ? idempotencyKey
      : null;
  } catch {
    return null;
  }
}

export function saveGuestReceipt(storage: CheckoutStorage, receipt: GuestReceipt): boolean {
  const state = readCheckoutState(storage);
  const receipts = [receipt, ...state.receipts.filter((item) => item.orderId !== receipt.orderId)].slice(0, 10);
  return writeCheckoutState(storage, {pending: null, receipts});
}
