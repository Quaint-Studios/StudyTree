import { and, count, eq, inArray, or, sql } from 'drizzle-orm';
import {
  hasRole,
  isRole,
  normalizeRoles,
  validateRoleMutation,
  type Role,
  type RoleMutationErrorCode,
} from '#lib/domain/auth/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  account,
  controlSetting,
  feedbackMessage,
  feedbackThread,
  parentalConsent,
  roleAuditLog,
  session,
  user,
  userActivity,
  userProfile,
  userRole,
  userTenant,
  verification,
} from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

export const GDPR_REDACTED_EMAIL = '[deleted]';
export const GDPR_REDACTED_NAME = '[deleted]';
export const GDPR_REDACTED_ACTOR_LABEL = '[deleted]';
export const GDPR_REDACTED_REASON: string | null = null;

export const SYSTEM_SEED_ACTOR_LABEL = 'System seed';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

type ControlQueryExecutor = Pick<ControlDb, 'select' | 'insert' | 'update' | 'delete'>;

export interface RoleMutationInput {
  readonly targetUserId: string;
  readonly role: Role;
  readonly actorUserId?: string | null;
  readonly actorLabel: string;
  readonly reason?: string | null;
}

export type RoleMutationError = RoleMutationErrorCode | 'USER_NOT_FOUND' | 'ACCOUNT_DELETING';

export type RoleMutationResult =
  | {
      readonly ok: true;
      readonly changed: boolean;
      readonly roles: readonly Role[];
    }
  | {
      readonly ok: false;
      readonly code: RoleMutationError;
      readonly message: string;
    };

export type PromoteAdminResult =
  | {
      readonly ok: true;
      readonly userId: string;
      readonly email: string;
      readonly grantedRoles: readonly Role[];
      readonly roles: readonly Role[];
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_EMAIL' | 'USER_NOT_FOUND';
      readonly message: string;
    };

export type EraseUserAccountResult =
  | {
      readonly ok: true;
      readonly userId: string;
      readonly tenantDropped: boolean;
    }
  | {
      readonly ok: false;
      readonly code: 'USER_NOT_FOUND' | 'LAST_ADMIN_PROTECTED';
      readonly message: string;
    };

async function readUserRoles(db: ControlQueryExecutor, userId: string): Promise<readonly Role[]> {
  const rows = await db
    .select({ role: userRole.role })
    .from(userRole)
    .where(eq(userRole.userId, userId));
  return normalizeRoles(rows.map((row) => row.role));
}

async function readActiveAdminCount(db: ControlQueryExecutor): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(userRole)
    .where(eq(userRole.role, 'admin'));
  return Number(row?.total ?? 0);
}

async function resolveActorRoles(
  db: ControlQueryExecutor,
  actorUserId: string | null | undefined,
): Promise<readonly Role[]> {
  if (actorUserId === null || actorUserId === undefined) {
    return ['admin'];
  }
  const trimmed = actorUserId.trim();
  if (trimmed.length === 0) {
    return [];
  }
  return readUserRoles(db, trimmed);
}

export async function getUserRoles(db: ControlDb, userId: string): Promise<readonly Role[]> {
  return readUserRoles(db, userId);
}

export async function countActiveAdmins(db: ControlDb): Promise<number> {
  return readActiveAdminCount(db);
}

export async function grantRole(
  db: ControlDb,
  input: RoleMutationInput,
): Promise<RoleMutationResult> {
  if (!isRole(input.role)) {
    return {
      ok: false,
      code: 'INVALID_ROLE',
      message: 'Unknown target role.',
    };
  }

  return db.transaction(async (tx) => {
    const [targetUser] = await tx
      .select({ id: user.id, email: user.email, name: user.name })
      .from(user)
      .where(eq(user.id, input.targetUserId))
      .limit(1);

    if (!targetUser) {
      return {
        ok: false,
        code: 'USER_NOT_FOUND',
        message: 'Target user not found.',
      };
    }

    const normalizedActorId =
      input.actorUserId === null || input.actorUserId === undefined
        ? null
        : input.actorUserId.trim();
    const actorRoles = await resolveActorRoles(tx, input.actorUserId);

    const isSelfTarget =
      normalizedActorId !== null &&
      normalizedActorId.length > 0 &&
      normalizedActorId === targetUser.id;

    const decision = validateRoleMutation({
      action: 'grant',
      actorRoles,
      targetRole: input.role,
      isSelfTarget,
    });

    if (!decision.ok) {
      return decision;
    }

    if (input.role === 'admin') {
      const [tenantRow] = await tx
        .select({ status: userTenant.status })
        .from(userTenant)
        .where(eq(userTenant.userId, targetUser.id))
        .limit(1);
      if (tenantRow?.status === 'deleting') {
        return {
          ok: false,
          code: 'ACCOUNT_DELETING',
          message: 'Cannot grant administrator access while this account is being deleted.',
        };
      }
    }

    const inserted = await tx
      .insert(userRole)
      .values({
        userId: targetUser.id,
        role: input.role,
        grantedBy: normalizedActorId,
      })
      .onConflictDoNothing({ target: [userRole.userId, userRole.role] })
      .returning({ role: userRole.role });

    if (inserted.length > 0) {
      await tx.insert(roleAuditLog).values({
        id: createEntityId('roleAudit'),
        targetUserId: targetUser.id,
        targetEmail: targetUser.email,
        targetName: targetUser.name,
        action: 'granted',
        role: input.role,
        actorUserId: normalizedActorId,
        actorLabel: input.actorLabel,
        reason: input.reason ?? null,
        piiScrubbed: false,
        actorPiiScrubbed: false,
      });
    }

    const roles = await readUserRoles(tx, targetUser.id);
    return {
      ok: true,
      changed: inserted.length > 0,
      roles,
    };
  });
}

export async function revokeRole(
  db: ControlDb,
  input: RoleMutationInput,
): Promise<RoleMutationResult> {
  if (!isRole(input.role)) {
    return {
      ok: false,
      code: 'INVALID_ROLE',
      message: 'Unknown target role.',
    };
  }

  return db.transaction(async (tx) => {
    const [targetUser] = await tx
      .select({ id: user.id, email: user.email, name: user.name })
      .from(user)
      .where(eq(user.id, input.targetUserId))
      .limit(1);

    if (!targetUser) {
      return {
        ok: false,
        code: 'USER_NOT_FOUND',
        message: 'Target user not found.',
      };
    }

    const normalizedActorId =
      input.actorUserId === null || input.actorUserId === undefined
        ? null
        : input.actorUserId.trim();
    const actorRoles = await resolveActorRoles(tx, input.actorUserId);
    const targetRoles = await readUserRoles(tx, targetUser.id);
    const activeAdminCount = await readActiveAdminCount(tx);

    const targetHoldsRole = hasRole(targetRoles, input.role);
    const effectiveAdminCount =
      input.role === 'admin' && !targetHoldsRole ? activeAdminCount + 1 : activeAdminCount;

    const isSelfTarget =
      normalizedActorId !== null &&
      normalizedActorId.length > 0 &&
      normalizedActorId === targetUser.id;

    const decision = validateRoleMutation({
      action: 'revoke',
      actorRoles,
      targetRole: input.role,
      isSelfTarget,
      activeAdminCount: effectiveAdminCount,
    });

    if (!decision.ok) {
      return decision;
    }

    if (!targetHoldsRole) {
      return {
        ok: true,
        changed: false,
        roles: targetRoles,
      };
    }

    const deleted = await tx
      .delete(userRole)
      .where(and(eq(userRole.userId, targetUser.id), eq(userRole.role, input.role)))
      .returning({ role: userRole.role });

    if (deleted.length > 0) {
      await tx.insert(roleAuditLog).values({
        id: createEntityId('roleAudit'),
        targetUserId: targetUser.id,
        targetEmail: targetUser.email,
        targetName: targetUser.name,
        action: 'revoked',
        role: input.role,
        actorUserId: normalizedActorId,
        actorLabel: input.actorLabel,
        reason: input.reason ?? null,
        piiScrubbed: false,
        actorPiiScrubbed: false,
      });
    }

    const roles = await readUserRoles(tx, targetUser.id);
    return {
      ok: true,
      changed: deleted.length > 0,
      roles,
    };
  });
}

export async function promoteUserToAdminByEmail(
  db: ControlDb,
  email: string,
  options: { readonly reason?: string } = {},
): Promise<PromoteAdminResult> {
  if (typeof email !== 'string' || hasControlChars(email)) {
    return {
      ok: false,
      code: 'INVALID_EMAIL',
      message: 'A valid email address is required.',
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (
    normalizedEmail.length === 0 ||
    normalizedEmail.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(normalizedEmail)
  ) {
    return {
      ok: false,
      code: 'INVALID_EMAIL',
      message: 'A valid email address is required.',
    };
  }

  const auditReason = options.reason?.trim() || 'Local CLI admin bootstrap';

  return db.transaction(async (tx) => {
    const [targetUser] = await tx
      .select({ id: user.id, email: user.email, name: user.name })
      .from(user)
      .where(sql`lower(trim(${user.email})) = ${normalizedEmail}`)
      .limit(1);

    if (!targetUser) {
      return {
        ok: false,
        code: 'USER_NOT_FOUND',
        message: `No user found for email "${normalizedEmail}".`,
      };
    }

    const [tenantRow] = await tx
      .select({ status: userTenant.status })
      .from(userTenant)
      .where(eq(userTenant.userId, targetUser.id))
      .limit(1);
    if (tenantRow?.status === 'deleting') {
      return {
        ok: false,
        code: 'USER_NOT_FOUND',
        message: 'Cannot promote an account that is currently being deleted.',
      };
    }

    const rolesToEnsure: readonly Role[] = ['learner', 'admin'];
    const grantedRoles: Role[] = [];

    for (const role of rolesToEnsure) {
      const inserted = await tx
        .insert(userRole)
        .values({
          userId: targetUser.id,
          role,
          grantedBy: null,
        })
        .onConflictDoNothing({ target: [userRole.userId, userRole.role] })
        .returning({ role: userRole.role });

      if (inserted.length > 0) {
        grantedRoles.push(role);
        await tx.insert(roleAuditLog).values({
          id: createEntityId('roleAudit'),
          targetUserId: targetUser.id,
          targetEmail: targetUser.email,
          targetName: targetUser.name,
          action: 'granted',
          role,
          actorUserId: null,
          actorLabel: SYSTEM_SEED_ACTOR_LABEL,
          reason: auditReason,
          piiScrubbed: false,
          actorPiiScrubbed: false,
        });
      }
    }

    const roles = await readUserRoles(tx, targetUser.id);
    return {
      ok: true,
      userId: targetUser.id,
      email: targetUser.email,
      grantedRoles,
      roles,
    };
  });
}

/**
 * Executes right-to-erasure for a user account:
 * - Atomically verifies last-admin safety inside a control-plane transaction before touching
 *   the isolated tenant database, preventing concurrent races from destroying a surviving admin's DB.
 * - Drops the user's isolated per-user Tenant DB and propagates any drop error without deleting
 *   control-plane state.
 * - Independently scrubs target PII and actor PII in role_audit_log without altering other users'
 *   target metadata or flipping target pii_scrubbed on actor-only updates.
 * - Explicitly nulls user_role.granted_by references and explicitly deletes all user-scoped
 *   Control Plane rows (session, account, user_role, user_tenant, user_profile, user_activity,
 *   parental_consent, feedback_message, feedback_thread, and verification) before deleting the
 *   user row, without relying on SQLite foreign-key cascades.
 */
export async function eraseUserAccount(
  db: ControlDb,
  tenantRouter: Pick<TenantDbRouter, 'dropTenantForUser'>,
  userId: string,
): Promise<EraseUserAccountResult> {
  type ReservedAdminRole = {
    readonly grantedAt: Date;
    readonly grantedBy: string | null;
  };

  type PreflightResult =
    | {
        readonly ok: true;
        readonly normalizedEmail: string;
        readonly reservedAdmin: ReservedAdminRole | null;
      }
    | {
        readonly ok: false;
        readonly code: 'USER_NOT_FOUND' | 'LAST_ADMIN_PROTECTED';
        readonly message: string;
      };

  const preflight: PreflightResult = await db.transaction(async (tx) => {
    const [existingUser] = await tx
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!existingUser) {
      return {
        ok: false,
        code: 'USER_NOT_FOUND',
        message: 'User not found.',
      };
    }

    const currentRoles = await readUserRoles(tx, userId);
    let reservedAdmin: ReservedAdminRole | null = null;

    if (hasRole(currentRoles, 'admin')) {
      const activeAdmins = await readActiveAdminCount(tx);
      if (activeAdmins <= 1) {
        return {
          ok: false,
          code: 'LAST_ADMIN_PROTECTED',
          message: 'Cannot erase the last active administrator account.',
        };
      }

      const [removedAdmin] = await tx
        .delete(userRole)
        .where(and(eq(userRole.userId, userId), eq(userRole.role, 'admin')))
        .returning({
          grantedAt: userRole.grantedAt,
          grantedBy: userRole.grantedBy,
        });

      if (removedAdmin) {
        reservedAdmin = {
          grantedAt: removedAdmin.grantedAt,
          grantedBy: removedAdmin.grantedBy,
        };
      }
    }

    return {
      ok: true,
      normalizedEmail: existingUser.email.trim().toLowerCase(),
      reservedAdmin,
    };
  });

  if (!preflight.ok) {
    return preflight;
  }

  let tenantDropped: boolean;
  try {
    tenantDropped = await tenantRouter.dropTenantForUser(userId);
  } catch (err) {
    if (preflight.reservedAdmin) {
      try {
        await db
          .insert(userRole)
          .values({
            userId,
            role: 'admin',
            grantedAt: preflight.reservedAdmin.grantedAt,
            grantedBy: preflight.reservedAdmin.grantedBy,
          })
          .onConflictDoNothing({ target: [userRole.userId, userRole.role] });
      } catch (restoreErr) {
        console.error(
          '[Roles] Failed restoring admin role with original grantedBy after tenant drop error:',
          sanitizeErrorForLog(restoreErr),
        );
        await db
          .insert(userRole)
          .values({
            userId,
            role: 'admin',
            grantedAt: preflight.reservedAdmin.grantedAt,
            grantedBy: null,
          })
          .onConflictDoNothing({ target: [userRole.userId, userRole.role] })
          .catch((fallbackErr) => {
            console.error(
              '[Roles] Fallback admin role restore failed after tenant drop error:',
              sanitizeErrorForLog(fallbackErr),
            );
          });
      }
    }
    throw err;
  }

  const normalizedUserEmail = preflight.normalizedEmail;

  return db.transaction(async (tx) => {
    const roles = await readUserRoles(tx, userId);
    if (hasRole(roles, 'admin')) {
      const activeAdmins = await readActiveAdminCount(tx);
      if (activeAdmins <= 1) {
        return {
          ok: false,
          code: 'LAST_ADMIN_PROTECTED',
          message: 'Cannot erase the last active administrator account.',
        };
      }
    }

    await tx
      .update(roleAuditLog)
      .set({
        targetUserId: null,
        targetEmail: GDPR_REDACTED_EMAIL,
        targetName: GDPR_REDACTED_NAME,
        reason: GDPR_REDACTED_REASON,
        piiScrubbed: true,
      })
      .where(
        or(
          eq(roleAuditLog.targetUserId, userId),
          sql`lower(trim(${roleAuditLog.targetEmail})) = ${normalizedUserEmail}`,
        ),
      );

    await tx
      .update(roleAuditLog)
      .set({
        actorUserId: null,
        actorLabel: GDPR_REDACTED_ACTOR_LABEL,
        actorPiiScrubbed: true,
      })
      .where(
        or(
          eq(roleAuditLog.actorUserId, userId),
          sql`lower(trim(${roleAuditLog.actorLabel})) = ${normalizedUserEmail}`,
        ),
      );

    await tx.update(userRole).set({ grantedBy: null }).where(eq(userRole.grantedBy, userId));
    await tx
      .update(feedbackMessage)
      .set({ senderUserId: null })
      .where(eq(feedbackMessage.senderUserId, userId));
    await tx
      .update(controlSetting)
      .set({ updatedBy: null })
      .where(eq(controlSetting.updatedBy, userId));

    const ownedFeedbackThreads = await tx
      .select({ id: feedbackThread.id })
      .from(feedbackThread)
      .where(eq(feedbackThread.userId, userId));
    if (ownedFeedbackThreads.length > 0) {
      await tx.delete(feedbackMessage).where(
        inArray(
          feedbackMessage.threadId,
          ownedFeedbackThreads.map((row) => row.id),
        ),
      );
    }
    await tx.delete(feedbackThread).where(eq(feedbackThread.userId, userId));

    await tx.delete(session).where(eq(session.userId, userId));
    await tx.delete(account).where(eq(account.userId, userId));
    await tx.delete(userRole).where(eq(userRole.userId, userId));
    await tx.delete(userTenant).where(eq(userTenant.userId, userId));
    await tx.delete(userProfile).where(eq(userProfile.userId, userId));
    await tx.delete(userActivity).where(eq(userActivity.userId, userId));
    await tx.delete(parentalConsent).where(eq(parentalConsent.userId, userId));
    await tx.delete(verification).where(
      or(
        sql`lower(trim(${verification.identifier})) = ${normalizedUserEmail}`,
        eq(verification.value, userId),
        sql`CASE
          WHEN json_valid(${verification.value}) = 1 THEN (
            (json_type(${verification.value}, '$.userId') = 'text' AND json_extract(${verification.value}, '$.userId') = ${userId})
            OR (json_type(${verification.value}, '$.user_id') = 'text' AND json_extract(${verification.value}, '$.user_id') = ${userId})
            OR (json_type(${verification.value}, '$.email') = 'text' AND lower(trim(json_extract(${verification.value}, '$.email'))) = ${normalizedUserEmail})
          )
          ELSE 0
        END = 1`,
      ),
    );

    await tx.delete(user).where(eq(user.id, userId));

    return {
      ok: true,
      userId,
      tenantDropped,
    };
  });
}
