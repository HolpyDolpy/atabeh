import { PrismaClient } from '../generated/client/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { getCloudflareContext } from '@opennextjs/cloudflare';

// Official Supabase database root CA, valid through 2031.
// Source: https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt
const SUPABASE_ROOT_CA = `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----`;

// Workers must never reuse a Postgres connection pool across requests.
// The ExecutionContext is different for each invocation, so this WeakMap
// maintains compatibility with existing prisma.model and prisma.$transaction
// calls while isolating each request's Prisma client.
const clientsByRequest = new WeakMap();
let localClient;

function postgresOptions(connectionString) {
  const options = {
    connectionString,
    max: 1,
    // The Prisma client is scoped to one Worker ExecutionContext. Reuse its
    // single Hyperdrive connection for queries in that request; idleTimeout
    // still closes it shortly after the request finishes.
    maxUses: 32,
    idleTimeoutMillis: 1000,
    connectionTimeoutMillis: 10000
  };

  let hostname;
  try {
    hostname = new URL(connectionString).hostname.toLowerCase();
  } catch {
    throw new Error('DATABASE_URL_INVALID');
  }

  // Supabase's Postgres certificate is signed by its own root CA. Supplying it
  // here keeps verify-full TLS working in Workers, where NODE_EXTRA_CA_CERTS
  // is not available.
  if (hostname.endsWith('.supabase.co') || hostname.endsWith('.pooler.supabase.com')) {
    options.ssl = {
      ca: SUPABASE_ROOT_CA,
      rejectUnauthorized: true
    };
  }

  return options;
}

function newClient(connectionString) {
  const adapter = new PrismaPg(postgresOptions(connectionString));
  return new PrismaClient({ adapter });
}

function currentClient() {
  let cloudflare;
  try {
    cloudflare = getCloudflareContext();
  } catch {
    // Next.js build and normal local Node.js development have no Worker context.
  }

  const env = cloudflare?.env;
  // Two independent opt-in flags ensure deploying this support code cannot
  // accidentally change the live store's database.
  const cutover = env?.ATABEH_DB_PROVIDER === 'supabase'
    && env?.ATABEH_SUPABASE_CUTOVER_APPROVED === '2026-11-02';
  // Fail closed if a Supabase cutover is requested without its verified binding.
  // The former provider URL remains stored for emergency recovery, but is never
  // silently selected while ATABEH_DB_PROVIDER is set to supabase.
  if (cutover && !env?.HYPERDRIVE?.connectionString) {
    throw new Error('SUPABASE_HYPERDRIVE_NOT_BOUND');
  }
  const connectionString = cutover
    ? env.HYPERDRIVE.connectionString
    : (env?.DATABASE_URL || process.env.DATABASE_URL);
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
