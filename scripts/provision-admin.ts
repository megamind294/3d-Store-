import {ZodError} from 'zod';
import {AdminEmailInUseError, provisionAdmin} from '../lib/auth/admin';
import {createPrismaClient} from '../lib/db/prisma';

async function main() {
  const {DATABASE_URL, NOVA_ADMIN_EMAIL, NOVA_ADMIN_PASSWORD} = process.env;
  if (!DATABASE_URL || !NOVA_ADMIN_EMAIL || !NOVA_ADMIN_PASSWORD) {
    console.error('Set DATABASE_URL, NOVA_ADMIN_EMAIL, and NOVA_ADMIN_PASSWORD in the operator environment.');
    process.exitCode = 1;
    return;
  }

  const prisma = createPrismaClient(DATABASE_URL);
  try {
    await provisionAdmin(prisma, {email: NOVA_ADMIN_EMAIL, password: NOVA_ADMIN_PASSWORD});
    console.info('Administrator account created. Sign in through the normal customer account page.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.exitCode = 1;
  if (error instanceof AdminEmailInUseError) console.error('Email already in use. No existing account was changed.');
  else if (error instanceof ZodError) console.error('Supply a valid email and a password of 12–128 characters.');
  else console.error('Administrator provisioning failed. Verify database access and migrations.');
});
