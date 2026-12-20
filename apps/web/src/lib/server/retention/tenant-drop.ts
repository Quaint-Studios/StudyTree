import { eq } from 'drizzle-orm';
import { isSafeTenantDbName } from '#lib/domain/ids/index.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import { userTenant } from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

const DEFAULT_TURSO_API_BASE_URL = 'https://api.turso.tech';
const DEFAULT_LOCAL_TENANTS_DIR = '.local-tenants';
const TURSO_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/i;
const REMOTE_URL_SCHEME_PATTERN = /^(?:libsql|turso|https?|wss?):\/\//i;
const TENANT_PURGE_SQL = [
  'DROP TABLE IF EXISTS child_profile;',
  'DROP TABLE IF EXISTS family_settings;',
  'DROP TABLE IF EXISTS lesson_progress;',
  'DROP TABLE IF EXISTS learner_profile;',
  'PRAGMA wal_checkpoint(TRUNCATE);',
  'PRAGMA journal_mode = DELETE;',
].join(' ');

export interface TursoTenantDropConfig {
  readonly org: string;
  readonly apiToken: string;
  readonly apiBaseUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface LocalTenantDropConfig {
  readonly baseDir?: string;
}

export interface TenantDropHandler {
  drop(dbName: string, dbUrl: string | null): Promise<void>;
}

function assertSafeTenantDbName(dbName: unknown): asserts dbName is string {
  if (!isSafeTenantDbName(dbName)) {
    throw new Error('Invalid tenant database name.');
  }
}

export function isRemoteTenantUrl(dbUrl: string | null | undefined): boolean {
  const normalized = (dbUrl ?? '').trim();
  return REMOTE_URL_SCHEME_PATTERN.test(normalized);
}

/**
 * Drops isolated Turso tenant databases via the Turso Platform API without importing SvelteKit env modules.
 * Error messages intentionally omit bearer tokens and upstream response bodies.
 */
export function createTursoTenantDropHandler(config: TursoTenantDropConfig): TenantDropHandler {
  const org = config.org.trim();
  const apiToken = config.apiToken.trim();
  const apiBaseUrl = (config.apiBaseUrl ?? DEFAULT_TURSO_API_BASE_URL).replace(/\/+$/, '');
  const fetchImpl: typeof fetch =
    config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  if (!org || !TURSO_SLUG_PATTERN.test(org)) {
    throw new Error('Invalid Turso organization slug.');
  }
  if (!apiToken) {
    throw new Error('Missing Turso Platform API token.');
  }

  const encodedOrg = encodeURIComponent(org);

  return {
    async drop(dbName: string): Promise<void> {
      assertSafeTenantDbName(dbName);
      const encodedDbName = encodeURIComponent(dbName);
      const url = `${apiBaseUrl}/v1/organizations/${encodedOrg}/databases/${encodedDbName}`;
      const response = await fetchImpl(url, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
      });

      if (response.status === 404 || response.ok) {
        return;
      }
      throw new Error(`Turso database drop failed with status ${response.status}.`);
    },
  };
}

/**
 * Drops local SQLite tenant database files in Node CLI environments.
 */
export function createLocalTenantDropHandler(
  config: LocalTenantDropConfig = {},
): TenantDropHandler {
  const baseDir = config.baseDir ?? DEFAULT_LOCAL_TENANTS_DIR;

  return {
    async drop(dbName: string, dbUrl: string | null): Promise<void> {
      assertSafeTenantDbName(dbName);
      if (isRemoteTenantUrl(dbUrl)) {
        throw new Error(
          'Refusing to drop remote tenant database with local driver. Set TENANT_DB_DRIVER=turso.',
        );
      }
      const fsSpec = 'node:fs/promises';
      const pathSpec = 'node:path';
      const urlSpec = 'node:url';
      const libsqlNodeSpec = '@libsql/client/node';

      const [fsMod, pathMod, urlMod, libsqlMod] = await Promise.all([
        import(/* @vite-ignore */ fsSpec) as Promise<typeof import('node:fs/promises')>,
        import(/* @vite-ignore */ pathSpec) as Promise<typeof import('node:path')>,
        import(/* @vite-ignore */ urlSpec) as Promise<typeof import('node:url')>,
        import(/* @vite-ignore */ libsqlNodeSpec) as Promise<typeof import('@libsql/client/node')>,
      ]);

      const rootDir = pathMod.resolve(baseDir);
      const filePath = pathMod.resolve(rootDir, `${dbName}.db`);
      const rootPrefix = rootDir.endsWith(pathMod.sep) ? rootDir : `${rootDir}${pathMod.sep}`;
      if (!filePath.startsWith(rootPrefix)) {
        throw new Error('Unsafe tenant database path.');
      }

      const fileUrl = urlMod.pathToFileURL(filePath).href;
      const files = [filePath, `${filePath}-wal`, `${filePath}-shm`, `${filePath}-journal`];

      const unlinkSafely = async (target: string): Promise<boolean> => {
        try {
          await fsMod.rm(target, { force: true, maxRetries: 5, retryDelay: 25 });
          return true;
        } catch (err) {
          const code =
            typeof err === 'object' && err !== null && 'code' in err
              ? String((err as { code?: unknown }).code)
              : '';
          const isWindowsLock =
            typeof process !== 'undefined' &&
            process.platform === 'win32' &&
            (code === 'EBUSY' || code === 'EPERM');
          if (!isWindowsLock) {
            throw err;
          }
          return false;
        }
      };

      const [mainUnlinked] = await Promise.all(files.map((target) => unlinkSafely(target)));
      if (!mainUnlinked) {
        const tempClient = libsqlMod.createClient({ url: fileUrl });
        try {
          await tempClient.executeMultiple(TENANT_PURGE_SQL).catch(() => undefined);
        } finally {
          tempClient.close();
        }
        await unlinkSafely(filePath);
      }
    },
  };
}

/**
 * Wraps a drop handler with Control Plane `user_tenant` lifecycle transitions (`deleting` -> `deleted`).
 */
export function createTenantDropRouter(
  controlDb: ControlDb,
  handler: TenantDropHandler,
): Pick<TenantDbRouter, 'dropTenantForUser'> {
  return {
    async dropTenantForUser(userId: string): Promise<boolean> {
      const [existing] = await controlDb
        .select()
        .from(userTenant)
        .where(eq(userTenant.userId, userId))
        .limit(1);

      if (!existing) {
        return false;
      }

      assertSafeTenantDbName(existing.dbName);

      const wasActive = existing.status === 'active';
      if (wasActive) {
        await controlDb
          .update(userTenant)
          .set({ status: 'deleting' })
          .where(eq(userTenant.userId, userId));
      }

      try {
        await handler.drop(existing.dbName, existing.dbUrl);
      } catch (err) {
        if (wasActive) {
          await controlDb
            .update(userTenant)
            .set({ status: 'active' })
            .where(eq(userTenant.userId, userId))
            .catch((rollbackErr) => {
              console.error(
                '[TenantDrop] Failed rolling back user_tenant status to active after drop error:',
                sanitizeErrorForLog(rollbackErr),
              );
            });
        }
        throw err;
      }

      await controlDb
        .update(userTenant)
        .set({ status: 'deleted', deletedAt: new Date() })
        .where(eq(userTenant.userId, userId));

      return true;
    },
  };
}
