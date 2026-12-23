import {createHash, randomBytes} from 'node:crypto';

export const SESSION_COOKIE_NAME = 'nova_session';
export const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export function issueSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function readSessionToken(request: Request): string | null {
  const cookie = request.headers.get('cookie');
  if (!cookie) return null;
  const value = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`));
  const token = value?.slice(SESSION_COOKIE_NAME.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

export function sessionCookie(token: string, expiresAt: Date, secure = process.env.NODE_ENV === 'production'): string {
  const secureAttribute = secure ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secureAttribute}`;
}

export function expiredSessionCookie(secure = process.env.NODE_ENV === 'production'): string {
  const secureAttribute = secure ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureAttribute}`;
}
