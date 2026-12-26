import {describe, expect, it, vi} from 'vitest';
import {createAdminAccessHandler} from '../app/api/admin/access/route';
import {AdminAccessError} from '../lib/auth/admin';

const token = 'a'.repeat(43);
const request = (headers?: HeadersInit) => new Request('https://shop.test/api/admin/access', {headers});

describe('administrator access probe', () => {
  it('ignores claimed roles and rejects missing cookies', async () => {
    const verify = vi.fn();
    const response = await createAdminAccessHandler(verify)(request({'x-role': 'ADMIN'}));
    expect(response.status).toBe(401);
    expect(verify).not.toHaveBeenCalled();
  });

  it('returns a private, non-cacheable response without exposing identity', async () => {
    const verify = vi.fn().mockResolvedValue({email: 'private@example.com'});
    const response = await createAdminAccessHandler(verify)(request({cookie: 'nova_session=' + token}));
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.text()).toBe('');
    expect(verify).toHaveBeenCalledWith(token);
  });

  it('distinguishes forbidden access from a database outage without leaking details', async () => {
    const verify = vi.fn().mockRejectedValueOnce(new AdminAccessError(403)).mockRejectedValueOnce(new Error('internal details'));
    const handler = createAdminAccessHandler(verify);
    const req = request({cookie: 'nova_session=' + token});
    expect((await handler(req)).status).toBe(403);
    const outage = await handler(req);
    expect(outage.status).toBe(503);
    expect(await outage.text()).not.toContain('internal details');
  });
});
