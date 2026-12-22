export type GuestReceiptOrder = {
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
