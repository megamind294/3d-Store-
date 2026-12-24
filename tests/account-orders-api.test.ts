import {describe, expect, it, vi} from 'vitest';
import {createAccountOrdersHandler} from '../app/api/account/orders/route';

const token = 'a'.repeat(43);
function request(cookie?: string) {
  return new Request('https://shop.test/api/account/orders?userId=someone-else', {
    headers: cookie ? {cookie} : {},
  });
}

describe('GET /api/account/orders', () => {
  it('never queries orders for anonymous or invalid sessions', async () => {
    const resolve = vi.fn().mockResolvedValue(null);
    const list = vi.fn();
    const handler = createAccountOrdersHandler(resolve, list);
    expect((await handler(request())).status).toBe(401);
    expect(resolve).not.toHaveBeenCalled();
    expect((await handler(request('nova_session=invalid'))).status).toBe(401);
    expect((await handler(request('nova_session=' + token))).status).toBe(401);
    expect(list).not.toHaveBeenCalled();
  });

  it('uses only the server session owner and makes the result non-cacheable', async () => {
    const resolve = vi.fn().mockResolvedValue('signed-in-owner');
    const list = vi.fn().mockResolvedValue([]);
    const response = await createAccountOrdersHandler(resolve, list)(request('nova_session=' + token));
    expect(resolve).toHaveBeenCalledWith(token);
    expect(list).toHaveBeenCalledWith('signed-in-owner');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    await expect(response.json()).resolves.toEqual({orders: []});
  });
});
