import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient, type Client, type ResultSet } from '@libsql/client/node';
import { sanitizeErrorForLog } from '../src/lib/server/logging/sanitize.ts';

export interface OrphanedControlRowCounts {
  readonly session: number;
  readonly account: number;
  readonly userRole: number;
  readonly userTenant: number;
  readonly userProfile: number;
  readonly userActivity: number;
  readonly parentalConsent: number;
  readonly userRoleGrantedBy: number;
  readonly feedbackMessage: number;
  readonly feedbackThread: number;
  readonly feedbackMessageSenderUserId: number;
  readonly controlSettingUpdatedBy: number;
}

export interface OrphanedControlRowPlan {
  readonly counts: OrphanedControlRowCounts;
  readonly totalOrphanedRows: number;
}

export type ParseCleanupOrphansArgsResult =
  | {
      readonly ok: true;
      readonly apply: boolean;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export interface RunCleanupOrphanedControlRowsOptions {
  readonly client: Client;
  readonly apply?: boolean;
}

export interface RunCleanupOrphanedControlRowsResult {
  readonly ok: boolean;
  readonly exitCode: 0 | 1;
  readonly dryRun: boolean;
  readonly applied: boolean;
  readonly plan: OrphanedControlRowPlan;
  readonly remaining: OrphanedControlRowPlan;
  readonly message: string;
}

export function normalizeDatabaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed || 'file:local.db';
}

export function parseCleanupOrphansArgs(argv: readonly string[]): ParseCleanupOrphansArgsResult {
  let sawDryRun = false;
  let sawApply = false;

  for (const token of argv) {
    if (token === '--') {
      continue;
    }
    if (token === '--dry-run') {
      sawDryRun = true;
      continue;
    }
    if (token === '--apply') {
      sawApply = true;
      continue;
    }
    return {
      ok: false,
      error: 'Unknown argument. Optional usage: --dry-run or --apply.',
    };
  }

  if (sawDryRun && sawApply) {
    return {
      ok: false,
      error: 'Cannot combine --dry-run and --apply.',
    };
  }

  return { ok: true, apply: sawApply };
}

function readCount(result: ResultSet): number {
  const first = result.rows[0] as Record<string, unknown> | undefined;
  if (!first) {
    return 0;
  }
  const value = Number(first.total ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function buildOrphanPlan(counts: OrphanedControlRowCounts): OrphanedControlRowPlan {
  const totalOrphanedRows =
    counts.session +
    counts.account +
    counts.userRole +
    counts.userTenant +
    counts.userProfile +
    counts.userActivity +
    counts.parentalConsent +
    counts.userRoleGrantedBy +
    counts.feedbackMessage +
    counts.feedbackThread +
    counts.feedbackMessageSenderUserId +
    counts.controlSettingUpdatedBy;

  return {
    counts,
    totalOrphanedRows,
  };
}

export function formatOrphanedControlRowPlan(plan: OrphanedControlRowPlan): string {
  const lines: string[] = [
    `  session: ${plan.counts.session}`,
    `  account: ${plan.counts.account}`,
    `  user_role: ${plan.counts.userRole}`,
    `  user_tenant: ${plan.counts.userTenant}`,
    `  user_profile: ${plan.counts.userProfile}`,
    `  user_activity: ${plan.counts.userActivity}`,
    `  parental_consent: ${plan.counts.parentalConsent}`,
    `  user_role.granted_by: ${plan.counts.userRoleGrantedBy}`,
    `  feedback_message: ${plan.counts.feedbackMessage}`,
    `  feedback_thread: ${plan.counts.feedbackThread}`,
    `  feedback_message.sender_user_id: ${plan.counts.feedbackMessageSenderUserId}`,
    `  control_setting.updated_by: ${plan.counts.controlSettingUpdatedBy}`,
    `  total: ${plan.totalOrphanedRows}`,
  ];
  return lines.join('\n');
}

/**
 * Counts orphaned user-scoped Control Plane rows whose referenced user row no longer exists,
 * plus surviving user_role.granted_by pointers to deleted users. Never touches role_audit_log.
 */
export async function planOrphanedControlRowCleanup(
  client: Client,
): Promise<OrphanedControlRowPlan> {
  const [
    sessionResult,
    accountResult,
    userRoleResult,
    userTenantResult,
    userProfileResult,
    userActivityResult,
    parentalConsentResult,
    userRoleGrantedByResult,
    feedbackMessageResult,
    feedbackThreadResult,
    feedbackMessageSenderUserIdResult,
    controlSettingUpdatedByResult,
  ] = await Promise.all([
    client.execute(
      'SELECT COUNT(*) AS total FROM session WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM account WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM user_role WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM user_tenant WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM user_profile WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM user_activity WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM parental_consent WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM user_role WHERE user_id IN (SELECT id FROM user) AND granted_by IS NOT NULL AND granted_by NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM feedback_message WHERE thread_id NOT IN (SELECT id FROM feedback_thread) OR thread_id IN (SELECT id FROM feedback_thread WHERE user_id NOT IN (SELECT id FROM user))',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM feedback_thread WHERE user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM feedback_message WHERE thread_id IN (SELECT id FROM feedback_thread WHERE user_id IN (SELECT id FROM user)) AND sender_user_id IS NOT NULL AND sender_user_id NOT IN (SELECT id FROM user)',
    ),
    client.execute(
      'SELECT COUNT(*) AS total FROM control_setting WHERE updated_by IS NOT NULL AND updated_by NOT IN (SELECT id FROM user)',
    ),
  ]);

  return buildOrphanPlan({
    session: readCount(sessionResult),
    account: readCount(accountResult),
    userRole: readCount(userRoleResult),
    userTenant: readCount(userTenantResult),
    userProfile: readCount(userProfileResult),
    userActivity: readCount(userActivityResult),
    parentalConsent: readCount(parentalConsentResult),
    userRoleGrantedBy: readCount(userRoleGrantedByResult),
    feedbackMessage: readCount(feedbackMessageResult),
    feedbackThread: readCount(feedbackThreadResult),
    feedbackMessageSenderUserId: readCount(feedbackMessageSenderUserIdResult),
    controlSettingUpdatedBy: readCount(controlSettingUpdatedByResult),
  });
}

/**
 * Deletes orphaned user-scoped Control Plane rows and clears orphaned user_role.granted_by
 * references in a single write transaction. Preserves all live user rows and role_audit_log.
 */
export async function cleanupOrphanedControlRows(client: Client): Promise<OrphanedControlRowPlan> {
  const tx = await client.transaction('write');
  try {
    const deletedSessions = await tx.execute(
      'DELETE FROM session WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const deletedAccounts = await tx.execute(
      'DELETE FROM account WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const deletedUserRoles = await tx.execute(
      'DELETE FROM user_role WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const clearedGrantedBy = await tx.execute(
      'UPDATE user_role SET granted_by = NULL WHERE granted_by IS NOT NULL AND granted_by NOT IN (SELECT id FROM user)',
    );
    const deletedUserTenants = await tx.execute(
      'DELETE FROM user_tenant WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const deletedUserProfiles = await tx.execute(
      'DELETE FROM user_profile WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const deletedUserActivity = await tx.execute(
      'DELETE FROM user_activity WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const deletedParentalConsent = await tx.execute(
      'DELETE FROM parental_consent WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const deletedFeedbackMessages = await tx.execute(
      'DELETE FROM feedback_message WHERE thread_id NOT IN (SELECT id FROM feedback_thread) OR thread_id IN (SELECT id FROM feedback_thread WHERE user_id NOT IN (SELECT id FROM user))',
    );
    const deletedFeedbackThreads = await tx.execute(
      'DELETE FROM feedback_thread WHERE user_id NOT IN (SELECT id FROM user)',
    );
    const clearedFeedbackSenders = await tx.execute(
      'UPDATE feedback_message SET sender_user_id = NULL WHERE sender_user_id IS NOT NULL AND sender_user_id NOT IN (SELECT id FROM user)',
    );
    const clearedSettingUpdaters = await tx.execute(
      'UPDATE control_setting SET updated_by = NULL WHERE updated_by IS NOT NULL AND updated_by NOT IN (SELECT id FROM user)',
    );

    await tx.commit();

    return buildOrphanPlan({
      session: deletedSessions.rowsAffected,
      account: deletedAccounts.rowsAffected,
      userRole: deletedUserRoles.rowsAffected,
      userTenant: deletedUserTenants.rowsAffected,
      userProfile: deletedUserProfiles.rowsAffected,
      userActivity: deletedUserActivity.rowsAffected,
      parentalConsent: deletedParentalConsent.rowsAffected,
      userRoleGrantedBy: clearedGrantedBy.rowsAffected,
      feedbackMessage: deletedFeedbackMessages.rowsAffected,
      feedbackThread: deletedFeedbackThreads.rowsAffected,
      feedbackMessageSenderUserId: clearedFeedbackSenders.rowsAffected,
      controlSettingUpdatedBy: clearedSettingUpdaters.rowsAffected,
    });
  } catch (err) {
    await tx.rollback().catch(() => undefined);
    throw err;
  }
}

export async function runCleanupOrphanedControlRows(
  options: RunCleanupOrphanedControlRowsOptions,
): Promise<RunCleanupOrphanedControlRowsResult> {
  const apply = options.apply === true;
  const plan = await planOrphanedControlRowCleanup(options.client);

  if (!apply) {
    const message =
      plan.totalOrphanedRows > 0
        ? `Dry run: orphaned Control DB rows detected (re-run with --apply to clean):\n${formatOrphanedControlRowPlan(plan)}`
        : `Dry run: zero orphaned Control DB rows found.\n${formatOrphanedControlRowPlan(plan)}`;
    return {
      ok: true,
      exitCode: 0,
      dryRun: true,
      applied: false,
      plan,
      remaining: plan,
      message,
    };
  }

  if (plan.totalOrphanedRows === 0) {
    return {
      ok: true,
      exitCode: 0,
      dryRun: false,
      applied: false,
      plan,
      remaining: plan,
      message: `No orphaned Control DB rows found.\n${formatOrphanedControlRowPlan(plan)}`,
    };
  }

  const cleaned = await cleanupOrphanedControlRows(options.client);
  const remaining = await planOrphanedControlRowCleanup(options.client);

  if (remaining.totalOrphanedRows > 0) {
    return {
      ok: false,
      exitCode: 1,
      dryRun: false,
      applied: true,
      plan: cleaned,
      remaining,
      message: `Orphan cleanup left remaining rows:\n${formatOrphanedControlRowPlan(remaining)}`,
    };
  }

  return {
    ok: true,
    exitCode: 0,
    dryRun: false,
    applied: true,
    plan: cleaned,
    remaining,
    message: `Cleaned orphaned Control DB rows:\n${formatOrphanedControlRowPlan(cleaned)}\nOrphan cleanup verified with zero remaining rows.`,
  };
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

  const parsed = parseCleanupOrphansArgs(process.argv.slice(2));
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
    const result = await runCleanupOrphanedControlRows({
      client,
      apply: parsed.apply,
    });
    if (result.ok) {
      console.log(result.message);
    } else {
      console.error(result.message);
    }
    process.exitCode = result.exitCode;
  } catch (err) {
    console.error('Orphaned Control DB row cleanup failed.', sanitizeErrorForLog(err));
    process.exitCode = 1;
  } finally {
    client.close();
  }
}

if (isDirectExecution()) {
  void main();
}
