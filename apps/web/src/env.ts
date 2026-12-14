import { defineEnvVars } from '@sveltejs/kit/env';
import { building } from '$app/env';

const isTestOrBuild = () => building || Boolean(import.meta.env.VITEST);

const requiredAtRuntime = (name: string) => (value: string | undefined) => {
  if (isTestOrBuild()) return value ?? '';
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

const optionalString = (value: string | undefined) => value ?? '';

const tenantDbDriver = (value: string | undefined): 'local' | 'turso' | '' => {
  if (!value) return '';
  if (value === 'local' || value === 'turso') return value;
  if (isTestOrBuild()) return '';
  throw new Error(`TENANT_DB_DRIVER must be "local" or "turso", received "${value}"`);
};

const emailDriver = (value: string | undefined): 'mock' | 'plunk' | '' => {
  if (!value) return '';
  if (value === 'mock' || value === 'plunk') return value;
  if (isTestOrBuild()) return '';
  throw new Error(`EMAIL_DRIVER must be "mock" or "plunk", received "${value}"`);
};

export const variables = defineEnvVars({
  DATABASE_URL: {
    description: 'Turso/libSQL Control Plane URL (or local file:local.db in development)',
    schema: requiredAtRuntime('DATABASE_URL'),
  },
  DATABASE_AUTH_TOKEN: {
    description: 'Turso/libSQL auth token for Control Plane DB (optional for local file databases)',
    schema: optionalString,
  },
  ORIGIN: {
    description: 'Public app origin used by Better Auth',
    schema: optionalString,
  },
  BETTER_AUTH_SECRET: {
    description: 'High-entropy signing secret for Better Auth sessions',
    schema: requiredAtRuntime('BETTER_AUTH_SECRET'),
  },
  TENANT_DB_DRIVER: {
    description: 'Per-user Tenant DB driver ("local" or "turso"; defaults to "local" when unset)',
    schema: tenantDbDriver,
  },
  TURSO_ORG: {
    description: 'Turso organization slug for per-user Tenant DB provisioning',
    schema: optionalString,
  },
  TURSO_GROUP: {
    description: 'Turso database group name for per-user Tenant DBs',
    schema: optionalString,
  },
  TURSO_API_TOKEN: {
    description: 'Turso Platform API bearer token for provisioning and dropping Tenant DBs',
    schema: optionalString,
  },
  TURSO_TENANT_AUTH_TOKEN: {
    description: 'Turso group auth token used to connect to per-user Tenant DBs',
    schema: optionalString,
  },
  EMAIL_DRIVER: {
    description: 'Transactional email driver ("mock" or "plunk"; defaults to "mock" when unset)',
    schema: emailDriver,
  },
  PLUNK_BASE_URL: {
    description: 'Self-hosted Plunk HTTPS origin used for transactional email delivery',
    schema: optionalString,
  },
  PLUNK_API_KEY: {
    description: 'Self-hosted Plunk API bearer key for transactional email delivery',
    schema: optionalString,
  },
  EMAIL_FROM: {
    description:
      'Sender email address for transactional emails (defaults to no-reply@notify.studytree.org)',
    schema: optionalString,
  },
});
