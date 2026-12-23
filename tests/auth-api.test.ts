import {describe, expect, it, vi} from 'vitest';
import {createRegisterHandler} from '../app/api/auth/register/route';
import {createLoginHandler} from '../app/api/auth/login/route';
import {createLogoutHandler} from '../app/api/auth/logout/route';
import {createSessionHandler} from '../app/api/auth/session/route';
import {AccountExistsError, InvalidCredentialsError} from '../lib/auth/types';
import {RateLimitExceededError} from '../lib/security/rate-limit';

const token = 'a'.repeat(43);
const session = {
  token,
  user: {id: 'user-1', email: 'customer@example.com', role: 'CUSTOMER' as const},
  expiresAt: '2026-12-30T12:00:00.000Z',
};

function jsonRequest(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`https://shop.test${path}`, {
    method: 'POST', body: JSON.stringify(body),
    headers: {'content-type': 'application/json', ...headers},
  });
}

describe('authentication API', () => {
  it('registers only normalized customer credentials and sets an opaque cookie', async () => {
    const register = vi.fn().mockResolvedValue(session);
    const response = await createRegisterHandler(register)(jsonRequest('/api/auth/register', {
      email: ' Customer@Example.com ', password: 'correct horse battery',
    }));
    expect(response.status).toBe(201);
    expect(register).toHaveBeenCalledWith({email: 'customer@example.com', password: 'correct horse battery'});
    expect(response.headers.get('set-cookie')).toContain('nova_session=');
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({user: session.user, expiresAt: session.expiresAt});
  });

  it('rejects role injection, cross-site registration, duplicates, and shared-limit exhaustion', async () => {
    const register = vi.fn().mockResolvedValue(session);
    expect((await createRegisterHandler(register)(jsonRequest('/api/auth/register', {
      email: 'customer@example.com', password: 'correct horse battery', role: 'ADMIN',
    }))).status).toBe(400);
    expect((await createRegisterHandler(register)(jsonRequest('/api/auth/register', {
      email: 'customer@example.com', password: 'correct horse battery',
    }, {origin: 'https://evil.test'}))).status).toBe(403);
    const duplicate = await createRegisterHandler(async () => { throw new AccountExistsError(); })(jsonRequest(
      '/api/auth/register', {email: 'customer@example.com', password: 'correct horse battery'},
    ));
    expect(duplicate.status).toBe(409);
    const limited = await createRegisterHandler(register, async () => { throw new RateLimitExceededError(21); })(jsonRequest(
      '/api/auth/register', {email: 'customer@example.com', password: 'correct horse battery'},
    ));
    expect(limited.status).toBe(429);
    expect(limited.headers.get('retry-after')).toBe('21');
  });

  it('returns the same login failure for a bad email or password and sets a session on success', async () => {
    const invalid = createLoginHandler(async () => { throw new InvalidCredentialsError(); });
    const response = await invalid(jsonRequest('/api/auth/login', {
      email: 'missing@example.com', password: 'incorrect password value',
    }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({error: 'Invalid email or password.'});

    const success = await createLoginHandler(async () => session)(jsonRequest('/api/auth/login', {
      email: 'customer@example.com', password: 'correct horse battery',
    }));
    expect(success.status).toBe(200);
    expect(success.headers.get('set-cookie')).toContain('nova_session=');
  });

  it('resolves, expires, and revokes session cookies without exposing tokens', async () => {
    const cookie = `nova_session=${token}`;
    const current = await createSessionHandler(async (value) => {
      expect(value).toBe(token);
      return {user: session.user, expiresAt: session.expiresAt};
    })(new Request('https://shop.test/api/auth/session', {headers: {cookie}}));
    expect(await current.json()).toEqual({user: session.user, expiresAt: session.expiresAt});
    expect(JSON.stringify(await createSessionHandler(async () => null)(new Request(
      'https://shop.test/api/auth/session', {headers: {cookie}},
    )).then((response) => response.json()))).not.toContain(token);

    const revoke = vi.fn().mockResolvedValue(undefined);
    const logout = await createLogoutHandler(revoke)(new Request('https://shop.test/api/auth/logout', {
      method: 'POST', headers: {cookie},
    }));
    expect(logout.status).toBe(204);
    expect(revoke).toHaveBeenCalledWith(token);
    expect(logout.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});
