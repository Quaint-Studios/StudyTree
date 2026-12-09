import { fail, type Cookies } from '@sveltejs/kit';
import { isLearnLayout, normalizeRoles, type LearnLayout } from '#lib/domain/auth/index.ts';
import { parseLearnLayoutForm } from '#lib/server/auth/form-validation.ts';
import { getLearnerProfile, upsertLearnerProfile } from '#lib/server/auth/profile.ts';
import { tenantDbRouter, type TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import type { Actions, PageServerLoad } from './$types';

export const _LEARN_LAYOUT_COOKIE = 'st_learn_layout';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export interface LearnDeps {
  readonly tenantRouter: TenantDbRouter;
}

const defaultLearnDeps: LearnDeps = {
  tenantRouter: tenantDbRouter,
};

export function _createLearnLoad(deps: LearnDeps = defaultLearnDeps) {
  return async ({
    locals,
    cookies,
  }: {
    locals: Pick<App.Locals, 'user' | 'roles'>;
    cookies: Pick<Cookies, 'get'>;
  }) => {
    const cookieLayout = cookies.get(_LEARN_LAYOUT_COOKIE);
    let initialLayout: LearnLayout = isLearnLayout(cookieLayout) ? cookieLayout : 'default';

    if (locals.user) {
      try {
        const tenantDb = await deps.tenantRouter.getTenantDb(locals.user.id);
        const profile = await getLearnerProfile(tenantDb, locals.user.id);
        if (profile && isLearnLayout(profile.learnLayout)) {
          initialLayout = profile.learnLayout;
        }
      } catch {
        // Fall back safely to cookie or canonical default when tenant DB is unavailable.
      }
    }

    return {
      user: locals.user
        ? {
            id: locals.user.id,
            name: locals.user.name,
            email: locals.user.email,
          }
        : null,
      roles: locals.user ? normalizeRoles(locals.roles ?? []) : [],
      initialLayout,
      learnLayout: initialLayout,
    };
  };
}

export function _createSetLayoutAction(deps: LearnDeps = defaultLearnDeps) {
  return async ({
    locals,
    request,
    cookies,
  }: {
    locals: Pick<App.Locals, 'user'>;
    request: Request;
    cookies: Pick<Cookies, 'set'>;
  }) => {
    const formData = await request.formData();
    const parsed = parseLearnLayoutForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        layoutError: parsed.message,
        learnLayout: 'default' as LearnLayout,
      });
    }

    cookies.set(_LEARN_LAYOUT_COOKIE, parsed.layout, {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      maxAge: ONE_YEAR_SECONDS,
    });

    if (locals.user) {
      try {
        const tenantDb = await deps.tenantRouter.getTenantDb(locals.user.id);
        const existing = await getLearnerProfile(tenantDb, locals.user.id);
        await upsertLearnerProfile(tenantDb, {
          userId: locals.user.id,
          ageBand: existing?.ageBand ?? '18_plus',
          guardianConfirmed: existing?.guardianConfirmed ?? false,
          learnLayout: parsed.layout,
        });
      } catch (err) {
        console.warn('[Learn] Failed syncing learnLayout to tenant DB:', err);
      }
    }

    return {
      layoutSaved: true,
      learnLayout: parsed.layout,
    };
  };
}

export const load: PageServerLoad = _createLearnLoad();

export const actions: Actions = {
  setLayout: _createSetLayoutAction(),
};
