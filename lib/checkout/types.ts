export type CheckoutInput = {
  idempotencyKey: string;
  items: Array<{productId: string; quantity: number}>;
};

export type CheckoutConflict = {
  productId: string;
  code: 'unavailable' | 'out_of_stock' | 'insufficient_stock';
};

export type CheckoutResult = {
  order: {
    id: string;
    status: 'PLACED' | 'PROCESSING' | 'COMPLETED' | 'CANCELLED';
    currency: 'PLN';
    subtotalGrosz: number;
    totalGrosz: number;
    createdAt: string;
    items: Array<{
      productId: string;
      productName: string;
      unitPriceGrosz: number;
      quantity: number;
      lineTotalGrosz: number;
    }>;
  };
  receiptToken: string;
  replayed: boolean;
};

export class CheckoutIdentityConflictError extends Error {}

export class CheckoutConflictError extends Error {
  constructor(readonly conflicts: CheckoutConflict[]) {
    super('Inventory conflict.');
    this.name = 'CheckoutConflictError';
  }
}
