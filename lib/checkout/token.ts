import {createHash, createHmac} from 'node:crypto';

export function createReceiptToken(secret: string, idempotencyKey: string): string {
  if (secret.length < 32) throw new Error('RECEIPT_TOKEN_SECRET must be at least 32 characters.');
  return createHmac('sha256', secret).update(`receipt:${idempotencyKey}`).digest('base64url');
}

export function hashReceiptToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
