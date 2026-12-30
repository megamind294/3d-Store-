import {describe, expect, it, vi} from 'vitest';
import {createAdminOrderHandlers} from '../app/api/admin/orders/route';
import {OrderConflict} from '../lib/admin/orders';

const url = 'https://shop.test/api/admin/orders';
const token = 'a'.repeat(43);
const cookie = 'nova_session=' + token;
const input = {orderId: 'order-1', from: 'PLACED', to: 'CANCELLED'};
const post = (body: unknown, headers: Record<string, string> = {}) => new Request(url, {
  method: 'POST', body: JSON.stringify(body), headers: {cookie, 'content-type': 'application/json', ...headers},
});

describe('order administration HTTP boundary', () => {
  it('rejects unauthenticated, cross-origin and invalid mutations', async () => {
    const mutate = vi.fn();
    const {POST} = createAdminOrderHandlers({mutate, list: vi.fn()});
    expect((await POST(post(input, {cookie: ''}))).status).toBe(401);
    expect((await POST(post(input, {origin: 'https://outside.test'}))).status).toBe(403);
    expect((await POST(post({...input, actorId: 'untrusted'}))).status).toBe(400);
    expect((await POST(post({...input, to: 'PAID'}))).status).toBe(400);
    expect(mutate).not.toHaveBeenCalled();
  });

  it('validates pagination and returns private responses and state conflicts', async () => {
    const list = vi.fn().mockResolvedValue([]);
    const {GET, POST} = createAdminOrderHandlers({list, mutate: vi.fn().mockRejectedValue(new OrderConflict())});
    expect((await GET(new Request(url + '?offset=-1', {headers: {cookie}}))).status).toBe(400);
    const result = await GET(new Request(url + '?status=PLACED&offset=25', {headers: {cookie}}));
    expect(list).toHaveBeenCalledWith(token, 'PLACED', 25);
    expect(result.headers.get('cache-control')).toBe('private, no-store');
    expect((await POST(post(input))).status).toBe(409);
  });
});
