import {describe, expect, it, vi} from 'vitest';
import {createProductAdminHandlers} from '../app/api/admin/products/route';
import {ProductAdminConflict, productMutation} from '../lib/admin/products';
import {AdminAccessError} from '../lib/auth/admin';

const cookie = 'nova_session=' + 'a'.repeat(43);
function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request('https://shop.test/api/admin/products', {
    method: 'POST', headers: {cookie, 'content-type': 'application/json', ...headers}, body: JSON.stringify(body),
  });
}

describe('admin product HTTP boundary', () => {
  it('rejects missing sessions, cross-origin mutations, and injected stock or actor', async () => {
    const mutate = vi.fn();
    const {POST} = createProductAdminHandlers({mutate, list: vi.fn()});
    const input = {action: 'publish', id: 'item'};
    expect((await POST(post(input, {cookie: ''}))).status).toBe(401);
    expect((await POST(post(input, {origin: 'https://elsewhere.test'}))).status).toBe(403);
    for (const extra of [{stock: 10}, {actorId: 'fake'}]) {
      expect((await POST(post({...input, ...extra}))).status).toBe(400);
    }
    expect(mutate).not.toHaveBeenCalled();
  });

  it('reports role denial and lifecycle conflicts and keeps responses private', async () => {
    const mutate = vi.fn().mockRejectedValueOnce(new AdminAccessError(403)).mockRejectedValueOnce(new ProductAdminConflict());
    const {POST} = createProductAdminHandlers({mutate, list: vi.fn()});
    const input = {action: 'archive', id: 'item'};
    expect((await POST(post(input))).status).toBe(403);
    const conflict = await POST(post(input));
    expect(conflict.status).toBe(409);
    expect(conflict.headers.get('cache-control')).toBe('private, no-store');
  });

  it('uses integer price bounds and admits no direct stock field', () => {
    const product = {sku: 'NOVA-1', slug: 'nova-one', name: 'Nova One', description: 'Demo', priceGrosz: 4999,
      categoryId: 'audio', accent: '#abcdef', featured: false};
    expect(productMutation.safeParse({action: 'create', product}).success).toBe(true);
    for (const extra of [{priceGrosz: 1.5}, {priceGrosz: 2_000_001}, {stock: 1}, {status: 'ACTIVE'}]) {
      expect(productMutation.safeParse({action: 'create', product: {...product, ...extra}}).success).toBe(false);
    }
  });
});
