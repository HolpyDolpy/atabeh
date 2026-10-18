import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

// Workers must never reuse a Postgres connection pool across requests.
// The ExecutionContext is different for each invocation, so this WeakMap
// maintains compatibility with existing prisma.model and prisma.$transaction
// calls while isolating each request's Prisma client.
const clientsByRequest = new WeakMap();
let localClient;

function newClient(connectionString) {
  const adapter = new PrismaPg({
    connectionString,
    max: 1,
    maxUses: 1,
    idleTimeoutMillis: 1000,
    connectionTimeoutMillis: 10000
  });
  return new PrismaClient({ adapter });
}

function currentClient() {
  let cloudflare;
  try {
    cloudflare = getCloudflareContext();
  } catch {
    // Next.js build and normal local Node.js development have no Worker context.
  }

  const connectionString = cloudflare?.env?.DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL_NOT_CONFIGURED');
  }

  const context = cloudflare?.ctx;
  if (context && typeof context === 'object') {
    let client = clientsByRequest.get(context);
    if (!client) {
      client = newClient(connectionString);
      clientsByRequest.set(context, client);
    }
    return client;
  }

  // Reuse only in a traditional Node.js process (local development/build).
  if (!localClient) localClient = newClient(connectionString);
  return localClient;
}

// Access happens when a route or Server Component executes, not at module
// import time. Every Prisma query within one Worker invocation shares a
// client; different invocations never share their database connection pool.
export const prisma = new Proxy({}, {
  get(_target, property) {
    const client = currentClient();
    const value = Reflect.get(client, property);
    return typeof value === 'function' ? value.bind(client) : value;
  }
});
