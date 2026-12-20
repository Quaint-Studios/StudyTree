import { asc, desc, eq, inArray, or } from 'drizzle-orm';
import {
  isAgeBand,
  isLearnLayout,
  type AgeBand,
  type LearnLayout,
  type Role,
} from '#lib/domain/auth/index.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  type ChildProfileSummary,
  type FamilySettings,
  type ParentalConsentSummary,
} from '#lib/domain/family/index.ts';
import {
  FEEDBACK_TEAM_DISPLAY_NAME,
  REDACTED_MESSAGE_PLACEHOLDER,
  type FeedbackSenderRole,
  type FeedbackThreadStatus,
  type FeedbackTopic,
} from '#lib/domain/feedback/index.ts';
import type {
  LessonCompletionTier,
  LessonPracticeMode,
  LessonProgressStatus,
} from '#lib/domain/progress/index.ts';
import { getUserLastSignInAt } from '#lib/server/auth/activity.ts';
import {
  backfillUserProfileFromLegacy,
  getLearnerProfile,
  getUserProfile,
  type ControlUserProfile,
} from '#lib/server/auth/profile.ts';
import { getUserRoles } from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  feedbackMessage,
  feedbackThread,
  roleAuditLog,
  session,
  user,
  type RoleAuditAction,
} from '#lib/server/db/control/schema.ts';
import type { TenantDb, TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import {
  getFamilySettings,
  getParentalConsent,
  listChildProfiles,
} from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { listAllLessonProgress } from '#lib/server/progress/store.ts';

export const ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE =
  'Your account export is temporarily unavailable. Please try again shortly.';

/**
 * Signals that tenant-backed account data could not be completely read during export,
 * so callers must fail closed with HTTP 503 instead of returning an incomplete export.
 */
export class AccountExportUnavailableError extends Error {
  constructor(message: string = ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE) {
    super(message);
    this.name = 'AccountExportUnavailableError';
  }
}

export type ExportTenantRouter = Pick<TenantDbRouter, 'getTenantDb'> &
  Partial<Pick<TenantDbRouter, 'getExistingTenantDb'>>;

export interface UserDataExportDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: ExportTenantRouter;
}

export interface UserDataExportAccount {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly lastSignInAt: string | null;
}

export interface UserDataExportLearnerProfile {
  readonly ageBand: AgeBand | null;
  readonly learnLayout: LearnLayout;
  readonly termsAcceptedAt: string | null;
  readonly termsVersion: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UserDataExportLessonProgress {
  readonly profileId: string;
  readonly lessonId: string;
  readonly status: LessonProgressStatus;
  readonly sessionsCompleted: number;
  readonly bestTier: LessonCompletionTier;
  readonly lastTier: LessonCompletionTier;
  readonly lastMode: LessonPracticeMode;
  readonly lastCompletedAt: string;
  readonly updatedAt: string;
}

export interface UserDataExportSession {
  readonly id: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly expiresAt: string;
}

export interface UserDataExportAuditEntry {
  readonly id: string;
  readonly action: RoleAuditAction;
  readonly role: Role;
  readonly createdAt: string;
  readonly isTarget: boolean;
  readonly isActor: boolean;
}

export interface UserDataExportFeedbackMessage {
  readonly id: string;
  readonly senderRole: FeedbackSenderRole;
  readonly senderLabel: 'You' | typeof FEEDBACK_TEAM_DISPLAY_NAME;
  readonly body: string;
  readonly redacted: boolean;
  readonly createdAt: string;
}

export interface UserDataExportFeedbackThread {
  readonly id: string;
  readonly topic: FeedbackTopic;
  readonly status: FeedbackThreadStatus;
  readonly notifyByEmail: boolean;
  readonly notifyOptInAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly lastMessageAt: string;
  readonly closedAt: string | null;
  readonly messages: readonly UserDataExportFeedbackMessage[];
}

export interface UserDataExport {
  readonly exportedAt: string;
  readonly account: UserDataExportAccount;
  readonly roles: readonly Role[];
  readonly learnerProfile: UserDataExportLearnerProfile | null;
  readonly parentalConsent: ParentalConsentSummary;
  readonly familySettings: FamilySettings;
  readonly childProfiles: readonly ChildProfileSummary[];
  readonly lessonProgress: readonly UserDataExportLessonProgress[];
  readonly feedbackThreads: readonly UserDataExportFeedbackThread[];
  readonly sessions: readonly UserDataExportSession[];
  readonly auditLog: readonly UserDataExportAuditEntry[];
}

function formatProfileForExport(profile: ControlUserProfile): UserDataExportLearnerProfile {
  return {
    ageBand: profile.ageBand,
    learnLayout: profile.learnLayout,
    termsAcceptedAt: profile.termsAcceptedAt ? profile.termsAcceptedAt.toISOString() : null,
    termsVersion: profile.termsVersion,
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

/**
 * Builds a sanitized machine-readable export of a user's stored account, profile,
 * lesson progress, session, and audit records. Excludes credential hashes, session
 * bearer tokens, network metadata, unused fields, and any other user's personal information.
 * Does not provision a tenant database when none exists, and throws
 * AccountExportUnavailableError if opening or reading an existing tenant database fails.
 */
export async function buildUserDataExport(
  deps: UserDataExportDeps,
  userId: string,
  now: Date = new Date(),
): Promise<UserDataExport | null> {
  const [accountRow] = await deps.controlDb
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!accountRow) {
    return null;
  }

  const [
    controlProfile,
    lastSignInAt,
    roles,
    parentalConsentSummary,
    sessionRows,
    auditRows,
    feedbackThreadRows,
  ] = await Promise.all([
    getUserProfile(deps.controlDb, userId),
    getUserLastSignInAt(deps.controlDb, userId),
    getUserRoles(deps.controlDb, userId),
    getParentalConsent(deps.controlDb, userId),
    deps.controlDb
      .select({
        id: session.id,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        expiresAt: session.expiresAt,
      })
      .from(session)
      .where(eq(session.userId, userId))
      .orderBy(desc(session.createdAt), desc(session.id)),
    deps.controlDb
      .select({
        id: roleAuditLog.id,
        action: roleAuditLog.action,
        role: roleAuditLog.role,
        createdAt: roleAuditLog.createdAt,
        targetUserId: roleAuditLog.targetUserId,
        actorUserId: roleAuditLog.actorUserId,
      })
      .from(roleAuditLog)
      .where(or(eq(roleAuditLog.targetUserId, userId), eq(roleAuditLog.actorUserId, userId)))
      .orderBy(desc(roleAuditLog.createdAt), desc(roleAuditLog.id)),
    deps.controlDb
      .select({
        id: feedbackThread.id,
        topic: feedbackThread.topic,
        status: feedbackThread.status,
        notifyByEmail: feedbackThread.notifyByEmail,
        notifyOptInAt: feedbackThread.notifyOptInAt,
        createdAt: feedbackThread.createdAt,
        updatedAt: feedbackThread.updatedAt,
        lastMessageAt: feedbackThread.lastMessageAt,
        closedAt: feedbackThread.closedAt,
      })
      .from(feedbackThread)
      .where(eq(feedbackThread.userId, userId))
      .orderBy(desc(feedbackThread.createdAt), desc(feedbackThread.id)),
  ]);

  const feedbackMessagesByThread = new Map<string, UserDataExportFeedbackMessage[]>();
  if (feedbackThreadRows.length > 0) {
    const feedbackMessageRows = await deps.controlDb
      .select({
        id: feedbackMessage.id,
        threadId: feedbackMessage.threadId,
        senderRole: feedbackMessage.senderRole,
        body: feedbackMessage.body,
        redactedAt: feedbackMessage.redactedAt,
        createdAt: feedbackMessage.createdAt,
      })
      .from(feedbackMessage)
      .where(
        inArray(
          feedbackMessage.threadId,
          feedbackThreadRows.map((row) => row.id),
        ),
      )
      .orderBy(asc(feedbackMessage.createdAt), asc(feedbackMessage.id));

    for (const row of feedbackMessageRows) {
      const redacted = row.redactedAt !== null;
      const mapped: UserDataExportFeedbackMessage = {
        id: row.id,
        senderRole: row.senderRole,
        senderLabel: row.senderRole === 'admin' ? FEEDBACK_TEAM_DISPLAY_NAME : 'You',
        body: redacted ? REDACTED_MESSAGE_PLACEHOLDER : row.body,
        redacted,
        createdAt: row.createdAt.toISOString(),
      };
      const existing = feedbackMessagesByThread.get(row.threadId);
      if (existing) {
        existing.push(mapped);
      } else {
        feedbackMessagesByThread.set(row.threadId, [mapped]);
      }
    }
  }

  const lookupExistingTenantDb =
    typeof deps.tenantRouter.getExistingTenantDb === 'function'
      ? deps.tenantRouter.getExistingTenantDb
      : deps.tenantRouter.getTenantDb;

  let tenantDb: TenantDb | null;
  try {
    tenantDb = await lookupExistingTenantDb(userId);
  } catch (err) {
    console.warn('[AccountExport] Failed opening tenant DB for export:', sanitizeErrorForLog(err));
    throw new AccountExportUnavailableError();
  }

  let resolvedProfile: ControlUserProfile | null = controlProfile;
  let lessonProgressExport: readonly UserDataExportLessonProgress[] = [];
  let familySettingsExport: FamilySettings = { ...DEFAULT_FAMILY_SETTINGS };
  let childProfilesExport: readonly ChildProfileSummary[] = [];

  if (tenantDb) {
    const needsLegacyProfile =
      !controlProfile ||
      (controlProfile.ageBand === null && controlProfile.termsAcceptedAt === null);

    const [profileResult, progressResult, settingsResult, childrenResult] =
      await Promise.allSettled([
        needsLegacyProfile ? getLearnerProfile(tenantDb, userId) : Promise.resolve(null),
        listAllLessonProgress(tenantDb),
        getFamilySettings(tenantDb, userId),
        listChildProfiles(tenantDb),
      ]);

    let tenantReadFailed = false;
    if (profileResult.status === 'rejected') {
      tenantReadFailed = true;
      console.warn(
        '[AccountExport] Failed loading learner profile from tenant DB:',
        sanitizeErrorForLog(profileResult.reason),
      );
    }
    if (progressResult.status === 'rejected') {
      tenantReadFailed = true;
      console.warn(
        '[AccountExport] Failed loading lesson progress from tenant DB:',
        sanitizeErrorForLog(progressResult.reason),
      );
    }
    if (settingsResult.status === 'rejected') {
      tenantReadFailed = true;
      console.warn(
        '[AccountExport] Failed loading family settings from tenant DB:',
        sanitizeErrorForLog(settingsResult.reason),
      );
    }
    if (childrenResult.status === 'rejected') {
      tenantReadFailed = true;
      console.warn(
        '[AccountExport] Failed loading child profiles from tenant DB:',
        sanitizeErrorForLog(childrenResult.reason),
      );
    }

    if (tenantReadFailed) {
      throw new AccountExportUnavailableError();
    }

    const legacyProfile = profileResult.status === 'fulfilled' ? profileResult.value : null;
    if (needsLegacyProfile && legacyProfile) {
      try {
        resolvedProfile = await backfillUserProfileFromLegacy(
          deps.controlDb,
          userId,
          legacyProfile,
        );
      } catch (err) {
        console.warn(
          '[AccountExport] Failed backfilling Control DB profile during export:',
          sanitizeErrorForLog(err),
        );
        resolvedProfile = {
          userId,
          ageBand: isAgeBand(legacyProfile.ageBand) ? legacyProfile.ageBand : null,
          learnLayout: isLearnLayout(legacyProfile.learnLayout)
            ? legacyProfile.learnLayout
            : 'default',
          termsAcceptedAt: null,
          termsVersion: null,
          createdAt: legacyProfile.createdAt,
          updatedAt: legacyProfile.updatedAt,
        };
      }
    }

    lessonProgressExport = progressResult.status === 'fulfilled' ? progressResult.value : [];
    familySettingsExport =
      settingsResult.status === 'fulfilled' ? settingsResult.value : { ...DEFAULT_FAMILY_SETTINGS };
    childProfilesExport = childrenResult.status === 'fulfilled' ? childrenResult.value : [];
  }

  const learnerProfileExport: UserDataExportLearnerProfile | null = resolvedProfile
    ? formatProfileForExport(resolvedProfile)
    : null;

  return {
    exportedAt: now.toISOString(),
    account: {
      id: accountRow.id,
      name: accountRow.name,
      email: accountRow.email,
      emailVerified: accountRow.emailVerified,
      createdAt: accountRow.createdAt.toISOString(),
      updatedAt: accountRow.updatedAt.toISOString(),
      lastSignInAt: lastSignInAt ? lastSignInAt.toISOString() : null,
    },
    roles,
    learnerProfile: learnerProfileExport,
    parentalConsent: parentalConsentSummary,
    familySettings: familySettingsExport,
    childProfiles: childProfilesExport,
    lessonProgress: lessonProgressExport,
    feedbackThreads: feedbackThreadRows.map((row) => ({
      id: row.id,
      topic: row.topic,
      status: row.status,
      notifyByEmail: row.notifyByEmail,
      notifyOptInAt: row.notifyOptInAt ? row.notifyOptInAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      lastMessageAt: row.lastMessageAt.toISOString(),
      closedAt: row.closedAt ? row.closedAt.toISOString() : null,
      messages: feedbackMessagesByThread.get(row.id) ?? [],
    })),
    sessions: sessionRows.map((row) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
    })),
    auditLog: auditRows.map((row) => ({
      id: row.id,
      action: row.action,
      role: row.role,
      createdAt: row.createdAt.toISOString(),
      isTarget: row.targetUserId === userId,
      isActor: row.actorUserId === userId,
    })),
  };
}
