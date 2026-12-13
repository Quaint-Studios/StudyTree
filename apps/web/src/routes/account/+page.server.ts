import { fail, type Cookies } from '@sveltejs/kit';
import {
  hasRole,
  isAgeBand,
  isLearnLayout,
  type AgeBand,
  type LearnLayout,
} from '#lib/domain/auth/index.ts';
import {
  ADULT_ONLY_ROLES_MESSAGE,
  parseAccountRolesForm,
  parseLearnLayoutForm,
} from '#lib/server/auth/form-validation.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { getLearnerProfile, updateLearnerLayout } from '#lib/server/auth/profile.ts';
import { getUserRoles, grantRole, revokeRole } from '#lib/server/auth/roles.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { tenantDbRouter, type TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import type { Actions, PageServerLoad } from './$types';

export const _LEARN_LAYOUT_COOKIE = 'st_learn_layout';

export interface AccountDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: TenantDbRouter;
}

const defaultAccountDeps: AccountDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
};

export function _createAccountLoad(deps: AccountDeps = defaultAccountDeps) {
  return async (event: GuardEvent & { cookies: Cookies }) => {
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

export const load: PageServerLoad = _createAccountLoad();

export const actions: Actions = {
  updateRoles: _createAccountUpdateRolesAction(),
  updateLayout: _createAccountUpdateLayoutAction(),
};
