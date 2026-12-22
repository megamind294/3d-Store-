import {describe, expect, it} from 'vitest';
import {parseGuestReceiptResponse, parseReceiptLookup} from '../lib/receipts/query';

const response = {order: {
  id: 'order-1', status: 'PLACED', currency: 'PLN', subtotalGrosz: 1250, totalGrosz: 1250,
  createdAt: '2026-12-22T12:00:00.000Z',
  items: [{productId: 'product-1', productName: 'Product', unitPriceGrosz: 1250, quantity: 1, lineTotalGrosz: 1250}],
}};

describe('guest receipt validation', () => {
  it('accepts a bounded private token and a consistent response', () => {
    expect(parseReceiptLookup({receiptToken: 'private-token'})).toEqual({receiptToken: 'private-token'});
    expect(parseGuestReceiptResponse(response)).toEqual(response);
  });

  it.each([
    {},
    {receiptToken: ''},
    {receiptToken: 'token', orderId: 'client-owned'},
  ])('rejects an invalid lookup %#', (input) => expect(() => parseReceiptLookup(input)).toThrow());

  it.each([
    {...response, receiptToken: 'must-not-return'},
    {order: {...response.order, totalGrosz: 9999}},
    {order: {...response.order, items: []}},
  ])('rejects an unsafe or inconsistent response %#', (input) => expect(() => parseGuestReceiptResponse(input)).toThrow());
});
