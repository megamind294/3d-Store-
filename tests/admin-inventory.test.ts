import {describe, expect, it, vi} from 'vitest';
import {createInventoryHandlers} from '../app/api/admin/inventory/route';
import {StockConflict} from '../lib/admin/inventory';
import {AdminAccessError} from '../lib/auth/admin';

const cookie = 'nova_session=' + 'a'.repeat(43);
const url = 'https://shop.test/api/admin/inventory';
const input = {productId: 'product-1', expectedStock: 3, delta: -1, reason: 'Damaged item'};
const post = (body: unknown, headers: Record<string, string> = {}) => new Request(url, {
  method: 'POST', body: JSON.stringify(body), headers: {cookie, 'content-type': 'application/json', ...headers},
});

describe('admin inventory API', () => {
  it('rejects missing sessions, foreign origins and invalid or extra fields before mutation', async () => {
    const mutate = vi.fn();
    const {POST} = createInventoryHandlers({mutate, list: vi.fn()});
    expect((await POST(post(input, {cookie: ''}))).status).toBe(401);
    expect((await POST(post(input, {origin: 'https://other.test'}))).status).toBe(403);
    for (const extra of [{delta: 0}, {delta: 0.5}, {delta: 10001}, {expectedStock: -1}, {actorId: 'forged'}]) {
      expect((await POST(post({...input, ...extra}))).status).toBe(400);
    }
    expect(mutate).not.toHaveBeenCalled();
  });

  it('reports stale stock and keeps audit reads private and bounded', async () => {
    const list = vi.fn().mockResolvedValue([]);
    const mutate = vi.fn().mockRejectedValue(new StockConflict());
    const handlers = createInventoryHandlers({mutate, list});
    expect((await handlers.POST(post(input))).status).toBe(409);
    expect((await handlers.GET(new Request(url + '?productId=p', {headers: {cookie: ''}}))).status).toBe(401);
    list.mockRejectedValueOnce(new AdminAccessError(403));
    expect((await handlers.GET(new Request(url + '?productId=p', {headers: {cookie}}))).status).toBe(403);
    expect((await handlers.GET(new Request(url + '?productId=p&offset=-1', {headers: {cookie}}))).status).toBe(400);
    const history = await handlers.GET(new Request(url + '?productId=p&offset=25', {headers: {cookie}}));
    expect(history.headers.get('cache-control')).toBe('private, no-store');
    expect(list).toHaveBeenLastCalledWith('a'.repeat(43), 'p', 25);
    await expect(history.json()).resolves.toEqual({adjustments: []});
  });
});
