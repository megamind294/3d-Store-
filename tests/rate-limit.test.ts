import {describe, expect, it} from 'vitest';
import {createRateLimitIdentity, RateLimitExceededError} from '../lib/security/rate-limit';

const secret = 'rate-limit-secret-at-least-thirty-two-characters';

describe('rate-limit identity', () => {
  it('HMACs the first forwarded address without persisting the raw value', () => {
    const request = new Request('https://shop.test/api/checkout', {headers: {'x-forwarded-for': '203.0.113.5, 10.0.0.2'}});
    const identity = createRateLimitIdentity(request, secret);
    expect(identity).toMatch(/^[a-f0-9]{64}$/);
    expect(identity).not.toContain('203.0.113.5');
    expect(createRateLimitIdentity(request, secret)).toBe(identity);
    expect(createRateLimitIdentity(request, `${secret}-different`)).not.toBe(identity);
  });

  it('uses the real-IP header and a stable unknown fallback', () => {
    expect(createRateLimitIdentity(new Request('https://shop.test', {headers: {'x-real-ip': '198.51.100.9'}}), secret))
      .not.toBe(createRateLimitIdentity(new Request('https://shop.test'), secret));
    expect(createRateLimitIdentity(new Request('https://shop.test'), secret))
      .toBe(createRateLimitIdentity(new Request('https://shop.test'), secret));
  });

  it('rejects an unsafe HMAC secret', () => {
    expect(() => createRateLimitIdentity(new Request('https://shop.test'), 'short')).toThrow('at least 32 characters');
  });

  it('exposes a bounded retry delay without internal details', () => {
    const error = new RateLimitExceededError(17);
    expect(error.retryAfterSeconds).toBe(17);
    expect(error.message).toBe('Rate limit exceeded.');
  });
});
