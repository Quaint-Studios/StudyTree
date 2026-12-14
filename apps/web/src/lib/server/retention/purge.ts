import { and, asc, eq, lt, sql } from 'drizzle-orm';
import {
  GDPR_REDACTED_ACTOR_LABEL,
  GDPR_REDACTED_EMAIL,
  GDPR_REDACTED_NAME,
  GDPR_REDACTED_REASON,
  eraseUserAccount,
} from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  rateLimitBucket,
  roleAuditLog,
  session,
  user,
  userActivity,
  verification,
} from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export const SESSION_RETENTION_GRACE_MS = 7 * DAY_MS;
export const VERIFICATION_RETENTION_GRACE_MS = DAY_MS;
export const AUDIT_PII_RETENTION_MS = 365 * DAY_MS;
export const INACTIVE_ACCOUNT_RETENTION_MS = 730 * DAY_MS;

export interface RetentionPurgeDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: Pick<TenantDbRouter, 'dropTenantForUser'>;
}

export interface RetentionPurgeOptions {
  readonly skipDormantAccounts?: boolean;
}

export interface RetentionPurgeSummary {
  readonly sessionsDeleted: number;
  readonly verificationsDeleted: number;
  readonly rateLimitBucketsDeleted: number;
  readonly auditTargetsScrubbed: number;
  readonly auditActorsScrubbed: number;
  readonly dormantAccountsDeleted: number;
  readonly dormantAdminsSkipped: number;
}

/**
 * Executes the scheduled retention purge across Control Plane and isolated Tenant databases:
 * - Removes expired session rows older than the post-expiry grace window.
 * - Removes expired verification tokens older than the post-expiry grace window.
 * - Removes expired rate-limit bucket windows.
 * - Independently scrubs target PII and actor PII from aged role_audit_log rows.
 * - Erases dormant user accounts past the inactivity threshold while skipping the sole active admin.
 * Returns aggregate counts only, with zero personal data.
 */
export async function runRetentionPurge(
  deps: RetentionPurgeDeps,
  now: Date = new Date(),
  options: RetentionPurgeOptions = {},
): Promise<RetentionPurgeSummary> {
  const nowMs = now.getTime();
  const sessionCutoff = new Date(nowMs - SESSION_RETENTION_GRACE_MS);
  const verificationCutoff = new Date(nowMs - VERIFICATION_RETENTION_GRACE_MS);
  const auditCutoff = new Date(nowMs - AUDIT_PII_RETENTION_MS);
  const inactivityCutoffMs = nowMs - INACTIVE_ACCOUNT_RETENTION_MS;

  const deletedSessions = await deps.controlDb
    .delete(session)
    .where(lt(session.expiresAt, sessionCutoff))
    .returning({ id: session.id });

  const deletedVerifications = await deps.controlDb
    .delete(verification)
    .where(lt(verification.expiresAt, verificationCutoff))
    .returning({ id: verification.id });

  const deletedRateLimitBuckets = await deps.controlDb
    .delete(rateLimitBucket)
    .where(lt(rateLimitBucket.windowEndAt, now))
    .returning({ bucketKey: rateLimitBucket.bucketKey });

  const scrubbedTargets = await deps.controlDb
    .update(roleAuditLog)
    .set({
      targetUserId: null,
      targetEmail: GDPR_REDACTED_EMAIL,
      targetName: GDPR_REDACTED_NAME,
      reason: GDPR_REDACTED_REASON,
      piiScrubbed: true,
    })
    .where(and(eq(roleAuditLog.piiScrubbed, false), lt(roleAuditLog.createdAt, auditCutoff)))
    .returning({ id: roleAuditLog.id });

  const scrubbedActors = await deps.controlDb
    .update(roleAuditLog)
    .set({
      actorUserId: null,
      actorLabel: GDPR_REDACTED_ACTOR_LABEL,
      actorPiiScrubbed: true,
    })
    .where(and(eq(roleAuditLog.actorPiiScrubbed, false), lt(roleAuditLog.createdAt, auditCutoff)))
    .returning({ id: roleAuditLog.id });

  let dormantAccountsDeleted = 0;
  let dormantAdminsSkipped = 0;

  if (!options.skipDormantAccounts) {
    const dormantCandidates = await deps.controlDb
      .select({
        id: user.id,
        createdAt: user.createdAt,
        lastSignInAt: userActivity.lastSignInAt,
      })
      .from(user)
      .leftJoin(userActivity, eq(userActivity.userId, user.id))
      .where(sql`coalesce(${userActivity.lastSignInAt}, ${user.createdAt}) < ${inactivityCutoffMs}`)
      .orderBy(asc(user.createdAt), asc(user.id));

    for (const candidate of dormantCandidates) {
      const effectiveLastActivityMs = (candidate.lastSignInAt ?? candidate.createdAt).getTime();
      if (effectiveLastActivityMs >= inactivityCutoffMs) {
        continue;
      }

      const result = await eraseUserAccount(deps.controlDb, deps.tenantRouter, candidate.id);
      if (result.ok) {
        dormantAccountsDeleted += 1;
      } else if (result.code === 'LAST_ADMIN_PROTECTED') {
        dormantAdminsSkipped += 1;
      }
    }
  }

  return {
    sessionsDeleted: deletedSessions.length,
    verificationsDeleted: deletedVerifications.length,
    rateLimitBucketsDeleted: deletedRateLimitBuckets.length,
    auditTargetsScrubbed: scrubbedTargets.length,
    auditActorsScrubbed: scrubbedActors.length,
    dormantAccountsDeleted,
    dormantAdminsSkipped,
  };
}
