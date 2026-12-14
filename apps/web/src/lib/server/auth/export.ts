import { desc, eq, or } from 'drizzle-orm';
import type { AgeBand, LearnLayout, Role } from '#lib/domain/auth/index.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  type ChildProfileSummary,
  type FamilySettings,
  type ParentalConsentSummary,
} from '#lib/domain/family/index.ts';
import type {
  LessonCompletionTier,
  LessonPracticeMode,
  LessonProgressStatus,
} from '#lib/domain/progress/index.ts';
import { getUserLastSignInAt } from '#lib/server/auth/activity.ts';
import { getLearnerProfile } from '#lib/server/auth/profile.ts';
import { getUserRoles } from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  roleAuditLog,
  session,
  user,
  type RoleAuditAction,
} from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import {
  getFamilySettings,
  getParentalConsent,
  listChildProfiles,
} from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { listAllLessonProgress } from '#lib/server/progress/store.ts';

export interface UserDataExportDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: Pick<TenantDbRouter, 'getTenantDb'>;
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
  readonly ageBand: AgeBand;
  readonly learnLayout: LearnLayout;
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

export interface UserDataExport {
  readonly exportedAt: string;
  readonly account: UserDataExportAccount;
  readonly roles: readonly Role[];
  readonly learnerProfile: UserDataExportLearnerProfile | null;
  readonly parentalConsent: ParentalConsentSummary;
  readonly familySettings: FamilySettings;
  readonly childProfiles: readonly ChildProfileSummary[];
  readonly lessonProgress: readonly UserDataExportLessonProgress[];
  readonly sessions: readonly UserDataExportSession[];
  readonly auditLog: readonly UserDataExportAuditEntry[];
}

/**
 * Builds a sanitized machine-readable export of a user's stored account, profile,
 * lesson progress, session, and audit records. Excludes credential hashes, session
 * bearer tokens, network metadata, unused fields, and any other user's personal information.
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

  const [lastSignInAt, roles, parentalConsentSummary, sessionRows, auditRows] = await Promise.all([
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
  ]);

  let learnerProfileExport: UserDataExportLearnerProfile | null = null;
  let familySettingsExport: FamilySettings = { ...DEFAULT_FAMILY_SETTINGS };
  let childProfilesExport: readonly ChildProfileSummary[] = [];
  let lessonProgressExport: readonly UserDataExportLessonProgress[] = [];
  try {
    const tenantDb = await deps.tenantRouter.getTenantDb(userId);
    const [profileResult, progressResult, settingsResult, childrenResult] =
      await Promise.allSettled([
        getLearnerProfile(tenantDb, userId),
        listAllLessonProgress(tenantDb),
        getFamilySettings(tenantDb, userId),
        listChildProfiles(tenantDb),
      ]);
    if (profileResult.status === 'fulfilled') {
      const profile = profileResult.value;
      if (profile) {
        learnerProfileExport = {
          ageBand: profile.ageBand,
          learnLayout: profile.learnLayout,
          createdAt: profile.createdAt.toISOString(),
          updatedAt: profile.updatedAt.toISOString(),
        };
      }
    } else {
      console.warn(
        '[AccountExport] Failed loading learner profile from tenant DB:',
        sanitizeErrorForLog(profileResult.reason),
      );
    }
    if (progressResult.status === 'fulfilled') {
      lessonProgressExport = progressResult.value;
    } else {
      console.warn(
        '[AccountExport] Failed loading lesson progress from tenant DB:',
        sanitizeErrorForLog(progressResult.reason),
      );
    }
    if (settingsResult.status === 'fulfilled') {
      familySettingsExport = settingsResult.value;
    } else {
      console.warn(
        '[AccountExport] Failed loading family settings from tenant DB:',
        sanitizeErrorForLog(settingsResult.reason),
      );
    }
    if (childrenResult.status === 'fulfilled') {
      childProfilesExport = childrenResult.value;
    } else {
      console.warn(
        '[AccountExport] Failed loading child profiles from tenant DB:',
        sanitizeErrorForLog(childrenResult.reason),
      );
    }
  } catch (err) {
    console.warn(
      '[AccountExport] Failed loading tenant data from tenant DB:',
      sanitizeErrorForLog(err),
    );
  }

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
