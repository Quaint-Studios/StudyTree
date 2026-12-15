import { fail, type Cookies } from '@sveltejs/kit';
import { isLearnLayout, normalizeRoles, type LearnLayout } from '#lib/domain/auth/index.ts';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  type LessonProgressSummary,
} from '#lib/domain/progress/index.ts';
import { parseLearnLayoutForm } from '#lib/server/auth/form-validation.ts';
import { getLearnerProfile, updateLearnerLayout } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import { clearActiveProfileCookie } from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE, resolveActiveLearnerContext } from '#lib/server/family/session.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { listLessonProgress } from '#lib/server/progress/store.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

export const _LEARN_LAYOUT_COOKIE = 'st_learn_layout';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

const FORBIDDEN_PROGRESS_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

function setLessonProgressEntry(
  target: Record<string, LessonProgressSummary>,
  lessonId: string,
  entry: LessonProgressSummary,
): void {
  if (FORBIDDEN_PROGRESS_KEYS.has(lessonId)) {
    return;
  }
  Object.defineProperty(target, lessonId, {
    value: entry,
    enumerable: true,
    configurable: true,
    writable: true,
  });
}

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
    let initialLayout: LearnLayout = isLearnLayout(cookieLayout) ? cookieLayout : 'default';
    const lessonProgressById: Record<string, LessonProgressSummary> = {};

    if (locals.user) {
      try {
        const tenantDb = await resolveRequestTenantRouter(deps.tenantRouter, locals).getTenantDb(
          locals.user.id,
        );
        let activeProfileId: string | null = DEFAULT_PROGRESS_PROFILE_ID;
        const activeProfileCookie = cookies.get(ACTIVE_PROFILE_COOKIE);
        if (activeProfileCookie) {
          if (!locals.session?.id) {
            activeProfileId = null;
          } else {
            const resolved = await resolveActiveLearnerContext(
              {
                controlDb: deps.controlDb ?? controlDb,
                tenantRouter: { getTenantDb: async () => tenantDb },
                secret: deps.secret,
              },
              {
                userId: locals.user.id,
                sessionId: locals.session.id,
                cookieValue: activeProfileCookie,
              },
            );
            if (resolved.shouldClearCookie) {
              clearActiveProfileCookie(cookies);
            }
            if (resolved.context.mode === 'self' && !resolved.shouldClearCookie) {
              activeProfileId = null;
            } else {
              activeProfileId = resolved.context.profileId;
            }
          }
        }

        const [profileResult, progressResult] = await Promise.allSettled([
          getLearnerProfile(tenantDb, locals.user.id),
          activeProfileId !== null
            ? listLessonProgress(tenantDb, activeProfileId)
            : Promise.resolve([]),
        ]);
        if (profileResult.status === 'fulfilled') {
          const profile = profileResult.value;
          if (profile && isLearnLayout(profile.learnLayout)) {
            initialLayout = profile.learnLayout;
          }
        } else {
          console.warn(
            '[Learn] Failed loading learner profile from tenant DB:',
            sanitizeErrorForLog(profileResult.reason),
          );
        }
        if (progressResult.status === 'fulfilled') {
          for (const entry of progressResult.value) {
            setLessonProgressEntry(lessonProgressById, entry.lessonId, entry);
          }
        } else {
          console.warn(
            '[Learn] Failed loading lesson progress from tenant DB:',
            sanitizeErrorForLog(progressResult.reason),
          );
        }
      } catch (err) {
        console.warn(
          '[Learn] Failed loading tenant data from tenant DB:',
          sanitizeErrorForLog(err),
        );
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
      lessonProgressById,
    };
  };
}

export function _createSetLayoutAction(deps: LearnDeps = defaultLearnDeps) {
  return async ({
    locals,
    request,
    cookies,
    setHeaders,
  }: {
    locals: Pick<App.Locals, 'user'> & Partial<Pick<App.Locals, 'getTenantDb'>>;
    request: Request;
    cookies: Pick<Cookies, 'set'>;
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

    cookies.set(_LEARN_LAYOUT_COOKIE, parsed.layout, {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      maxAge: ONE_YEAR_SECONDS,
    });

    if (locals.user) {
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
