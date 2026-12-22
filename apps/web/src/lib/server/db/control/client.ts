import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import { building } from '$app/env';
import { DATABASE_AUTH_TOKEN, DATABASE_URL } from '$app/env/private';
import * as schema from './schema.ts';

export type ControlDb = LibSQLDatabase<typeof schema>;

export function normalizeLibsqlUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed || 'file:local.db';
}

export function createControlDb(client: Client): ControlDb {
  return drizzle(client, { schema });
}

const resolvedControlUrl = normalizeLibsqlUrl(DATABASE_URL);
const isTestOrBuild = building || Boolean(import.meta.env.VITEST);
const defaultControlUrl =
  isTestOrBuild &&
  (!DATABASE_URL || resolvedControlUrl.startsWith('file:') || resolvedControlUrl === ':memory:')
    ? building
      ? 'https://build.invalid'
      : 'https://vitest.invalid'
    : resolvedControlUrl;

type CreateClientFn = typeof createClient;

async function resolveControlCreateClient(url: string): Promise<CreateClientFn> {
  if (url.startsWith('file:') || url === ':memory:') {
    const libsqlNodeSpec = '@libsql/client/node';
    const mod = (await import(/* @vite-ignore */ libsqlNodeSpec)) as {
      readonly createClient: CreateClientFn;
    };
    return mod.createClient;
  }
  return createClient;
}

const createControlClient = await resolveControlCreateClient(defaultControlUrl);

const controlClient = createControlClient({
  url: defaultControlUrl,
  authToken: DATABASE_AUTH_TOKEN || undefined,
  fetch: (input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init),
});

export const controlDb: ControlDb = createControlDb(controlClient);
