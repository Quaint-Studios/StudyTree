import { createClient, type Client, type TransactionMode } from '@libsql/client';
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

function createLazyLocalNodeClient(url: string): Client {
  let clientPromise: Promise<Client> | null = null;
  let closed = false;

  const getClient = (): Promise<Client> => {
    if (!clientPromise) {
      const libsqlNodeSpec = '@libsql/client/node';
      clientPromise = (
        import(/* @vite-ignore */ libsqlNodeSpec) as Promise<{
          readonly createClient: CreateClientFn;
        }>
      ).then((mod) => mod.createClient({ url }));
    }
    return clientPromise;
  };

  return {
    get closed() {
      return closed;
    },
    protocol: 'file',
    execute: (stmt) => getClient().then((c) => c.execute(stmt)),
    batch: (stmts, mode?: TransactionMode) => getClient().then((c) => c.batch(stmts, mode)),
    migrate: (stmts) => getClient().then((c) => c.migrate(stmts)),
    transaction: (mode?: TransactionMode) => getClient().then((c) => c.transaction(mode)),
    executeMultiple: (sql) => getClient().then((c) => c.executeMultiple(sql)),
    sync: () => getClient().then((c) => c.sync()),
    reconnect: () => {
      void getClient().then((c) => c.reconnect());
    },
    close: () => {
      closed = true;
      if (clientPromise) {
        void clientPromise.then((c) => c.close());
      }
    },
  };
}

const isLocalFileUrl = defaultControlUrl.startsWith('file:') || defaultControlUrl === ':memory:';

const controlClient: Client = isLocalFileUrl
  ? createLazyLocalNodeClient(defaultControlUrl)
  : createClient({
      url: defaultControlUrl,
      authToken: DATABASE_AUTH_TOKEN || undefined,
      fetch: (input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init),
    });

export const controlDb: ControlDb = createControlDb(controlClient);
