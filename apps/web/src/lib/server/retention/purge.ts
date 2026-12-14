import { and, asc, eq, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm';
import {
  GDPR_REDACTED_ACTOR_LABEL,
  GDPR_REDACTED_EMAIL,
  GDPR_REDACTED_NAME,
  GDPR_REDACTED_REASON,
  eraseUserAccount,
} from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  parentalConsent,
  rateLimitBucket,
  roleAuditLog,
  session,
  user,
  userActivity,
  verification,
} from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_APP_ORIGIN = 'https://studytree.org';

export const SESSION_RETENTION_GRACE_MS = 7 * DAY_MS;
export const VERIFICATION_RETENTION_GRACE_MS = DAY_MS;
export const AUDIT_PII_RETENTION_MS = 365 * DAY_MS;
export const INACTIVE_ACCOUNT_RETENTION_MS = 730 * DAY_MS;

export interface ParentalConsentFollowUpPayload {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly familyUrl: string;
}

export type SendParentalConsentFollowUpFn = (
  payload: ParentalConsentFollowUpPayload,
) => Promise<void>;

export interface RetentionPurgeDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: Pick<TenantDbRouter, 'dropTenantForUser'>;
  readonly sendParentalConsentFollowUp?: SendParentalConsentFollowUpFn;
  readonly appOrigin?: string;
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
  readonly expiredParentalConsentsDeleted: number;
  readonly parentalConsentFollowUpsSent: number;
}

function resolveFamilyUrl(rawOrigin: string | undefined): string {
  const trimmed = (rawOrigin ?? '').trim();
  if (trimmed.length > 0) {
    try {
      const parsed = new URL(trimmed);
      const isLocalHttp =
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
      if (parsed.protocol === 'https:' || isLocalHttp) {
        return `${parsed.origin}/family`;
      }
    } catch {
      // Fall back to canonical StudyTree origin when ORIGIN is malformed.
    }
  }
  return `${DEFAULT_APP_ORIGIN}/family`;
}

/**
 * Executes the scheduled retention purge across Control Plane and isolated Tenant databases:
 * - Removes expired session rows older than the post-expiry grace window.
 * - Removes expired verification tokens older than the post-expiry grace window.
 * - Removes expired rate-limit bucket windows.
 * - Removes unconfirmed pending parental consent requests past their 72-hour expiration.
 * - Independently scrubs target PII and actor PII from aged role_audit_log rows.
 * - Erases dormant user accounts past the inactivity threshold while skipping the sole active admin.
 * - Dispatches due delayed confirmatory parental consent follow-up emails when a sender is provided.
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

  const deletedExpiredConsents = await deps.controlDb
    .delete(parentalConsent)
    .where(
      and(
        eq(parentalConsent.status, 'pending'),
        isNotNull(parentalConsent.expiresAt),
        lt(parentalConsent.expiresAt, now),
      ),
    )
    .returning({ userId: parentalConsent.userId });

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

  let parentalConsentFollowUpsSent = 0;

  if (deps.sendParentalConsentFollowUp) {
    const familyUrl = resolveFamilyUrl(deps.appOrigin);
    const dueFollowUps = await deps.controlDb
      .select({
        userId: parentalConsent.userId,
        email: user.email,
        displayName: user.name,
      })
      .from(parentalConsent)
      .innerJoin(user, eq(user.id, parentalConsent.userId))
      .where(
        and(
          eq(parentalConsent.status, 'active'),
          isNull(parentalConsent.followUpSentAt),
          isNotNull(parentalConsent.followUpDueAt),
          lte(parentalConsent.followUpDueAt, now),
        ),
      )
      .orderBy(asc(parentalConsent.followUpDueAt), asc(parentalConsent.userId));

    for (const candidate of dueFollowUps) {
      try {
        await deps.sendParentalConsentFollowUp({
          userId: candidate.userId,
          email: candidate.email,
          displayName: candidate.displayName,
          familyUrl,
        });
        await deps.controlDb
          .update(parentalConsent)
          .set({
            followUpSentAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(parentalConsent.userId, candidate.userId),
              eq(parentalConsent.status, 'active'),
              isNull(parentalConsent.followUpSentAt),
            ),
          );
        parentalConsentFollowUpsSent += 1;
      } catch (err) {
        console.warn(
          '[RetentionPurge] Parental consent follow-up email failed:',
          sanitizeErrorForLog(err),
        );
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
    expiredParentalConsentsDeleted: deletedExpiredConsents.length,
    parentalConsentFollowUpsSent,
  };
}
