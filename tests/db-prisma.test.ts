import {afterEach, describe, expect, it, vi} from 'vitest';
import {getPrisma} from '../lib/db/prisma';

afterEach(() => vi.unstubAllEnvs());

describe('Prisma client lifecycle', () => {
  it('reuses one client and pool for repeated production requests', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://postgres:postgres@127.0.0.1:5432/singleton_test');
    vi.stubEnv('NODE_ENV', 'production');

    const first = getPrisma();
    const second = getPrisma();

    expect(second).toBe(first);
    await first.$disconnect();
  });
});
