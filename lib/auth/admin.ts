import {randomUUID} from 'node:crypto';
import type {PrismaClient} from '../../generated/prisma/client';
import {hashPassword} from './password';
import {parseCredentials} from './query';
import {resolveSession} from './service';

export class AdminEmailInUseError extends Error {}

export async function provisionAdmin(prisma: PrismaClient, input: unknown) {
  const {email, password} = parseCredentials(input);
  const passwordHash = await hashPassword(password);

  try {
    return await prisma.user.create({
      data: {id: randomUUID(), email, passwordHash, role: 'ADMIN'},
      select: {id: true},
    });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      throw new AdminEmailInUseError();
    }
    throw error;
  }
}

export class AdminAccessError extends Error {
  constructor(readonly status: 401 | 403) {
    super(status === 401 ? 'Sign in to continue.' : 'Administrator access required.');
  }
}

export async function requireAdmin(prisma: Pick<PrismaClient, 'session'>, token: string | null) {
  const session = token ? await resolveSession(prisma, token) : null;
  if (!session) throw new AdminAccessError(401);
  if (session.user.role !== 'ADMIN') throw new AdminAccessError(403);
  return session.user;
}
