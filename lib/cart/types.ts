export type CartLine = {productId: string; quantity: number};
export type CartInput = {items: CartLine[]};

export type CartProduct = {
  id: string;
  slug: string;
  name: string;
  priceGrosz: number;
  stock: number;
};

export type CartQuoteItem = {
  productId: string;
  slug: string;
  name: string;
  quantity: number;
  unitPriceGrosz: number;
  lineTotalGrosz: number;
  inStock: boolean;
  canFulfill: boolean;
};

export type CartConflictCode = 'unavailable' | 'out_of_stock' | 'insufficient_stock';
export type CartConflict = {productId: string; code: CartConflictCode};

export type CartQuote = {
  currency: 'PLN';
  items: CartQuoteItem[];
  subtotalGrosz: number;
  conflicts: CartConflict[];
};

export interface CartRepository {
  findActiveByIds(ids: string[]): Promise<CartProduct[]>;
}
