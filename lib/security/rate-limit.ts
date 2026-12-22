import {createHmac} from 'node:crypto';
import type {PrismaClient} from '../../generated/prisma/client';

export class RateLimitExceededError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('Rate limit exceeded.');
    this.name = 'RateLimitExceededError';
  }
}

export function createRateLimitIdentity(request: Request, secret: string): string {
  if (secret.length < 32) throw new Error('RATE_LIMIT_SECRET must be at least 32 characters.');
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const identifier = forwarded || request.headers.get('x-real-ip')?.trim() || 'unknown-client';
  return createHmac('sha256', secret).update(identifier).digest('hex');
}

type RateLimitOptions = {
  scope: string;
  identityHash: string;
  limit: number;
  windowMs: number;
  now?: Date;
};

export async function consumeRateLimit(prisma: PrismaClient, options: RateLimitOptions): Promise<void> {
  const now = options.now ?? new Date();
  const windowStart = new Date(Math.floor(now.getTime() / options.windowMs) * options.windowMs);
  const expiresAt = new Date(windowStart.getTime() + options.windowMs * 2);
  const retryAfterSeconds = Math.max(1, Math.ceil((windowStart.getTime() + options.windowMs - now.getTime()) / 1000));

  const bucket = await prisma.$transaction(async (transaction) => {
    await transaction.rateLimitBucket.deleteMany({
      where: {scope: options.scope, identityHash: options.identityHash, expiresAt: {lt: now}},
    });
    return transaction.rateLimitBucket.upsert({
      where: {scope_identityHash_windowStart: {
        scope: options.scope, identityHash: options.identityHash, windowStart,
      }},
      create: {scope: options.scope, identityHash: options.identityHash, windowStart, count: 1, expiresAt},
      update: {count: {increment: 1}, expiresAt},
      select: {count: true},
    });
  });

  if (bucket.count > options.limit) throw new RateLimitExceededError(retryAfterSeconds);
}
