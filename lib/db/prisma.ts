import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../generated/prisma/client';

const globalForPrisma = globalThis as unknown as {prisma?: PrismaClient};

export function getPrisma(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required for catalog persistence.');

  globalForPrisma.prisma = createPrismaClient(connectionString);
  return globalForPrisma.prisma;
}

export function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({adapter: new PrismaPg({connectionString})});
}
