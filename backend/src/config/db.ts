import { PrismaClient } from '@prisma/client';
import { env } from './env';

// Prevent hot-reload (ts-node-dev/nodemon) from spawning a new PrismaClient
// on every restart, which exhausts the Postgres connection pool.
declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma =
  global.__prisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}
