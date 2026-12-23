import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import type {PrismaClient} from '../generated/prisma/client';
import {createPrismaClient} from '../lib/db/prisma';
import {login, register, resolveSession, revokeSession} from '../lib/auth/service';
import {hashSessionToken} from '../lib/auth/session';
import {AccountExistsError, InvalidCredentialsError} from '../lib/auth/types';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const email = 'auth.integration@example.com';

describe.skipIf(!testDatabaseUrl)('authentication persistence', () => {
  let firstClient: PrismaClient;
  let secondClient: PrismaClient;

  beforeAll(() => {
    firstClient = createPrismaClient(testDatabaseUrl!);
    secondClient = createPrismaClient(testDatabaseUrl!);
  });
  beforeEach(async () => {
    await firstClient.user.deleteMany({where: {email}});
  });
  afterAll(async () => {
    await firstClient.user.deleteMany({where: {email}});
    await Promise.all([firstClient.$disconnect(), secondClient.$disconnect()]);
  });

  it('stores customer credentials and session tokens only as hashes', async () => {
    const issued = await register(firstClient, {email, password: 'correct horse battery'});
    const storedUser = await firstClient.user.findUniqueOrThrow({where: {email}});
    const storedSession = await firstClient.session.findUniqueOrThrow({where: {tokenHash: hashSessionToken(issued.token)}});
    expect(storedUser.role).toBe('CUSTOMER');
    expect(storedUser.passwordHash).not.toContain('correct horse battery');
    expect(storedSession.tokenHash).not.toContain(issued.token);
    await expect(resolveSession(secondClient, issued.token)).resolves.toEqual({
      user: {id: storedUser.id, email, role: 'CUSTOMER'}, expiresAt: issued.expiresAt,
    });
  });

  it('enforces normalized uniqueness and generic invalid credential failures', async () => {
    await register(firstClient, {email, password: 'correct horse battery'});
    await expect(register(secondClient, {email, password: 'another valid password'})).rejects.toBeInstanceOf(AccountExistsError);
    await expect(login(secondClient, {email, password: 'incorrect password value'})).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(login(secondClient, {email: 'missing-auth@example.com', password: 'incorrect password value'})).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('authenticates across clients and immediately observes revocation and expiry', async () => {
    await register(firstClient, {email, password: 'correct horse battery'});
    const loggedIn = await login(secondClient, {email, password: 'correct horse battery'});
    await expect(resolveSession(firstClient, loggedIn.token)).resolves.toMatchObject({user: {email}});
    await revokeSession(firstClient, loggedIn.token);
    await expect(resolveSession(secondClient, loggedIn.token)).resolves.toBeNull();

    const another = await login(firstClient, {email, password: 'correct horse battery'}, new Date('2026-12-23T12:00:00.000Z'));
    await expect(resolveSession(secondClient, another.token, new Date('2026-12-30T12:00:00.001Z'))).resolves.toBeNull();
  });
});
