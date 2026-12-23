import {describe, expect, it} from 'vitest';
import {parseCredentials} from '../lib/auth/query';
import {hashPassword, verifyPassword} from '../lib/auth/password';
import {expiredSessionCookie, hashSessionToken, issueSessionToken, readSessionToken, sessionCookie} from '../lib/auth/session';

describe('authentication domain', () => {
  it('normalizes credentials and rejects role injection or weak passwords', () => {
    expect(parseCredentials({email: ' Customer@Example.COM ', password: 'correct horse battery'})).toEqual({
      email: 'customer@example.com', password: 'correct horse battery',
    });
    expect(() => parseCredentials({email: 'customer@example.com', password: 'short'})).toThrow();
    expect(() => parseCredentials({email: 'customer@example.com', password: 'correct horse battery', role: 'ADMIN'})).toThrow();
  });

  it('uses salted password hashes and constant-format verification', async () => {
    const first = await hashPassword('correct horse battery');
    const second = await hashPassword('correct horse battery');
    expect(first).not.toBe(second);
    expect(first).not.toContain('correct horse battery');
    await expect(verifyPassword('correct horse battery', first)).resolves.toBe(true);
    await expect(verifyPassword('wrong password value', first)).resolves.toBe(false);
    await expect(verifyPassword('correct horse battery', 'malformed')).resolves.toBe(false);
  });

  it('issues opaque tokens and secure production cookie attributes', () => {
    const token = issueSessionToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hashSessionToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).not.toContain(token);
    const expiresAt = new Date('2027-01-01T00:00:00.000Z');
    const cookie = sessionCookie(token, expiresAt, true);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('Path=/');
    expect(readSessionToken(new Request('https://shop.test', {headers: {cookie}}))).toBe(token);
    expect(expiredSessionCookie(true)).toContain('Max-Age=0');
  });
});
