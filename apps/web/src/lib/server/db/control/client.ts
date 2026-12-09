import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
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
const defaultControlUrl =
  Boolean(import.meta.env.VITEST) &&
  (!DATABASE_URL || resolvedControlUrl.startsWith('file:') || resolvedControlUrl === ':memory:')
    ? 'https://vitest.invalid'
    : resolvedControlUrl;

const controlClient = createClient({
  url: defaultControlUrl,
  authToken: DATABASE_AUTH_TOKEN || undefined,
});

export const controlDb: ControlDb = createControlDb(controlClient);
