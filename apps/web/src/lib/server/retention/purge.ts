import { and, asc, eq, gt, inArray, isNotNull, isNull, lt, lte, notExists, sql } from 'drizzle-orm';
import { FEEDBACK_RETENTION_DAYS } from '#lib/domain/feedback/index.ts';
import {
  GDPR_REDACTED_ACTOR_LABEL,
  GDPR_REDACTED_EMAIL,
  GDPR_REDACTED_NAME,
  GDPR_REDACTED_REASON,
  eraseUserAccount,
} from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  feedbackMessage,
  feedbackThread,
  parentalConsent,
  rateLimitBucket,
  roleAuditLog,
  session,
  user,
  userActivity,
  userRole,
  userTenant,
  verification,
} from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_APP_ORIGIN = 'https://studytree.org';

export const SESSION_RETENTION_GRACE_MS = 7 * DAY_MS;
export const VERIFICATION_RETENTION_GRACE_MS = DAY_MS;
export const AUDIT_PII_RETENTION_MS = 365 * DAY_MS;
export const ABANDONED_UNVERIFIED_MAX_AGE_DAYS = 14;
export const ABANDONED_UNVERIFIED_RETENTION_MS = ABANDONED_UNVERIFIED_MAX_AGE_DAYS * DAY_MS;
export const ABANDONED_UNVERIFIED_BATCH_LIMIT = 25;
export const INACTIVE_ACCOUNT_RETENTION_MS = 730 * DAY_MS;
export const DORMANT_PURGE_BATCH_LIMIT = 25;
export const FEEDBACK_RETENTION_MS = FEEDBACK_RETENTION_DAYS * DAY_MS;
export const FEEDBACK_PURGE_BATCH_LIMIT = 100;

const ELEVATED_ROLES = ['admin', 'reviewer', 'moderator'] as const;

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
  readonly abandonedUnverifiedPurged: number;
  readonly dormantAccountsDeleted: number;
  readonly dormantAdminsSkipped: number;
  readonly erasureErrors: number;
  readonly expiredParentalConsentsDeleted: number;
  readonly parentalConsentFollowUpsSent: number;
  readonly feedbackThreadsDeleted: number;
  readonly feedbackMessagesDeleted: number;
}

export interface FeedbackRetentionPurgeResult {
  readonly threadsDeleted: number;
  readonly messagesDeleted: number;
}

/**
 * Purges up to 100 unpreserved feedback threads inactive for more than 365 days,
 * explicitly deleting their messages before deleting the thread rows.
 * Preserved threads remain exempt from automated purging.
 */
export async function purgeExpiredFeedbackThreads(
  db: ControlDb,
  now: Date = new Date(),
): Promise<FeedbackRetentionPurgeResult> {
  const cutoff = new Date(now.getTime() - FEEDBACK_RETENTION_MS);
  const expiredThreads = await db
    .select({ id: feedbackThread.id })
    .from(feedbackThread)
    .where(and(eq(feedbackThread.preserved, false), lt(feedbackThread.lastMessageAt, cutoff)))
    .orderBy(asc(feedbackThread.lastMessageAt), asc(feedbackThread.id))
    .limit(FEEDBACK_PURGE_BATCH_LIMIT);

  if (expiredThreads.length === 0) {
    return {
      threadsDeleted: 0,
      messagesDeleted: 0,
    };
  }

  const expiredIds = expiredThreads.map((row) => row.id);
  const deleted = await db.transaction(async (tx) => {
    const deletedMessages = await tx
      .delete(feedbackMessage)
      .where(inArray(feedbackMessage.threadId, expiredIds))
      .returning({ id: feedbackMessage.id });
    const deletedThreads = await tx
      .delete(feedbackThread)
      .where(inArray(feedbackThread.id, expiredIds))
      .returning({ id: feedbackThread.id });
    return {
      threadsDeleted: deletedThreads.length,
      messagesDeleted: deletedMessages.length,
    };
  });

  return {
    threadsDeleted: deleted.threadsDeleted,
    messagesDeleted: deleted.messagesDeleted,
  };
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
 * - Dispatches due delayed confirmatory parental consent follow-up emails using atomic claim-first
 *   before running account erasure so transient errors never starve time-sensitive notices.
 * - Silently erases bounded batches of abandoned unverified accounts past 14 days of inactivity
 *   when they have no isolated tenant database, feedback thread, parental consent record, active
 *   session, or elevated role, without sending any email to unverified addresses.
 * - Erases bounded batches of dormant user accounts past the inactivity threshold while isolating
 *   per-account failures and skipping the sole active admin.
 * - Purges expired unpreserved feedback threads past the 365-day retention threshold.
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
  const abandonedUnverifiedCutoffMs = nowMs - ABANDONED_UNVERIFIED_RETENTION_MS;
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

  let parentalConsentFollowUpsSent = 0;

  if (deps.sendParentalConsentFollowUp) {
    const familyUrl = resolveFamilyUrl(deps.appOrigin);
    const dueFollowUps = await deps.controlDb
      .select({
        userId: parentalConsent.userId,
        email: user.email,
        displayName: user.name,
        updatedAt: parentalConsent.updatedAt,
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
      const claimed = await deps.controlDb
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
        )
        .returning({ userId: parentalConsent.userId });

      if (claimed.length === 0) {
        continue;
      }

      try {
        await deps.sendParentalConsentFollowUp({
          userId: candidate.userId,
          email: candidate.email,
          displayName: candidate.displayName,
          familyUrl,
        });
        parentalConsentFollowUpsSent += 1;
      } catch (err) {
        console.warn(
          '[RetentionPurge] Parental consent follow-up email failed:',
          sanitizeErrorForLog(err),
        );
        await deps.controlDb
          .update(parentalConsent)
          .set({
            followUpSentAt: null,
            updatedAt: candidate.updatedAt,
          })
          .where(
            and(
              eq(parentalConsent.userId, candidate.userId),
              eq(parentalConsent.status, 'active'),
              eq(parentalConsent.followUpSentAt, now),
            ),
          )
          .catch((rollbackErr) => {
            console.error(
              '[RetentionPurge] Failed rolling back parental consent follow-up claim:',
              sanitizeErrorForLog(rollbackErr),
            );
          });
      }
    }
  }

  let abandonedUnverifiedPurged = 0;
  let dormantAccountsDeleted = 0;
  let dormantAdminsSkipped = 0;
  let erasureErrors = 0;

  const abandonedUnverifiedCandidates = await deps.controlDb
    .select({
      id: user.id,
      createdAt: user.createdAt,
      lastSignInAt: userActivity.lastSignInAt,
    })
    .from(user)
    .leftJoin(userActivity, eq(userActivity.userId, user.id))
    .where(
      and(
        eq(user.emailVerified, false),
        notExists(
          deps.controlDb
            .select({ one: sql`1` })
            .from(userTenant)
            .where(eq(userTenant.userId, user.id)),
        ),
        notExists(
          deps.controlDb
            .select({ one: sql`1` })
            .from(feedbackThread)
            .where(eq(feedbackThread.userId, user.id)),
        ),
        notExists(
          deps.controlDb
            .select({ one: sql`1` })
            .from(parentalConsent)
            .where(eq(parentalConsent.userId, user.id)),
        ),
        notExists(
          deps.controlDb
            .select({ one: sql`1` })
            .from(userRole)
            .where(and(eq(userRole.userId, user.id), inArray(userRole.role, ELEVATED_ROLES))),
        ),
        sql`coalesce(${userActivity.lastSignInAt}, ${user.createdAt}) < ${abandonedUnverifiedCutoffMs}`,
        notExists(
          deps.controlDb
            .select({ one: sql`1` })
            .from(session)
            .where(and(eq(session.userId, user.id), gt(session.expiresAt, now))),
        ),
      ),
    )
    .orderBy(asc(user.createdAt), asc(user.id))
    .limit(ABANDONED_UNVERIFIED_BATCH_LIMIT);

  for (const candidate of abandonedUnverifiedCandidates) {
    const effectiveLastActivityMs = (candidate.lastSignInAt ?? candidate.createdAt).getTime();
    if (effectiveLastActivityMs >= abandonedUnverifiedCutoffMs) {
      continue;
    }

    try {
      const result = await eraseUserAccount(deps.controlDb, deps.tenantRouter, candidate.id);
      if (result.ok) {
        abandonedUnverifiedPurged += 1;
      }
    } catch (err) {
      erasureErrors += 1;
      console.error(
        '[RetentionPurge] Abandoned unverified account erasure failed:',
        sanitizeErrorForLog(err),
      );
    }
  }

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
      .orderBy(asc(user.createdAt), asc(user.id))
      .limit(DORMANT_PURGE_BATCH_LIMIT);

    for (const candidate of dormantCandidates) {
      const effectiveLastActivityMs = (candidate.lastSignInAt ?? candidate.createdAt).getTime();
      if (effectiveLastActivityMs >= inactivityCutoffMs) {
        continue;
      }

      try {
        const result = await eraseUserAccount(deps.controlDb, deps.tenantRouter, candidate.id);
        if (result.ok) {
          dormantAccountsDeleted += 1;
        } else if (result.code === 'LAST_ADMIN_PROTECTED') {
          dormantAdminsSkipped += 1;
        }
      } catch (err) {
        erasureErrors += 1;
        console.error('[RetentionPurge] Dormant account erasure failed:', sanitizeErrorForLog(err));
      }
    }
  }

  const feedbackPurge = await purgeExpiredFeedbackThreads(deps.controlDb, now);

  return {
    sessionsDeleted: deletedSessions.length,
    verificationsDeleted: deletedVerifications.length,
    rateLimitBucketsDeleted: deletedRateLimitBuckets.length,
    auditTargetsScrubbed: scrubbedTargets.length,
    auditActorsScrubbed: scrubbedActors.length,
    abandonedUnverifiedPurged,
    dormantAccountsDeleted,
    dormantAdminsSkipped,
    erasureErrors,
    expiredParentalConsentsDeleted: deletedExpiredConsents.length,
    parentalConsentFollowUpsSent,
    feedbackThreadsDeleted: feedbackPurge.threadsDeleted,
    feedbackMessagesDeleted: feedbackPurge.messagesDeleted,
  };
}
