import { fail, type Cookies } from '@sveltejs/kit';
import { isLearnLayout, normalizeRoles, type LearnLayout } from '#lib/domain/auth/index.ts';
import { parseLearnLayoutForm } from '#lib/server/auth/form-validation.ts';
import { updateUserLearnLayout } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { resolveRequestTenantRouter, tenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { clearActiveProfileCookie, resolveSessionFamilyState } from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE, type ExistingTenantRouter } from '#lib/server/family/session.ts';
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
  readonly tenantRouter: ExistingTenantRouter;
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
      Partial<
        Pick<
          App.Locals,
          | 'session'
          | 'getExistingTenantDb'
          | 'getOrProvisionTenantDb'
          | 'getTenantDb'
          | 'getUserProfile'
          | 'getActiveLearnerContext'
        >
      >;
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
      Partial<
        Pick<
          App.Locals,
          | 'session'
          | 'roles'
          | 'getExistingTenantDb'
          | 'getOrProvisionTenantDb'
          | 'getTenantDb'
          | 'getActiveLearnerContext'
          | 'getFamilySettings'
          | 'evictUserProfile'
        >
      >;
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

    const now = deps.now ? deps.now() : new Date();
    const resolvedControlDb = deps.controlDb ?? controlDb;

    if (locals.user) {
      const rateLimitDb = deps.rateLimitDb ?? resolvedControlDb;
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
              controlDb: resolvedControlDb,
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
        await updateUserLearnLayout(resolvedControlDb, locals.user.id, parsed.layout, now);
        locals.evictUserProfile?.(locals.user.id);
      } catch (err) {
        console.warn('[Learn] Failed syncing learnLayout to Control DB:', sanitizeErrorForLog(err));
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
