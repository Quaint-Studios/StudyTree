import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { verifyPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import {
  hasRole,
  isAgeBand,
  isLearnLayout,
  type AgeBand,
  type LearnLayout,
  type Role,
} from '#lib/domain/auth/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import { getUserLastSignInAt } from '#lib/server/auth/activity.ts';
import {
  ADULT_ONLY_ROLES_MESSAGE,
  MAX_PASSWORD_LENGTH,
  parseAccountRolesForm,
  parseLearnLayoutForm,
} from '#lib/server/auth/form-validation.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { getLearnerProfile, updateLearnerLayout } from '#lib/server/auth/profile.ts';
import { eraseUserAccount, getUserRoles, grantRole, revokeRole } from '#lib/server/auth/roles.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { account } from '#lib/server/db/control/schema.ts';
import { tenantDbRouter, type TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import type { Actions, PageServerLoad } from './$types';

export const _LEARN_LAYOUT_COOKIE = 'st_learn_layout';

const SESSION_COOKIE_NAMES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
] as const;

export interface AccountDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: TenantDbRouter;
  readonly signOut?: (headers: Headers) => Promise<unknown>;
  readonly verifyPassword?: (input: { hash: string; password: string }) => Promise<boolean>;
}

const defaultAccountDeps: AccountDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
  signOut: (headers) => auth.api.signOut({ headers }),
  verifyPassword,
};

export interface AccountPageData {
  readonly account: {
    readonly name: string;
    readonly email: string;
  };
  readonly roles: readonly Role[];
  readonly isAdmin: boolean;
  readonly learnLayout: LearnLayout;
  readonly ageBand: AgeBand | null;
  readonly isAdult: boolean;
  readonly lastSignInAt?: string | null;
}

export function _createAccountLoad(deps: AccountDeps = defaultAccountDeps) {
  return async (event: GuardEvent & { cookies: Cookies }): Promise<AccountPageData> => {
    const { user, roles } = requireUser(event);
    const cookieLayout = event.cookies.get(_LEARN_LAYOUT_COOKIE);
    let learnLayout: LearnLayout = isLearnLayout(cookieLayout) ? cookieLayout : 'default';
    let ageBand: AgeBand | null = null;

    try {
      const tenantDb = await deps.tenantRouter.getTenantDb(user.id);
      const profile = await getLearnerProfile(tenantDb, user.id);
      if (profile) {
        if (isLearnLayout(profile.learnLayout)) {
          learnLayout = profile.learnLayout;
        }
        if (isAgeBand(profile.ageBand)) {
          ageBand = profile.ageBand;
        }
      }
    } catch {
      // Fall back safely to cookie or default layout and fail closed on age band.
    }

    let lastSignInAt: string | null = null;
    try {
      const recorded = await getUserLastSignInAt(deps.controlDb, user.id);
      lastSignInAt = recorded ? recorded.toISOString() : null;
    } catch {
      // Omit last sign-in timestamp if control plane activity query fails.
    }

    return {
      account: {
        name: user.name,
        email: user.email,
      },
      roles,
      isAdmin: hasRole(roles, 'admin'),
      learnLayout,
      ageBand,
      isAdult: ageBand === '18_plus',
      lastSignInAt,
    };
  };
}

export function _createAccountUpdateRolesAction(deps: AccountDeps = defaultAccountDeps) {
  return async (event: GuardEvent & { request: Request }) => {
    const { user } = requireUser(event);
    const formData = await event.request.formData();
    const parsed = parseAccountRolesForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        roleError: parsed.message,
      });
    }

    let ageBand: AgeBand | null = null;
    try {
      const tenantDb = await deps.tenantRouter.getTenantDb(user.id);
      const profile = await getLearnerProfile(tenantDb, user.id);
      if (profile && isAgeBand(profile.ageBand)) {
        ageBand = profile.ageBand;
      }
    } catch (err) {
      console.warn(
        '[Account] Failed loading learner profile for role update:',
        sanitizeErrorForLog(err),
      );
    }

    if ((parsed.data.parent || parsed.data.instructor) && ageBand !== '18_plus') {
      return fail(400, {
        roleError: ADULT_ONLY_ROLES_MESSAGE,
      });
    }

    const currentRoles = await getUserRoles(deps.controlDb, user.id);

    if (parsed.data.parent && !hasRole(currentRoles, 'parent')) {
      await grantRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'parent',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
    } else if (!parsed.data.parent && hasRole(currentRoles, 'parent')) {
      await revokeRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'parent',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
    }

    if (parsed.data.instructor && !hasRole(currentRoles, 'instructor')) {
      await grantRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'instructor',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
    } else if (!parsed.data.instructor && hasRole(currentRoles, 'instructor')) {
      await revokeRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'instructor',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
    }

    return {
      rolesSaved: true,
      roleMessage: 'Role settings updated.',
    };
  };
}

export function _createAccountUpdateLayoutAction(deps: AccountDeps = defaultAccountDeps) {
  return async (event: GuardEvent & { request: Request; cookies: Cookies }) => {
    const { user } = requireUser(event);
    const formData = await event.request.formData();
    const parsed = parseLearnLayoutForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, { layoutError: parsed.message });
    }

    event.cookies.set(_LEARN_LAYOUT_COOKIE, parsed.layout, {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 365,
    });

    try {
      const tenantDb = await deps.tenantRouter.getTenantDb(user.id);
      await updateLearnerLayout(tenantDb, user.id, parsed.layout);
    } catch (err) {
      console.warn('[Account] Failed syncing learnLayout to tenant DB:', sanitizeErrorForLog(err));
    }

    return {
      layoutSaved: true,
      learnLayout: parsed.layout,
    };
  };
}

export function _createAccountDeleteAction(deps: AccountDeps = defaultAccountDeps) {
  return async (event: GuardEvent & { request: Request; cookies: Cookies }) => {
    const { user } = requireUser(event);
    const formData = await event.request.formData();
    const rawPassword = formData.get('password');

    if (typeof rawPassword !== 'string' || rawPassword.length === 0) {
      return fail(400, {
        deleteError: 'Please enter your current password to confirm account deletion.',
      });
    }

    if (rawPassword.length > MAX_PASSWORD_LENGTH || rawPassword.includes('\0')) {
      return fail(400, {
        deleteError: 'Incorrect password. Your account was not deleted.',
      });
    }

    const [credentialAccount] = await deps.controlDb
      .select({ password: account.password })
      .from(account)
      .where(and(eq(account.userId, user.id), eq(account.providerId, 'credential')))
      .limit(1);

    if (!credentialAccount?.password) {
      return fail(400, {
        deleteError: 'Incorrect password. Your account was not deleted.',
      });
    }

    const verify = deps.verifyPassword ?? verifyPassword;
    let passwordValid: boolean;
    try {
      passwordValid = await verify({
        hash: credentialAccount.password,
        password: rawPassword,
      });
    } catch {
      passwordValid = false;
    }

    if (!passwordValid) {
      return fail(400, {
        deleteError: 'Incorrect password. Your account was not deleted.',
      });
    }

    let eraseResult;
    try {
      eraseResult = await eraseUserAccount(deps.controlDb, deps.tenantRouter, user.id);
    } catch (err) {
      console.error('[Account] Account erasure failed:', sanitizeErrorForLog(err));
      return fail(500, {
        deleteError:
          'We could not complete account deletion right now. Please try again or contact privacy@studytree.org.',
      });
    }

    if (!eraseResult.ok) {
      if (eraseResult.code === 'LAST_ADMIN_PROTECTED') {
        return fail(400, {
          deleteError: 'Promote another administrator before deleting the last admin account.',
        });
      }
      return fail(404, {
        deleteError: 'Account could not be found.',
      });
    }

    const signOut = deps.signOut ?? ((headers: Headers) => auth.api.signOut({ headers }));
    try {
      await signOut(event.request.headers);
    } catch {
      // Session row is already removed by cascade; clear session cookies explicitly below.
    }

    for (const cookieName of SESSION_COOKIE_NAMES) {
      event.cookies.delete(cookieName, { path: '/' });
    }

    redirect(303, '/?accountDeleted=1');
  };
}

export const load: PageServerLoad = _createAccountLoad();

export const actions: Actions = {
  updateRoles: _createAccountUpdateRolesAction(),
  updateLayout: _createAccountUpdateLayoutAction(),
  deleteAccount: _createAccountDeleteAction(),
};
