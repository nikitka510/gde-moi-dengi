import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

export const prisma = globalForPrisma.__lab06Prisma ?? new PrismaClient();

if ((process.env.NODE_ENV || 'development') !== 'production') {
  globalForPrisma.__lab06Prisma = prisma;
}
