import { createClient, type Client } from '@libsql/client';
import { eq } from 'drizzle-orm';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import {
  TENANT_DB_DRIVER,
  TURSO_API_TOKEN,
  TURSO_GROUP,
  TURSO_ORG,
  TURSO_TENANT_AUTH_TOKEN,
} from '$app/env/private';
import {
  createEntityId,
  isEntityId,
  isSafeTenantDbName,
  toTenantDbName,
  type TenantId,
} from '#lib/domain/ids/index.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { userTenant } from '#lib/server/db/control/schema.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { ensureTenantSchema } from './ddl.ts';
import * as tenantSchema from './schema.ts';

export type TenantDb = LibSQLDatabase<typeof tenantSchema>;

export interface ProvisionedTenant {
  readonly dbName: string;
  readonly dbUrl: string;
  readonly region: string | null;
}

export interface TenantDbDriver {
  readonly shareInFlightPromises?: boolean;
  provision(dbName: string): Promise<ProvisionedTenant>;
  connect(dbName: string, dbUrl?: string | null): Promise<Client>;
  drop(dbName: string): Promise<void>;
  close?(dbName?: string): void;
}

export interface LocalTenantDriverOptions {
  readonly mode?: 'file' | 'memory';
  readonly baseDir?: string;
}

export interface TursoTenantDriverConfig {
  readonly org: string;
  readonly group: string;
  readonly apiToken: string;
  readonly tenantAuthToken: string;
  readonly apiBaseUrl?: string;
  readonly fetchImpl?: typeof fetch;
}

export interface ProvisionTenantResult {
  readonly tenantId: TenantId;
  readonly dbName: string;
  readonly dbUrl: string;
  readonly db: TenantDb;
  readonly client: Client;
}

export interface TenantDbRouter {
  provisionTenantForUser(userId: string): Promise<ProvisionTenantResult>;
  getExistingTenantDb(userId: string): Promise<TenantDb | null>;
  getOrProvisionTenantDb(userId: string): Promise<TenantDb>;
  /**
   * @deprecated Use getExistingTenantDb for reads and getOrProvisionTenantDb for tenant writes.
   */
  getTenantDb(userId: string): Promise<TenantDb>;
  dropTenantForUser(userId: string): Promise<boolean>;
}

export interface RequestTenantDbCache {
  getExistingTenantDb(userId: string): Promise<TenantDb | null>;
  getOrProvisionTenantDb(userId: string): Promise<TenantDb>;
  getTenantDb(userId: string): Promise<TenantDb>;
  evict(userId: string): void;
  clearNegativeEntries(): void;
  clear(): void;
}

export type RequestTenantDbCacheRouter =
  | Pick<TenantDbRouter, 'getExistingTenantDb' | 'getOrProvisionTenantDb'>
  | Pick<TenantDbRouter, 'getExistingTenantDb' | 'getTenantDb'>
  | Pick<TenantDbRouter, 'getTenantDb'>;

export interface RequestTenantDbLocals {
  readonly getExistingTenantDb?: (userId: string) => Promise<TenantDb | null>;
  readonly getOrProvisionTenantDb?: (userId: string) => Promise<TenantDb>;
  readonly getTenantDb?: (userId: string) => Promise<TenantDb>;
}

export const DEFAULT_MAX_INITIALIZED_DBS = 256;

const DEFAULT_TURSO_API_BASE_URL = 'https://api.turso.tech';
const DEFAULT_LOCAL_TENANTS_DIR = '.local-tenants';
const TURSO_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/i;
const TENANT_PURGE_SQL = [
  'DROP TABLE IF EXISTS child_profile;',
  'DROP TABLE IF EXISTS family_settings;',
  'DROP TABLE IF EXISTS lesson_progress;',
  'DROP TABLE IF EXISTS learner_profile;',
  'PRAGMA wal_checkpoint(TRUNCATE);',
  'PRAGMA journal_mode = DELETE;',
].join(' ');

function assertSafeTenantDbName(dbName: unknown): asserts dbName is string {
  if (!isSafeTenantDbName(dbName)) {
    throw new Error('Invalid tenant database name.');
  }
}

export function createTenantDb(client: Client): TenantDb {
  return drizzle(client, { schema: tenantSchema });
}

type CreateClientFn = typeof createClient;

interface NodeLibsqlModule {
  readonly createClient: CreateClientFn;
}

interface NodeFileHelpers {
  readonly mkdir: typeof import('node:fs/promises').mkdir;
  readonly rm: typeof import('node:fs/promises').rm;
  readonly resolve: typeof import('node:path').resolve;
  readonly sep: typeof import('node:path').sep;
  readonly pathToFileURL: typeof import('node:url').pathToFileURL;
}

interface LocalTenantPaths {
  readonly rootDir: string;
  readonly filePath: string;
  readonly fileUrl: string;
  readonly helpers: NodeFileHelpers;
}

async function loadNodeLibsqlCreateClient(): Promise<CreateClientFn> {
  const libsqlNodeSpec = '@libsql/client/node';
  const mod = (await import(/* @vite-ignore */ libsqlNodeSpec)) as NodeLibsqlModule;
  return mod.createClient;
}

async function loadNodeFileHelpers(): Promise<NodeFileHelpers> {
  const fsSpec = 'node:fs/promises';
  const pathSpec = 'node:path';
  const urlSpec = 'node:url';
  const [fsMod, pathMod, urlMod] = await Promise.all([
    import(/* @vite-ignore */ fsSpec) as Promise<typeof import('node:fs/promises')>,
    import(/* @vite-ignore */ pathSpec) as Promise<typeof import('node:path')>,
    import(/* @vite-ignore */ urlSpec) as Promise<typeof import('node:url')>,
  ]);
  return {
    mkdir: fsMod.mkdir,
    rm: fsMod.rm,
    resolve: pathMod.resolve,
    sep: pathMod.sep,
    pathToFileURL: urlMod.pathToFileURL,
  };
}

async function unlinkArtifact(helpers: NodeFileHelpers, target: string): Promise<boolean> {
  try {
    await helpers.rm(target, { force: true, maxRetries: 5, retryDelay: 25 });
    return true;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : '';
    const isWindowsLock =
      typeof process !== 'undefined' &&
      process.platform === 'win32' &&
      (code === 'EBUSY' || code === 'EPERM');
    if (!isWindowsLock) {
      throw error;
    }
    return false;
  }
}

/**
 * Local SQLite / in-memory libSQL driver for offline development and automated tests.
 */
export function createLocalTenantDriver(options: LocalTenantDriverOptions = {}): TenantDbDriver {
  const mode = options.mode ?? 'file';
  const baseDir = options.baseDir ?? DEFAULT_LOCAL_TENANTS_DIR;
  const clients = new Map<string, Client>();

  async function resolveSafeLocalPath(dbName: string): Promise<LocalTenantPaths> {
    assertSafeTenantDbName(dbName);
    const helpers = await loadNodeFileHelpers();
    const rootDir = helpers.resolve(baseDir);
    const filePath = helpers.resolve(rootDir, `${dbName}.db`);
    const rootPrefix = rootDir.endsWith(helpers.sep) ? rootDir : `${rootDir}${helpers.sep}`;
    if (!filePath.startsWith(rootPrefix)) {
      throw new Error('Unsafe tenant database path.');
    }
    return {
      rootDir,
      filePath,
      fileUrl: helpers.pathToFileURL(filePath).href,
      helpers,
    };
  }

  function closeClient(dbName?: string): void {
    if (dbName !== undefined) {
      const existing = clients.get(dbName);
      if (existing) {
        existing.close();
        clients.delete(dbName);
      }
      return;
    }
    for (const client of clients.values()) {
      client.close();
    }
    clients.clear();
  }

  return {
    shareInFlightPromises: true,
    async provision(dbName: string): Promise<ProvisionedTenant> {
      assertSafeTenantDbName(dbName);
      const createNodeClient = await loadNodeLibsqlCreateClient();
      if (mode === 'memory') {
        if (!clients.has(dbName)) {
          clients.set(dbName, createNodeClient({ url: ':memory:' }));
        }
        return {
          dbName,
          dbUrl: `memory://${dbName}`,
          region: 'local',
        };
      }

      const { rootDir, fileUrl, helpers } = await resolveSafeLocalPath(dbName);
      await helpers.mkdir(rootDir, { recursive: true });
      let client = clients.get(dbName);
      if (!client) {
        client = createNodeClient({ url: fileUrl });
        clients.set(dbName, client);
      }
      await client.execute('PRAGMA journal_mode = WAL');
      return {
        dbName,
        dbUrl: fileUrl,
        region: 'local',
      };
    },

    async connect(dbName: string): Promise<Client> {
      assertSafeTenantDbName(dbName);
      const cached = clients.get(dbName);
      if (cached) {
        return cached;
      }
      const createNodeClient = await loadNodeLibsqlCreateClient();
      if (mode === 'memory') {
        const client = createNodeClient({ url: ':memory:' });
        clients.set(dbName, client);
        return client;
      }
      const { rootDir, fileUrl, helpers } = await resolveSafeLocalPath(dbName);
      await helpers.mkdir(rootDir, { recursive: true });
      const client = createNodeClient({ url: fileUrl });
      clients.set(dbName, client);
      return client;
    },

    async drop(dbName: string): Promise<void> {
      assertSafeTenantDbName(dbName);
      if (mode === 'memory') {
        closeClient(dbName);
        return;
      }
      const existing = clients.get(dbName);
      let purged = false;
      if (existing) {
        await existing.executeMultiple(TENANT_PURGE_SQL).catch(() => undefined);
        purged = true;
      }
      closeClient(dbName);
      const { filePath, fileUrl, helpers } = await resolveSafeLocalPath(dbName);
      const files = [filePath, `${filePath}-wal`, `${filePath}-shm`, `${filePath}-journal`];
      const tasks = files.map((target) => unlinkArtifact(helpers, target));
      const [mainUnlinked] = await Promise.all(tasks);
      if (!mainUnlinked && !purged) {
        const createNodeClient = await loadNodeLibsqlCreateClient();
        const tempClient = createNodeClient({ url: fileUrl });
        try {
          await tempClient.executeMultiple(TENANT_PURGE_SQL).catch(() => undefined);
        } finally {
          tempClient.close();
        }
        await unlinkArtifact(helpers, filePath);
      }
    },

    close(dbName?: string): void {
      closeClient(dbName);
    },
  };
}

/**
 * Production Turso Platform API driver for isolated per-user libSQL databases.
 * Error messages intentionally omit bearer tokens and untrusted upstream response bodies.
 */
export function createTursoTenantDriver(config: TursoTenantDriverConfig): TenantDbDriver {
  const org = config.org.trim();
  const group = config.group.trim();
  const apiToken = config.apiToken.trim();
  const tenantAuthToken = config.tenantAuthToken.trim();
  const apiBaseUrl = (config.apiBaseUrl ?? DEFAULT_TURSO_API_BASE_URL).replace(/\/+$/, '');
  const fetchImpl: typeof fetch =
    config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));

  if (!org || !TURSO_SLUG_PATTERN.test(org)) {
    throw new Error('Invalid Turso organization slug.');
  }
  if (!group || !TURSO_SLUG_PATTERN.test(group)) {
    throw new Error('Invalid Turso group name.');
  }
  if (!apiToken) {
    throw new Error('Missing Turso Platform API token.');
  }
  if (!tenantAuthToken) {
    throw new Error('Missing Turso tenant auth token.');
  }

  const encodedOrg = encodeURIComponent(org);

  return {
    shareInFlightPromises: false,
    async provision(dbName: string): Promise<ProvisionedTenant> {
      assertSafeTenantDbName(dbName);
      const url = `${apiBaseUrl}/v1/organizations/${encodedOrg}/databases`;
      const response = await fetchImpl(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: dbName, group }),
      });

      if (!response.ok) {
        throw new Error(`Turso database provision failed with status ${response.status}.`);
      }

      let hostname = `${dbName}-${org}.turso.io`;
      try {
        const payload = (await response.json()) as {
          database?: { Hostname?: string; hostname?: string };
        };
        const resolved = payload?.database?.Hostname ?? payload?.database?.hostname;
        if (typeof resolved === 'string' && resolved.trim().length > 0) {
          hostname = resolved.trim();
        }
      } catch {
        // Use deterministic Turso hostname when response omits JSON payload.
      }

      return {
        dbName,
        dbUrl: `libsql://${hostname}`,
        region: group,
      };
    },

    async connect(dbName: string, dbUrl?: string | null): Promise<Client> {
      assertSafeTenantDbName(dbName);
      const trimmedUrl = (dbUrl ?? '').trim();
      const targetUrl =
        trimmedUrl.startsWith('libsql://') || trimmedUrl.startsWith('https://')
          ? trimmedUrl
          : `libsql://${dbName}-${org}.turso.io`;
      return createClient({
        url: targetUrl,
        authToken: tenantAuthToken,
        fetch: (input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init),
      });
    },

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

export interface TenantDbRouterOptions {
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly maxInitializedDbs?: number;
  readonly shareInFlightPromises?: boolean;
}

export type CreateTenantDbRouterOptions = TenantDbRouterOptions;

interface ConnectedTenant {
  readonly client: Client;
  readonly db: TenantDb;
}

function normalizeMaxInitializedDbs(raw: number | undefined): number {
  if (raw === undefined) {
    return DEFAULT_MAX_INITIALIZED_DBS;
  }
  if (!Number.isFinite(raw)) {
    return DEFAULT_MAX_INITIALIZED_DBS;
  }
  return Math.max(0, Math.floor(raw));
}

export function createTenantDbRouter(options: TenantDbRouterOptions): TenantDbRouter {
  const { controlDb: db, driver } = options;
  const maxInitializedDbs = normalizeMaxInitializedDbs(options.maxInitializedDbs);
  const shareInFlight = options.shareInFlightPromises ?? driver.shareInFlightPromises !== false;
  const initializedDbs = new Set<string>();
  const droppingDbs = new Set<string>();
  const inFlightSchemaInit = new Map<string, Promise<void>>();
  const inFlightProvisions = new Map<string, Promise<ProvisionTenantResult>>();
  const inFlightExistingLookups = new Map<string, Promise<TenantDb | null>>();
  const inFlightTenantLookups = new Map<string, Promise<TenantDb>>();
  let dropEpoch = 0;

  function touchInitializedDb(dbName: string): boolean {
    if (!initializedDbs.has(dbName)) {
      return false;
    }
    initializedDbs.delete(dbName);
    initializedDbs.add(dbName);
    return true;
  }

  function markInitializedDb(dbName: string): void {
    if (maxInitializedDbs <= 0) {
      return;
    }
    if (initializedDbs.has(dbName)) {
      initializedDbs.delete(dbName);
    } else if (initializedDbs.size >= maxInitializedDbs) {
      const oldest = initializedDbs.values().next().value;
      if (oldest !== undefined) {
        initializedDbs.delete(oldest);
      }
    }
    initializedDbs.add(dbName);
  }

  async function assertTenantStillActive(
    userId: string,
    dbName: string,
    startEpoch: number,
  ): Promise<void> {
    if (dropEpoch === startEpoch && !droppingDbs.has(dbName)) {
      return;
    }
    if (droppingDbs.has(dbName)) {
      throw new Error('Tenant database is not active for this user.');
    }
    const [latest] = await db
      .select({ status: userTenant.status, dbName: userTenant.dbName })
      .from(userTenant)
      .where(eq(userTenant.userId, userId))
      .limit(1);
    if (
      !latest ||
      latest.status !== 'active' ||
      latest.dbName !== dbName ||
      droppingDbs.has(dbName)
    ) {
      throw new Error('Tenant database is not active for this user.');
    }
  }

  async function ensureSchemaOnce(
    userId: string,
    dbName: string,
    client: Client,
    startEpoch: number,
  ): Promise<void> {
    if (touchInitializedDb(dbName)) {
      await assertTenantStillActive(userId, dbName, startEpoch);
      return;
    }

    if (!shareInFlight) {
      await ensureTenantSchema(client);
      await assertTenantStillActive(userId, dbName, startEpoch);
      if (!droppingDbs.has(dbName)) {
        markInitializedDb(dbName);
      }
      return;
    }

    const existingInit = inFlightSchemaInit.get(dbName);
    if (existingInit) {
      await existingInit;
      await assertTenantStillActive(userId, dbName, startEpoch);
      return;
    }

    const initPromise = ensureTenantSchema(client);
    inFlightSchemaInit.set(dbName, initPromise);
    try {
      await initPromise;
      await assertTenantStillActive(userId, dbName, startEpoch);
      if (inFlightSchemaInit.get(dbName) === initPromise && !droppingDbs.has(dbName)) {
        markInitializedDb(dbName);
      }
    } finally {
      if (inFlightSchemaInit.get(dbName) === initPromise) {
        inFlightSchemaInit.delete(dbName);
      }
    }
  }

  async function openTenant(
    userId: string,
    dbName: string,
    dbUrl: string | null,
    startEpoch: number,
  ): Promise<ConnectedTenant> {
    await assertTenantStillActive(userId, dbName, startEpoch);
    const client = await driver.connect(dbName, dbUrl);
    await assertTenantStillActive(userId, dbName, startEpoch);
    await ensureSchemaOnce(userId, dbName, client, startEpoch);
    return {
      client,
      db: createTenantDb(client),
    };
  }

  async function runProvisionTenantForUser(userId: string): Promise<ProvisionTenantResult> {
    const startEpoch = dropEpoch;
    const [existing] = await db
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, userId))
      .limit(1);

    if (existing) {
      if (existing.status !== 'active') {
        throw new Error('Tenant database is not active for this user.');
      }
      assertSafeTenantDbName(existing.dbName);
      if (!isEntityId('tenant', existing.tenantId)) {
        throw new Error('Stored tenant identifier is invalid.');
      }
      const { client, db: tenantDb } = await openTenant(
        userId,
        existing.dbName,
        existing.dbUrl,
        startEpoch,
      );
      return {
        tenantId: existing.tenantId,
        dbName: existing.dbName,
        dbUrl: existing.dbUrl ?? '',
        db: tenantDb,
        client,
      };
    }

    const tenantId = createEntityId('tenant');
    const dbName = toTenantDbName(tenantId);
    const provisioned = await driver.provision(dbName);

    try {
      await db
        .insert(userTenant)
        .values({
          userId,
          tenantId,
          dbName: provisioned.dbName,
          dbUrl: provisioned.dbUrl,
          region: provisioned.region,
          status: 'active',
        })
        .onConflictDoNothing({ target: userTenant.userId });
    } catch (error) {
      await driver.drop(provisioned.dbName).catch((rollbackErr) => {
        console.error(
          '[TenantRouter] Compensating drop failed after user_tenant insert error:',
          sanitizeErrorForLog(rollbackErr),
        );
      });
      throw error;
    }

    const storedEpoch = dropEpoch;
    const [stored] = await db
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, userId))
      .limit(1);

    if (!stored || stored.status !== 'active') {
      await driver.drop(provisioned.dbName).catch((rollbackErr) => {
        console.error(
          '[TenantRouter] Compensating drop failed after tenant registration mismatch:',
          sanitizeErrorForLog(rollbackErr),
        );
      });
      throw new Error('Failed to register tenant database for user.');
    }

    if (stored.dbName !== provisioned.dbName) {
      await driver.drop(provisioned.dbName).catch((rollbackErr) => {
        console.error(
          '[TenantRouter] Compensating drop failed for superseded tenant database:',
          sanitizeErrorForLog(rollbackErr),
        );
      });
    }

    assertSafeTenantDbName(stored.dbName);
    if (!isEntityId('tenant', stored.tenantId)) {
      throw new Error('Stored tenant identifier is invalid.');
    }

    const { client, db: tenantDb } = await openTenant(
      userId,
      stored.dbName,
      stored.dbUrl,
      storedEpoch,
    );
    return {
      tenantId: stored.tenantId,
      dbName: stored.dbName,
      dbUrl: stored.dbUrl ?? '',
      db: tenantDb,
      client,
    };
  }

  async function provisionTenantForUser(userId: string): Promise<ProvisionTenantResult> {
    if (!shareInFlight) {
      return runProvisionTenantForUser(userId);
    }

    const existingInFlight = inFlightProvisions.get(userId);
    if (existingInFlight) {
      return existingInFlight;
    }

    const promise = runProvisionTenantForUser(userId);
    inFlightProvisions.set(userId, promise);
    try {
      return await promise;
    } finally {
      if (inFlightProvisions.get(userId) === promise) {
        inFlightProvisions.delete(userId);
      }
    }
  }

  async function runGetExistingTenantDb(userId: string): Promise<TenantDb | null> {
    const startEpoch = dropEpoch;
    const [existing] = await db
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, userId))
      .limit(1);

    if (!existing) {
      return null;
    }

    if (existing.status !== 'active') {
      throw new Error('Tenant database is not active for this user.');
    }

    assertSafeTenantDbName(existing.dbName);
    const { db: tenantDb } = await openTenant(userId, existing.dbName, existing.dbUrl, startEpoch);
    return tenantDb;
  }

  async function getExistingTenantDb(userId: string): Promise<TenantDb | null> {
    if (!shareInFlight) {
      return runGetExistingTenantDb(userId);
    }

    const existingProvision = inFlightProvisions.get(userId);
    if (existingProvision) {
      const provisioned = await existingProvision;
      return provisioned.db;
    }

    const existingLookup = inFlightExistingLookups.get(userId);
    if (existingLookup) {
      return existingLookup;
    }

    const promise = runGetExistingTenantDb(userId);
    inFlightExistingLookups.set(userId, promise);
    try {
      return await promise;
    } finally {
      if (inFlightExistingLookups.get(userId) === promise) {
        inFlightExistingLookups.delete(userId);
      }
    }
  }

  async function runGetOrProvisionTenantDb(userId: string): Promise<TenantDb> {
    const startEpoch = dropEpoch;
    const [existing] = await db
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, userId))
      .limit(1);

    if (!existing) {
      const provisioned = await provisionTenantForUser(userId);
      return provisioned.db;
    }

    if (existing.status !== 'active') {
      throw new Error('Tenant database is not active for this user.');
    }

    assertSafeTenantDbName(existing.dbName);
    const { db: tenantDb } = await openTenant(userId, existing.dbName, existing.dbUrl, startEpoch);
    return tenantDb;
  }

  async function getOrProvisionTenantDb(userId: string): Promise<TenantDb> {
    if (!shareInFlight) {
      return runGetOrProvisionTenantDb(userId);
    }

    const existingProvision = inFlightProvisions.get(userId);
    if (existingProvision) {
      const provisioned = await existingProvision;
      return provisioned.db;
    }

    const existingLookup = inFlightTenantLookups.get(userId);
    if (existingLookup) {
      return existingLookup;
    }

    const promise = runGetOrProvisionTenantDb(userId);
    inFlightTenantLookups.set(userId, promise);
    try {
      return await promise;
    } finally {
      if (inFlightTenantLookups.get(userId) === promise) {
        inFlightTenantLookups.delete(userId);
      }
    }
  }

  function getTenantDb(userId: string): Promise<TenantDb> {
    return getOrProvisionTenantDb(userId);
  }

  async function dropTenantForUser(userId: string): Promise<boolean> {
    const [existing] = await db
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
      const deletingState = { status: 'deleting' as const };
      await db.update(userTenant).set(deletingState).where(eq(userTenant.userId, userId));
    }

    dropEpoch += 1;
    droppingDbs.add(existing.dbName);
    initializedDbs.delete(existing.dbName);
    inFlightSchemaInit.delete(existing.dbName);
    inFlightProvisions.delete(userId);
    inFlightExistingLookups.delete(userId);
    inFlightTenantLookups.delete(userId);
    try {
      try {
        await driver.drop(existing.dbName);
      } catch (err) {
        if (wasActive) {
          await db
            .update(userTenant)
            .set({ status: 'active' })
            .where(eq(userTenant.userId, userId))
            .catch((rollbackErr) => {
              console.error(
                '[TenantRouter] Failed rolling back user_tenant status to active after drop error:',
                sanitizeErrorForLog(rollbackErr),
              );
            });
        }
        throw err;
      }

      await db
        .update(userTenant)
        .set({ status: 'deleted', deletedAt: new Date() })
        .where(eq(userTenant.userId, userId));

      dropEpoch += 1;
      initializedDbs.delete(existing.dbName);
      inFlightSchemaInit.delete(existing.dbName);
      inFlightProvisions.delete(userId);
      inFlightExistingLookups.delete(userId);
      inFlightTenantLookups.delete(userId);
    } finally {
      droppingDbs.delete(existing.dbName);
    }

    return true;
  }

  return {
    provisionTenantForUser,
    getExistingTenantDb,
    getOrProvisionTenantDb,
    getTenantDb,
    dropTenantForUser,
  };
}

/**
 * Request-scoped tenant DB lookup cache that deduplicates concurrent and sequential
 * resolutions per user within a single HTTP request without retaining failed promises.
 * Negative-caches null results from getExistingTenantDb until getOrProvisionTenantDb
 * runs or the cache is invalidated.
 */
export function createRequestTenantDbCache(
  router: RequestTenantDbCacheRouter,
): RequestTenantDbCache {
  const existingEntries = new Map<string, Promise<TenantDb | null>>();
  const provisionEntries = new Map<string, Promise<TenantDb>>();

  function getExistingTenantDb(userId: string): Promise<TenantDb | null> {
    const active = provisionEntries.get(userId);
    if (active) {
      return active;
    }

    const cached = existingEntries.get(userId);
    if (cached) {
      return cached;
    }

    if (!('getExistingTenantDb' in router) || typeof router.getExistingTenantDb !== 'function') {
      return Promise.reject(new Error('Tenant router does not implement getExistingTenantDb.'));
    }

    let rawPromise: Promise<TenantDb | null>;
    try {
      rawPromise = router.getExistingTenantDb(userId);
    } catch (error) {
      return Promise.reject(error);
    }

    const pending = rawPromise
      .then((db) => {
        if (
          db !== null &&
          existingEntries.get(userId) === pending &&
          !provisionEntries.has(userId)
        ) {
          provisionEntries.set(userId, Promise.resolve(db));
        }
        return db;
      })
      .catch((error: unknown) => {
        if (existingEntries.get(userId) === pending) {
          existingEntries.delete(userId);
        }
        throw error;
      });

    existingEntries.set(userId, pending);
    return pending;
  }

  function getOrProvisionTenantDb(userId: string): Promise<TenantDb> {
    const cached = provisionEntries.get(userId);
    if (cached) {
      return cached;
    }

    // Clear any negative or in-flight read-only lookup so subsequent reads see the provisioned DB.
    existingEntries.delete(userId);

    const provisionFn =
      'getOrProvisionTenantDb' in router && typeof router.getOrProvisionTenantDb === 'function'
        ? router.getOrProvisionTenantDb
        : 'getTenantDb' in router && typeof router.getTenantDb === 'function'
          ? router.getTenantDb
          : null;

    if (!provisionFn) {
      return Promise.reject(new Error('Tenant router does not implement getOrProvisionTenantDb.'));
    }

    let rawPromise: Promise<TenantDb>;
    try {
      rawPromise = provisionFn(userId);
    } catch (error) {
      return Promise.reject(error);
    }

    const pending = rawPromise.catch((error: unknown) => {
      if (provisionEntries.get(userId) === pending) {
        provisionEntries.delete(userId);
      }
      throw error;
    });

    provisionEntries.set(userId, pending);
    return pending;
  }

  return {
    getExistingTenantDb,
    getOrProvisionTenantDb,
    getTenantDb: getOrProvisionTenantDb,

    evict(userId: string): void {
      existingEntries.delete(userId);
      provisionEntries.delete(userId);
    },

    clearNegativeEntries(): void {
      existingEntries.clear();
    },

    clear(): void {
      existingEntries.clear();
      provisionEntries.clear();
    },
  };
}

/**
 * Uses the per-request tenant DB cache on event.locals only when a route is backed
 * by the default router, preserving explicit test or custom router overrides.
 */
export function resolveRequestTenantRouter<
  T extends Partial<
    Pick<TenantDbRouter, 'getExistingTenantDb' | 'getOrProvisionTenantDb' | 'getTenantDb'>
  >,
>(configuredRouter: T, locals?: RequestTenantDbLocals): T {
  if (configuredRouter === (tenantDbRouter as unknown as T) && locals) {
    const getExistingTenantDb = locals.getExistingTenantDb;
    const getOrProvisionTenantDb = locals.getOrProvisionTenantDb ?? locals.getTenantDb;
    const getTenantDb = locals.getTenantDb ?? locals.getOrProvisionTenantDb;
    if (
      typeof getExistingTenantDb === 'function' &&
      typeof getOrProvisionTenantDb === 'function' &&
      typeof getTenantDb === 'function'
    ) {
      return {
        ...configuredRouter,
        getExistingTenantDb,
        getOrProvisionTenantDb,
        getTenantDb,
      };
    }
    if (typeof getTenantDb === 'function') {
      return {
        ...configuredRouter,
        getTenantDb,
      };
    }
  }
  return configuredRouter;
}

let cachedDefaultRouter: TenantDbRouter | null = null;

function getDefaultTenantDbRouter(): TenantDbRouter {
  if (!cachedDefaultRouter) {
    const driver =
      TENANT_DB_DRIVER === 'turso'
        ? createTursoTenantDriver({
            org: TURSO_ORG,
            group: TURSO_GROUP,
            apiToken: TURSO_API_TOKEN,
            tenantAuthToken: TURSO_TENANT_AUTH_TOKEN,
          })
        : createLocalTenantDriver({
            mode: 'file',
            baseDir: DEFAULT_LOCAL_TENANTS_DIR,
          });
    cachedDefaultRouter = createTenantDbRouter({ controlDb, driver });
  }
  return cachedDefaultRouter;
}

export const tenantDbRouter: TenantDbRouter = {
  provisionTenantForUser: (userId) => getDefaultTenantDbRouter().provisionTenantForUser(userId),
  getExistingTenantDb: (userId) => getDefaultTenantDbRouter().getExistingTenantDb(userId),
  getOrProvisionTenantDb: (userId) => getDefaultTenantDbRouter().getOrProvisionTenantDb(userId),
  getTenantDb: (userId) => getDefaultTenantDbRouter().getOrProvisionTenantDb(userId),
  dropTenantForUser: (userId) => getDefaultTenantDbRouter().dropTenantForUser(userId),
};
