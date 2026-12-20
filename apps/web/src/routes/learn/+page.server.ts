import { fail, type Cookies } from '@sveltejs/kit';
import { isLearnLayout, normalizeRoles, type LearnLayout } from '#lib/domain/auth/index.ts';
import { parseLearnLayoutForm } from '#lib/server/auth/form-validation.ts';
import { updateLearnerLayout } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import { clearActiveProfileCookie, resolveSessionFamilyState } from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { loadLearnerTenantData } from '#lib/server/learn/progress-load.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

export const _LEARN_LAYOUT_COOKIE = 'st_learn_layout';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export interface LearnDeps {
  readonly tenantRouter: TenantDbRouter;
  readonly controlDb?: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
}

const defaultLearnDeps: LearnDeps = {
  tenantRouter: tenantDbRouter,
  controlDb,
};

export function _createLearnLoad(deps: LearnDeps = defaultLearnDeps) {
  return async ({
    locals,
    cookies,
  }: {
    locals: Pick<App.Locals, 'user' | 'roles'> &
      Partial<Pick<App.Locals, 'session' | 'getTenantDb'>>;
    cookies: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
  }) => {
    const cookieLayout = cookies.get(_LEARN_LAYOUT_COOKIE);
    const tenantData = await loadLearnerTenantData(
      deps,
      { locals, cookies },
      { includeProfile: true, logPrefix: '[Learn]' },
    );
    const initialLayout: LearnLayout =
      tenantData.learnLayout ?? (isLearnLayout(cookieLayout) ? cookieLayout : 'default');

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
      lessonProgressById: tenantData.lessonProgressById,
    };
  };
}

export function _createSetLayoutAction(deps: LearnDeps = defaultLearnDeps) {
  return async ({
    locals,
    request,
    url,
    cookies,
    setHeaders,
  }: {
    locals: Pick<App.Locals, 'user'> &
      Partial<Pick<App.Locals, 'session' | 'roles' | 'getTenantDb'>>;
    request: Request;
    url?: URL;
    cookies: Pick<Cookies, 'set'> & Partial<Pick<Cookies, 'get' | 'delete'>>;
    setHeaders?: (headers: Record<string, string>) => void;
  }) => {
    const formData = await request.formData();
    const parsed = parseLearnLayoutForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        layoutError: parsed.message,
        learnLayout: 'default' as LearnLayout,
      });
    }

    if (locals.user) {
      const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
      const now = deps.now ? deps.now() : new Date();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.accountMutations,
            subject: locals.user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Learn]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Too many layout changes in a short time. Please wait a few minutes and try again.',
        );
        return fail(rateLimitError.status, {
          layoutError: rateLimitError.message,
        });
      }
    }

    let skipPersistedLayoutWrite = false;
    if (locals.user) {
      const activeProfileCookie = cookies.get?.(ACTIVE_PROFILE_COOKIE);
      if (activeProfileCookie) {
        if (!locals.session?.id) {
          skipPersistedLayoutWrite = true;
        } else {
          const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, locals);
          const familyState = await resolveSessionFamilyState(
            {
              controlDb: deps.controlDb ?? controlDb,
              tenantRouter: requestTenantRouter,
              secret: deps.secret,
            },
            {
              locals,
              cookies: cookies.get ? { get: cookies.get, delete: cookies.delete } : undefined,
            },
          );
          if (familyState.shouldClearCookie) {
            clearActiveProfileCookie(cookies);
          }
          skipPersistedLayoutWrite = familyState.isChildModeLocked;
        }
      }
    }

    const isSecure = (url ? url.protocol : new URL(request.url).protocol) === 'https:';
    cookies.set(_LEARN_LAYOUT_COOKIE, parsed.layout, {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      secure: isSecure,
      maxAge: ONE_YEAR_SECONDS,
    });

    if (locals.user && !skipPersistedLayoutWrite) {
      try {
        const tenantDb = await resolveRequestTenantRouter(deps.tenantRouter, locals).getTenantDb(
          locals.user.id,
        );
        await updateLearnerLayout(tenantDb, locals.user.id, parsed.layout);
      } catch (err) {
        console.warn('[Learn] Failed syncing learnLayout to tenant DB:', sanitizeErrorForLog(err));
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
