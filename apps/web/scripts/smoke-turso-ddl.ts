import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient, type Client } from '@libsql/client/node';
import { CURRENT_TERMS_VERSION } from '../src/lib/server/auth/profile.ts';
import { ensureControlSchema } from '../src/lib/server/db/control/ddl.ts';
import { ensureTenantSchema } from '../src/lib/server/db/tenant/ddl.ts';
import { sanitizeErrorForLog } from '../src/lib/server/logging/sanitize.ts';

export interface StagingTargetEnv {
  readonly TURSO_STAGING_DATABASE_URL?: string;
  readonly TURSO_STAGING_AUTH_TOKEN?: string;
  readonly DATABASE_URL?: string;
}

export type ValidateStagingTargetResult =
  | {
      readonly ok: true;
      readonly url: string;
      readonly authToken: string;
      readonly hostname: string;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export interface SmokeTursoDdlResult {
  readonly ok: boolean;
  readonly syntheticUserId: string;
  readonly controlSchemaApplied: boolean;
  readonly tenantSchemaApplied: boolean;
  readonly roundtripVerified: boolean;
  readonly cleanedUp: boolean;
  readonly message: string;
}

const PRODUCTION_STUDYTREE_HOST_PATTERN = /studytree(?!.*staging)/i;
const PRODUCTION_LABEL_PATTERN = /(^|[-.])prod(uction)?([-.]|$)/i;

export function normalizeTursoUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed;
}

function canonicalizeComparableUrl(rawUrl: string | undefined): string {
  return normalizeTursoUrl(rawUrl).replace(/\/+$/, '').toLowerCase();
}

/**
 * Validates staging Turso credentials and enforces hard production-target refusal rules
 * before opening any remote database connection.
 */
export function validateStagingTarget(env: StagingTargetEnv): ValidateStagingTargetResult {
  const stagingUrl = normalizeTursoUrl(env.TURSO_STAGING_DATABASE_URL);
  const authToken = (env.TURSO_STAGING_AUTH_TOKEN ?? '').trim();

  if (!stagingUrl) {
    return {
      ok: false,
      error: 'Missing TURSO_STAGING_DATABASE_URL. Refusing to run DDL smoke test.',
    };
  }

  if (!authToken) {
    return {
      ok: false,
      error: 'Missing TURSO_STAGING_AUTH_TOKEN. Refusing to run DDL smoke test.',
    };
  }

  if (!stagingUrl.startsWith('libsql://') && !stagingUrl.startsWith('https://')) {
    return {
      ok: false,
      error: 'TURSO_STAGING_DATABASE_URL must use a remote libsql://, turso://, or https:// URL.',
    };
  }

  const productionComparable = canonicalizeComparableUrl(env.DATABASE_URL);
  const stagingComparable = canonicalizeComparableUrl(stagingUrl);
  if (productionComparable.length > 0 && stagingComparable === productionComparable) {
    return {
      ok: false,
      error: 'Refusing to run DDL smoke test: TURSO_STAGING_DATABASE_URL matches DATABASE_URL.',
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(stagingUrl.replace(/^libsql:\/\//i, 'https://'));
  } catch {
    return {
      ok: false,
      error: 'Invalid TURSO_STAGING_DATABASE_URL format.',
    };
  }

  const hostname = parsedUrl.hostname.trim().toLowerCase();
  if (!hostname) {
    return {
      ok: false,
      error: 'TURSO_STAGING_DATABASE_URL must specify a valid hostname.',
    };
  }

  const hasStudytreeWithoutStaging =
    PRODUCTION_STUDYTREE_HOST_PATTERN.test(hostname) && !hostname.includes('staging');
  if (hasStudytreeWithoutStaging || PRODUCTION_LABEL_PATTERN.test(hostname)) {
    return {
      ok: false,
      error: 'Refusing to run DDL smoke test: target hostname appears to be a production database.',
    };
  }

  return {
    ok: true,
    url: stagingUrl,
    authToken,
    hostname,
  };
}

/**
 * Applies Control and Tenant DDL to the target client, executes a synthetic
 * user + user_profile + learner_profile INSERT/SELECT/DELETE roundtrip, and
 * guarantees cleanup of synthetic rows in finally.
 */
export async function runSmokeTursoDdl(client: Client): Promise<SmokeTursoDdlResult> {
  const syntheticUserId = `smoke_ddl_${Date.now()}_${randomBytes(6).toString('hex')}`;
  const syntheticEmail = `${syntheticUserId}@smoke.invalid`;
  const nowMs = Date.now();

  let cleanedUp = false;

  try {
    await ensureControlSchema(client);
    await ensureTenantSchema(client);

    await client.execute({
      sql: `INSERT INTO user (id, name, email, email_verified, created_at, updated_at)
            VALUES (?, ?, ?, 0, ?, ?)`,
      args: [syntheticUserId, 'DDL Smoke Test', syntheticEmail, nowMs, nowMs],
    });

    await client.execute({
      sql: `INSERT INTO user_profile (
              user_id, age_band, learn_layout, terms_accepted_at, terms_version, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      args: [syntheticUserId, '18_plus', 'default', nowMs, CURRENT_TERMS_VERSION, nowMs, nowMs],
    });

    await client.execute({
      sql: `INSERT INTO learner_profile (
              user_id, age_band, guardian_confirmed, learn_layout, created_at, updated_at
            ) VALUES (?, ?, 0, ?, ?, ?)`,
      args: [syntheticUserId, '18_plus', 'default', nowMs, nowMs],
    });

    const userSelect = await client.execute({
      sql: 'SELECT id, email FROM user WHERE id = ?',
      args: [syntheticUserId],
    });
    const profileSelect = await client.execute({
      sql: 'SELECT user_id, age_band, learn_layout, terms_version FROM user_profile WHERE user_id = ?',
      args: [syntheticUserId],
    });
    const learnerSelect = await client.execute({
      sql: 'SELECT user_id, age_band, learn_layout FROM learner_profile WHERE user_id = ?',
      args: [syntheticUserId],
    });

    const userRow = userSelect.rows[0] as Record<string, unknown> | undefined;
    const profileRow = profileSelect.rows[0] as Record<string, unknown> | undefined;
    const learnerRow = learnerSelect.rows[0] as Record<string, unknown> | undefined;

    if (
      userRow?.id !== syntheticUserId ||
      userRow?.email !== syntheticEmail ||
      profileRow?.user_id !== syntheticUserId ||
      profileRow?.age_band !== '18_plus' ||
      profileRow?.learn_layout !== 'default' ||
      profileRow?.terms_version !== CURRENT_TERMS_VERSION ||
      learnerRow?.user_id !== syntheticUserId ||
      learnerRow?.age_band !== '18_plus' ||
      learnerRow?.learn_layout !== 'default'
    ) {
      throw new Error('Synthetic DDL roundtrip SELECT verification failed.');
    }

    await client.execute({
      sql: 'DELETE FROM learner_profile WHERE user_id = ?',
      args: [syntheticUserId],
    });
    await client.execute({
      sql: 'DELETE FROM user_profile WHERE user_id = ?',
      args: [syntheticUserId],
    });
    await client.execute({
      sql: 'DELETE FROM user WHERE id = ?',
      args: [syntheticUserId],
    });

    const [remainingUser, remainingProfile, remainingLearner] = await Promise.all([
      client.execute({ sql: 'SELECT id FROM user WHERE id = ?', args: [syntheticUserId] }),
      client.execute({
        sql: 'SELECT user_id FROM user_profile WHERE user_id = ?',
        args: [syntheticUserId],
      }),
      client.execute({
        sql: 'SELECT user_id FROM learner_profile WHERE user_id = ?',
        args: [syntheticUserId],
      }),
    ]);

    if (
      remainingUser.rows.length !== 0 ||
      remainingProfile.rows.length !== 0 ||
      remainingLearner.rows.length !== 0
    ) {
      throw new Error('Synthetic DDL roundtrip DELETE verification left residual rows.');
    }

    cleanedUp = true;

    return {
      ok: true,
      syntheticUserId,
      controlSchemaApplied: true,
      tenantSchemaApplied: true,
      roundtripVerified: true,
      cleanedUp,
      message: `PASS: Applied Control and Tenant DDL and verified synthetic CRUD roundtrip (${syntheticUserId}).`,
    };
  } finally {
    if (!cleanedUp) {
      for (const sql of [
        'DELETE FROM learner_profile WHERE user_id = ?',
        'DELETE FROM user_profile WHERE user_id = ?',
        'DELETE FROM user WHERE id = ?',
      ]) {
        await client.execute({ sql, args: [syntheticUserId] }).catch((cleanupErr) => {
          console.warn(
            '[SmokeTursoDDL] Synthetic row cleanup failed:',
            sanitizeErrorForLog(cleanupErr),
          );
        });
      }
    }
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

  const target = validateStagingTarget({
    TURSO_STAGING_DATABASE_URL: process.env.TURSO_STAGING_DATABASE_URL,
    TURSO_STAGING_AUTH_TOKEN: process.env.TURSO_STAGING_AUTH_TOKEN,
    DATABASE_URL: process.env.DATABASE_URL,
  });

  if (!target.ok) {
    console.error(`FAIL: ${target.error}`);
    process.exitCode = 1;
    return;
  }

  const client = createClient({
    url: target.url,
    authToken: target.authToken,
  });

  try {
    const result = await runSmokeTursoDdl(client);
    console.log(`${result.message} [host=${target.hostname}]`);
    process.exitCode = result.ok ? 0 : 1;
  } catch (err) {
    console.error('FAIL: Staging Turso DDL smoke test failed.', sanitizeErrorForLog(err));
    process.exitCode = 1;
  } finally {
    client.close();
  }
}

if (isDirectExecution()) {
  void main();
}
