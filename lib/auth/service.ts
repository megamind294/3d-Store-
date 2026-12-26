import {randomUUID} from 'node:crypto';
import type {PrismaClient} from '../../generated/prisma/client';
import {DUMMY_PASSWORD_HASH, hashPassword, verifyPassword} from './password';
import {hashSessionToken, issueSessionToken, SESSION_LIFETIME_MS} from './session';
import {AccountExistsError, InvalidCredentialsError, type AuthSession, type Credentials, type IssuedSession, type PublicUser} from './types';

function publicUser(user: {id: string; email: string; role: 'CUSTOMER' | 'ADMIN'}): PublicUser {
  return {id: user.id, email: user.email, role: user.role};
}

function isUniqueConstraint(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

function newSession(user: PublicUser, now: Date) {
  const token = issueSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_LIFETIME_MS);
  return {
    data: {id: randomUUID(), userId: user.id, tokenHash: hashSessionToken(token), expiresAt},
    issued: {token, user, expiresAt: expiresAt.toISOString()} satisfies IssuedSession,
  };
}

async function persistSession(prisma: PrismaClient, user: PublicUser, now: Date): Promise<IssuedSession> {
  const session = newSession(user, now);
  await prisma.session.create({data: {
    ...session.data,
  }});
  return session.issued;
}

export async function register(prisma: PrismaClient, credentials: Credentials, now = new Date()): Promise<IssuedSession> {
  const passwordHash = await hashPassword(credentials.password);
  try {
    return await prisma.$transaction(async (transaction) => {
      const user = await transaction.user.create({data: {
        id: randomUUID(), email: credentials.email, passwordHash, role: 'CUSTOMER',
      }});
      const safeUser = publicUser(user);
      const session = newSession(safeUser, now);
      await transaction.session.create({data: session.data});
      return session.issued;
    });
  } catch (error) {
    if (isUniqueConstraint(error)) throw new AccountExistsError();
    throw error;
  }
}

export async function login(prisma: PrismaClient, credentials: Credentials, now = new Date()): Promise<IssuedSession> {
  const user = await prisma.user.findUnique({where: {email: credentials.email}});
  const valid = await verifyPassword(credentials.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
  if (!user || !valid) throw new InvalidCredentialsError();
  return persistSession(prisma, publicUser(user), now);
}

export async function resolveSession(prisma: Pick<PrismaClient, 'session'>, token: string, now = new Date()): Promise<AuthSession | null> {
  const session = await prisma.session.findUnique({
    where: {tokenHash: hashSessionToken(token)},
    select: {expiresAt: true, revokedAt: true, user: {select: {id: true, email: true, role: true}}},
  });
  if (!session || session.revokedAt || session.expiresAt <= now) return null;
  return {user: publicUser(session.user), expiresAt: session.expiresAt.toISOString()};
}

export async function revokeSession(prisma: PrismaClient, token: string, now = new Date()): Promise<void> {
  await prisma.session.updateMany({
    where: {tokenHash: hashSessionToken(token), revokedAt: null}, data: {revokedAt: now},
  });
}
