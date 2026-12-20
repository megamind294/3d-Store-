import {describe, expect, it} from 'vitest';
import {createReceiptToken, hashReceiptToken} from '../lib/checkout/token';

const secret = 'checkout-test-secret-at-least-thirty-two-characters';

describe('guest receipt tokens', () => {
  it('is deterministic for idempotent replay and distinct across keys', () => {
    const first = createReceiptToken(secret, 'first-key');
    expect(createReceiptToken(secret, 'first-key')).toBe(first);
    expect(createReceiptToken(secret, 'second-key')).not.toBe(first);
    expect(hashReceiptToken(first)).not.toBe(first);
  });

  it.each(['', 'too-short'])('rejects an unsafe secret', (value) => {
    expect(() => createReceiptToken(value, 'key')).toThrow('at least 32 characters');
  });
});
