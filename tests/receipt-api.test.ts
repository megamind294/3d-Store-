import {describe, expect, it, vi} from 'vitest';
import {createReceiptLookupHandler} from '../app/api/receipts/route';
import {RateLimitExceededError} from '../lib/security/rate-limit';

const receipt = {
  id: 'order-1', status: 'PLACED' as const, currency: 'PLN' as const,
  subtotalGrosz: 1250, totalGrosz: 1250, createdAt: '2026-12-22T12:00:00.000Z',
  items: [{productId: 'product-1', productName: 'Server product', unitPriceGrosz: 1250, quantity: 1, lineTotalGrosz: 1250}],
};

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://shop.test/api/receipts', {
    method: 'POST', headers: {'content-type': 'application/json', ...headers}, body: JSON.stringify(body),
  });
}

describe('POST /api/receipts', () => {
  it('returns only the matching order after the shared limit check', async () => {
    const find = vi.fn().mockResolvedValue(receipt);
    const limit = vi.fn().mockResolvedValue(undefined);
    const response = await createReceiptLookupHandler(find, limit)(request({receiptToken: 'private-token'}));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(limit).toHaveBeenCalledOnce();
    expect(find).toHaveBeenCalledWith('private-token');
    await expect(response.json()).resolves.toEqual({order: receipt});
  });

  it('validates and rejects cross-site requests before dependencies run', async () => {
    const find = vi.fn();
    const limit = vi.fn();
    expect((await createReceiptLookupHandler(find, limit)(request({receiptToken: ''}))).status).toBe(400);
    expect((await createReceiptLookupHandler(find, limit)(request({receiptToken: 'token'}, {origin: 'https://attacker.test'}))).status).toBe(403);
    expect(find).not.toHaveBeenCalled();
    expect(limit).not.toHaveBeenCalled();
  });

  it('uses the same generic not-found response for unknown tokens', async () => {
    const response = await createReceiptLookupHandler(async () => null, async () => undefined)(request({receiptToken: 'unknown-token'}));
    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({error: 'Receipt not found.'});
  });

  it('returns a stable 429 with Retry-After', async () => {
    const response = await createReceiptLookupHandler(async () => receipt, async () => { throw new RateLimitExceededError(23); })(request({receiptToken: 'token'}));
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('23');
    await expect(response.json()).resolves.toEqual({error: 'Too many receipt attempts.'});
  });

  it('contains internal failures', async () => {
    const response = await createReceiptLookupHandler(async () => { throw new Error('database secret'); }, async () => undefined)(request({receiptToken: 'token'}));
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({error: 'Receipt temporarily unavailable.'});
  });
});
