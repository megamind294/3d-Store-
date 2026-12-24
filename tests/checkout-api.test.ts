import {describe, expect, it, vi} from 'vitest';
import {createCheckoutHandler} from '../app/api/checkout/route';
import {CheckoutConflictError, CheckoutIdentityConflictError, type CheckoutResult} from '../lib/checkout/types';
import {RateLimitExceededError} from '../lib/security/rate-limit';

const input = {idempotencyKey: '2f43895b-aa17-4ca2-8c9b-950805ffd5aa', items: [{productId: 'prod-arc-one', quantity: 1}]};
const result: CheckoutResult = {
  order: {id: 'order-1', status: 'PLACED', currency: 'PLN', subtotalGrosz: 100, totalGrosz: 100,
    createdAt: '2026-12-20T00:00:00.000Z', items: [{productId: 'prod-arc-one', productName: 'Arc One', unitPriceGrosz: 100, quantity: 1, lineTotalGrosz: 100}]},
  receiptToken: 'token', replayed: false,
};
const crossSiteHeaders: Array<Record<string, string>> = [
  {'origin': 'https://attacker.test'},
  {'sec-fetch-site': 'cross-site'},
];

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://shop.test/api/checkout', {
    method: 'POST', headers: {'content-type': 'application/json', ...headers}, body: JSON.stringify(body),
  });
}

describe('POST /api/checkout', () => {
  it('creates a simulated order from validated input', async () => {
    const run = vi.fn().mockResolvedValue(result);
    const response = await createCheckoutHandler(run)(request(input));
    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(run).toHaveBeenCalledWith(input, expect.any(Request));
    await expect(response.json()).resolves.toEqual(result);
  });

  it('validates before invoking checkout', async () => {
    const run = vi.fn();
    const response = await createCheckoutHandler(run)(request({...input, totalGrosz: 1}));
    expect(response.status).toBe(400);
    expect(run).not.toHaveBeenCalled();
  });

  it('returns 200 for an idempotent replay', async () => {
    const response = await createCheckoutHandler(async () => ({...result, replayed: true}))(request(input));
    expect(response.status).toBe(200);
  });

  it('requires a JSON content type before invoking checkout', async () => {
    const run = vi.fn();
    const response = await createCheckoutHandler(run)(new Request('https://shop.test/api/checkout', {
      method: 'POST', body: JSON.stringify(input),
    }));
    expect(response.status).toBe(400);
    expect(run).not.toHaveBeenCalled();
  });

  it.each(crossSiteHeaders)('rejects cross-site mutations', async (headers) => {
    const run = vi.fn();
    const response = await createCheckoutHandler(run)(request(input, headers));
    expect(response.status).toBe(403);
    expect(run).not.toHaveBeenCalled();
  });

  it('returns structured inventory conflicts', async () => {
    const run = vi.fn().mockRejectedValue(new CheckoutConflictError([{productId: 'prod-arc-one', code: 'out_of_stock'}]));
    const response = await createCheckoutHandler(run)(request(input));
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({error: 'Inventory conflict.', conflicts: [{productId: 'prod-arc-one', code: 'out_of_stock'}]});
  });

  it('rejects checkout owner mismatches without returning a receipt', async () => {
    const run = vi.fn().mockRejectedValue(new CheckoutIdentityConflictError());
    const response = await createCheckoutHandler(run)(request(input));
    expect(response.status).toBe(409);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({error: 'Checkout could not be replayed for this session.'});
  });

  it('does not expose internal failures', async () => {
    const response = await createCheckoutHandler(async () => { throw new Error('database secret'); })(request(input));
    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({error: 'Checkout temporarily unavailable.'});
  });

  it('runs a shared limit after validation and returns Retry-After on exhaustion', async () => {
    const run = vi.fn().mockResolvedValue(result);
    const limited = await createCheckoutHandler(run, async () => { throw new RateLimitExceededError(31); })(request(input));
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('31');
    expect(run).not.toHaveBeenCalled();

    const limit = vi.fn();
    await createCheckoutHandler(run, limit)(request({...input, unexpected: true}));
    expect(limit).not.toHaveBeenCalled();
  });
});
