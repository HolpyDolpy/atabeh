import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const globalForPrisma = globalThis;
const adapter = globalForPrisma.prismaAdapter || new PrismaPg({
  connectionString: process.env.DATABASE_URL,
  max: 3,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000
}, {
  onPoolError: error => console.error('Database pool error:', error?.message || error),
  onConnectionError: error => console.error('Database connection error:', error?.message || error)
});
export const prisma = globalForPrisma.prisma || new PrismaClient({adapter});
if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
if (process.env.NODE_ENV !== 'production') globalForPrisma.prismaAdapter = adapter;
