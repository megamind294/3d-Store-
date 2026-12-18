import 'dotenv/config';
import type {PrismaClient} from '../generated/prisma/client';
import {catalogCategories, catalogProducts} from '../lib/catalog/seed-data';
import {getPrisma} from '../lib/db/prisma';

export async function seedCatalog(prisma: PrismaClient) {
  for (const category of catalogCategories) {
    await prisma.category.upsert({where: {id: category.id}, update: category, create: category});
  }

  for (const product of catalogProducts) {
    await prisma.product.upsert({where: {id: product.id}, update: product, create: product});
  }
}

async function main() {
  const prisma = getPrisma();
  try {
    await seedCatalog(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.endsWith('seed.ts')) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
