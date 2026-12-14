import { createClient, type Client } from '@libsql/client/web';
import { drizzle } from 'drizzle-orm/libsql';
import * as controlSchema from '#lib/server/db/control/schema.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { runRetentionPurge, type RetentionPurgeSummary } from '#lib/server/retention/purge.ts';
import {
  createTenantDropRouter,
  createTursoTenantDropHandler,
  isRemoteTenantUrl,
  type TenantDropHandler,
} from '#lib/server/retention/tenant-drop.ts';

export interface ScheduledRetentionEnv {
  readonly DATABASE_URL?: string;
  readonly DATABASE_AUTH_TOKEN?: string;
  readonly TENANT_DB_DRIVER?: string;
  readonly TURSO_ORG?: string;
  readonly TURSO_API_TOKEN?: string;
}

export interface ScheduledRetentionController {
  readonly cron?: string;
  readonly scheduledTime?: number;
}

const ZERO_RETENTION_SUMMARY: RetentionPurgeSummary = {
  sessionsDeleted: 0,
  verificationsDeleted: 0,
  rateLimitBucketsDeleted: 0,
  auditTargetsScrubbed: 0,
  auditActorsScrubbed: 0,
  dormantAccountsDeleted: 0,
  dormantAdminsSkipped: 0,
};

function normalizeRemoteLibsqlUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed;
}

function createFailClosedRemoteDropHandler(): TenantDropHandler {
  return {
    async drop(_dbName: string, dbUrl: string | null): Promise<void> {
      if (isRemoteTenantUrl(dbUrl)) {
        throw new Error(
          'Cannot drop remote tenant database without valid Turso Platform API credentials.',
        );
      }
    },
  };
}

function resolveWorkerTenantDropStrategy(env: ScheduledRetentionEnv): {
  readonly handler: TenantDropHandler;
  readonly skipDormantAccounts: boolean;
} {
  if (env.TENANT_DB_DRIVER === 'turso') {
    try {
      const handler = createTursoTenantDropHandler({
        org: env.TURSO_ORG ?? '',
        apiToken: env.TURSO_API_TOKEN ?? '',
      });
      return { handler, skipDormantAccounts: false };
    } catch (err) {
      console.warn(
        '[RetentionCron] Turso tenant credentials unavailable; skipping dormant account erasure.',
        sanitizeErrorForLog(err),
      );
      return {
        handler: createFailClosedRemoteDropHandler(),
        skipDormantAccounts: true,
      };
    }
  }

  return {
    handler: createFailClosedRemoteDropHandler(),
    skipDormantAccounts: false,
  };
}

/**
 * Cloudflare Workers scheduled event handler executing the daily retention purge.
 * Logs only aggregate counts on completion and sanitized non-PII metadata on failure.
 */
export async function handleScheduledRetention(
  controller: ScheduledRetentionController,
  env: ScheduledRetentionEnv,
): Promise<RetentionPurgeSummary> {
  const databaseUrl = normalizeRemoteLibsqlUrl(env.DATABASE_URL);
  if (!databaseUrl || !isRemoteTenantUrl(databaseUrl)) {
    console.warn(
      '[RetentionCron] Skipped execution because DATABASE_URL is missing or not a remote URL.',
    );
    return ZERO_RETENTION_SUMMARY;
  }

  let client: Client | null = null;
  let failureCode: string | undefined;

  try {
    client = createClient({
      url: databaseUrl,
      authToken: env.DATABASE_AUTH_TOKEN || undefined,
    });
    const db = drizzle(client, { schema: controlSchema });
    const { handler, skipDormantAccounts } = resolveWorkerTenantDropStrategy(env);
    const tenantRouter = createTenantDropRouter(db, handler);
    const runAt =
      typeof controller.scheduledTime === 'number' && Number.isFinite(controller.scheduledTime)
        ? new Date(controller.scheduledTime)
        : new Date();
    const summary = await runRetentionPurge({ controlDb: db, tenantRouter }, runAt, {
      skipDormantAccounts,
    });
    console.log('[RetentionCron] Completed.', summary);
    return summary;
  } catch (err) {
    const sanitized = sanitizeErrorForLog(err);
    failureCode = sanitized.code;
    console.error('[RetentionCron] Failed.', sanitized);
  } finally {
    client?.close();
  }

  throw new Error(
    failureCode
      ? `Scheduled retention purge failed (${failureCode}).`
      : 'Scheduled retention purge failed.',
  );
}
