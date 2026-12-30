import {afterAll, beforeAll, beforeEach, describe, expect, it} from 'vitest';
import type {PrismaClient} from '../generated/prisma/client';
import {createPrismaClient} from '../lib/db/prisma';
import {AdminEmailInUseError, provisionAdmin, requireAdmin} from '../lib/auth/admin';
import {login, register, resolveSession, revokeSession} from '../lib/auth/service';
import {hashSessionToken, SESSION_LIFETIME_MS} from '../lib/auth/session';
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

  it('provisions admins without sessions and refuses to promote or overwrite existing accounts', async () => {
    const customer = await register(firstClient, {email, password: 'customer secret phrase'});
    await expect(provisionAdmin(secondClient, {email: email.toUpperCase(), password: 'another secret phrase'}))
      .rejects.toBeInstanceOf(AdminEmailInUseError);
    await expect(requireAdmin(secondClient, customer.token)).rejects.toMatchObject({status: 403});
    await expect(login(secondClient, {email, password: 'customer secret phrase'})).resolves.toMatchObject({user: {role: 'CUSTOMER'}});

    await firstClient.user.delete({where: {email}});
    const admin = await provisionAdmin(firstClient, {email, password: 'dedicated admin phrase'});
    await expect(secondClient.session.count({where: {userId: admin.id}})).resolves.toBe(0);
    const session = await login(secondClient, {email, password: 'dedicated admin phrase'});
    await expect(requireAdmin(firstClient, session.token)).resolves.toMatchObject({id: admin.id, role: 'ADMIN'});
    await firstClient.user.update({where: {id: admin.id}, data: {role: 'CUSTOMER'}});
    await expect(requireAdmin(secondClient, session.token)).rejects.toMatchObject({status: 403});
    await firstClient.user.update({where: {id: admin.id}, data: {role: 'ADMIN'}});
    await revokeSession(firstClient, session.token);
    await expect(requireAdmin(secondClient, session.token)).rejects.toMatchObject({status: 401});
  });

  it('authenticates across clients and immediately observes revocation and expiry', async () => {
    await register(firstClient, {email, password: 'correct horse battery'});
    const loggedIn = await login(secondClient, {email, password: 'correct horse battery'});
    await expect(resolveSession(firstClient, loggedIn.token)).resolves.toMatchObject({user: {email}});
    await revokeSession(firstClient, loggedIn.token);
    await expect(resolveSession(secondClient, loggedIn.token)).resolves.toBeNull();

    const issuedAt = new Date();
    const another = await login(firstClient, {email, password: 'correct horse battery'}, issuedAt);
    const afterExpiry = new Date(issuedAt.getTime() + SESSION_LIFETIME_MS + 1);
    await expect(resolveSession(secondClient, another.token, afterExpiry)).resolves.toBeNull();
  });
});
