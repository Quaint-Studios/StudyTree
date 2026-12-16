import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import * as controlSchema from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { createPlunkEmailSender } from '#lib/server/email/plunk.ts';
import { renderParentalConsentFollowUpTemplate } from '#lib/server/email/templates.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  runRetentionPurge,
  type RetentionPurgeSummary,
  type SendParentalConsentFollowUpFn,
} from '#lib/server/retention/purge.ts';
import {
  createLocalTenantDropHandler,
  createTenantDropRouter,
  createTursoTenantDropHandler,
} from '#lib/server/retention/tenant-drop.ts';

export type ParseRetentionArgsResult =
  | {
      readonly ok: true;
      readonly now: Date;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export interface RunRetentionCliOptions {
  readonly db: ControlDb;
  readonly tenantRouter: Pick<TenantDbRouter, 'dropTenantForUser'>;
  readonly now?: Date;
  readonly sendParentalConsentFollowUp?: SendParentalConsentFollowUpFn;
  readonly appOrigin?: string;
}

export interface RunRetentionCliResult {
  readonly ok: true;
  readonly exitCode: 0;
  readonly summary: RetentionPurgeSummary;
  readonly message: string;
}

function normalizeDatabaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed || 'file:local.db';
}

export function parseRetentionArgs(argv: readonly string[]): ParseRetentionArgsResult {
  let nowArg: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--') {
      continue;
    }
    if (token === '--now') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        return { ok: false, error: 'Missing ISO-8601 timestamp value for --now.' };
      }
      nowArg = next;
      i += 1;
      continue;
    }
    if (token.startsWith('--now=')) {
      nowArg = token.slice('--now='.length);
      continue;
    }
    return {
      ok: false,
      error: 'Unknown argument. Optional usage: --now <ISO-8601 timestamp>.',
    };
  }

  if (nowArg === undefined) {
    return { ok: true, now: new Date() };
  }

  const parsedDate = new Date(nowArg.trim());
  if (!Number.isFinite(parsedDate.getTime())) {
    return {
      ok: false,
      error: 'Invalid timestamp for --now. Provide a valid ISO-8601 date string.',
    };
  }

  return { ok: true, now: parsedDate };
}

export async function runRetentionCli(
  options: RunRetentionCliOptions,
): Promise<RunRetentionCliResult> {
  const summary = await runRetentionPurge(
    {
      controlDb: options.db,
      tenantRouter: options.tenantRouter,
      sendParentalConsentFollowUp: options.sendParentalConsentFollowUp,
      appOrigin: options.appOrigin,
    },
    options.now ?? new Date(),
  );

  const message =
    `Retention purge completed: sessionsDeleted=${summary.sessionsDeleted}, ` +
    `verificationsDeleted=${summary.verificationsDeleted}, ` +
    `rateLimitBucketsDeleted=${summary.rateLimitBucketsDeleted}, ` +
    `auditTargetsScrubbed=${summary.auditTargetsScrubbed}, ` +
    `auditActorsScrubbed=${summary.auditActorsScrubbed}, ` +
    `dormantAccountsDeleted=${summary.dormantAccountsDeleted}, ` +
    `dormantAdminsSkipped=${summary.dormantAdminsSkipped}, ` +
    `expiredParentalConsentsDeleted=${summary.expiredParentalConsentsDeleted}, ` +
    `parentalConsentFollowUpsSent=${summary.parentalConsentFollowUpsSent}, ` +
    `feedbackThreadsDeleted=${summary.feedbackThreadsDeleted}, ` +
    `feedbackMessagesDeleted=${summary.feedbackMessagesDeleted}.`;

  return {
    ok: true,
    exitCode: 0,
    summary,
    message,
  };
}

function buildCliTenantDropRouter(
  db: ControlDb,
  env: Readonly<Record<string, string | undefined>>,
): Pick<TenantDbRouter, 'dropTenantForUser'> {
  if (env.TENANT_DB_DRIVER === 'turso') {
    return createTenantDropRouter(
      db,
      createTursoTenantDropHandler({
        org: env.TURSO_ORG ?? '',
        apiToken: env.TURSO_API_TOKEN ?? '',
      }),
    );
  }
  return createTenantDropRouter(db, createLocalTenantDropHandler());
}

function buildCliFollowUpSender(
  env: Readonly<Record<string, string | undefined>>,
): SendParentalConsentFollowUpFn | undefined {
  if (env.EMAIL_DRIVER?.trim().toLowerCase() !== 'plunk') {
    return undefined;
  }
  try {
    const sender = createPlunkEmailSender({
      baseUrl: env.PLUNK_BASE_URL ?? '',
      apiKey: env.PLUNK_API_KEY ?? '',
      defaultFrom: env.EMAIL_FROM?.trim() || undefined,
    });
    return async ({ email, displayName, familyUrl }) => {
      const rendered = renderParentalConsentFollowUpTemplate({ displayName, familyUrl });
      await sender.send({
        to: email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
    };
  } catch (err) {
    console.warn(
      'Plunk credentials unavailable; skipping parental consent follow-up emails.',
      sanitizeErrorForLog(err),
    );
    return undefined;
  }
}

function isDirectExecution(): boolean {
  if (process.env.VITEST) {
    return false;
  }
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return import.meta.url === pathToFileURL(resolve(entry)).href;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile();
    } catch {
      // Local .env file is optional when environment variables are supplied directly.
    }
  }

  const parsed = parseRetentionArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(parsed.error);
    process.exitCode = 1;
    return;
  }

  const client = createClient({
    url: normalizeDatabaseUrl(process.env.DATABASE_URL),
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });

  try {
    const db = drizzle(client, { schema: controlSchema });
    const tenantRouter = buildCliTenantDropRouter(db, process.env);
    const result = await runRetentionCli({
      db,
      tenantRouter,
      now: parsed.now,
      sendParentalConsentFollowUp: buildCliFollowUpSender(process.env),
      appOrigin: process.env.ORIGIN,
    });
    console.log(result.message);
    process.exitCode = result.exitCode;
  } catch (err) {
    console.error('Retention purge failed.', sanitizeErrorForLog(err));
    process.exitCode = 1;
  } finally {
    client.close();
  }
}

if (isDirectExecution()) {
  void main();
}
