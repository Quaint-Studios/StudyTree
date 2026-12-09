import { and, count, eq, sql } from 'drizzle-orm';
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
import { roleAuditLog, user, userRole, verification } from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';

export const GDPR_REDACTED_EMAIL = 'deleted-account';
export const GDPR_REDACTED_NAME = 'Deleted Account';
export const GDPR_REDACTED_ACTOR_LABEL = 'deleted-admin';
export const GDPR_REDACTED_REASON = 'Redacted upon account erasure';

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

export type RoleMutationError = RoleMutationErrorCode | 'USER_NOT_FOUND';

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
 * Executes GDPR right-to-erasure for a user account:
 * 1. Blocks erasing the last active administrator before touching tenant data.
 * 2. Drops the user's isolated per-user Tenant DB.
 * 3. Irreversibly scrubs both target PII and actor PII in role_audit_log without harming
 *    other users' target metadata.
 * 4. Deletes the Control Plane user row, cascading session, account, user_role, and user_tenant.
 */
export async function eraseUserAccount(
  db: ControlDb,
  tenantRouter: Pick<TenantDbRouter, 'dropTenantForUser'>,
  userId: string,
): Promise<EraseUserAccountResult> {
  const [existingUser] = await db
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

  const normalizedUserEmail = existingUser.email.trim().toLowerCase();

  const currentRoles = await readUserRoles(db, userId);
  if (hasRole(currentRoles, 'admin')) {
    const activeAdmins = await readActiveAdminCount(db);
    if (activeAdmins <= 1) {
      return {
        ok: false,
        code: 'LAST_ADMIN_PROTECTED',
        message: 'Cannot erase the last active administrator account.',
      };
    }
  }

  const tenantDropped = await tenantRouter.dropTenantForUser(userId);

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
      .where(eq(roleAuditLog.targetUserId, userId));

    await tx
      .update(roleAuditLog)
      .set({
        actorUserId: null,
        actorLabel: GDPR_REDACTED_ACTOR_LABEL,
      })
      .where(eq(roleAuditLog.actorUserId, userId));

    await tx
      .delete(verification)
      .where(sql`lower(trim(${verification.identifier})) = ${normalizedUserEmail}`);

    await tx.delete(user).where(eq(user.id, userId));

    return {
      ok: true,
      userId,
      tenantDropped,
    };
  });
}
