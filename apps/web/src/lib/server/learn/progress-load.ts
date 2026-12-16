import type { Cookies } from '@sveltejs/kit';
import { isLearnLayout, type LearnLayout } from '#lib/domain/auth/index.ts';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  type LessonProgressSummary,
} from '#lib/domain/progress/index.ts';
import { getLearnerProfile } from '#lib/server/auth/profile.ts';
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

const FORBIDDEN_PROGRESS_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export interface LearnProgressLoadDeps {
  readonly tenantRouter: TenantDbRouter;
  readonly controlDb?: ControlDb;
  readonly secret?: string;
}

export interface LearnProgressLoadEvent {
  readonly locals: Pick<App.Locals, 'user'> & Partial<Pick<App.Locals, 'session' | 'getTenantDb'>>;
  readonly cookies: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
}

export interface LearnProgressLoadOptions {
  readonly includeProfile?: boolean;
  readonly logPrefix?: string;
}

export interface ResolvedLearnerTenantData {
  readonly learnLayout: LearnLayout | null;
  readonly lessonProgressById: Record<string, LessonProgressSummary>;
}

export const defaultLearnProgressLoadDeps: LearnProgressLoadDeps = {
  tenantRouter: tenantDbRouter,
  controlDb,
};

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

/**
 * Looks up a lesson progress record using an own-property check so prototype
 * properties cannot collide with lesson identifiers.
 */
export function getLessonProgressById(
  lessonProgressById: Readonly<Record<string, LessonProgressSummary>>,
  lessonId: string,
): LessonProgressSummary | null {
  if (FORBIDDEN_PROGRESS_KEYS.has(lessonId) || !Object.hasOwn(lessonProgressById, lessonId)) {
    return null;
  }
  return lessonProgressById[lessonId] ?? null;
}

/**
 * Loads learner progress (and optionally learner_profile.learnLayout) from the
 * user's tenant database while failing closed when a signed child-profile cookie
 * cannot be verified against the Control DB or current session.
 */
export async function loadLearnerTenantData(
  deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps,
  event: LearnProgressLoadEvent,
  options: LearnProgressLoadOptions = {},
): Promise<ResolvedLearnerTenantData> {
  const { includeProfile = false, logPrefix = '[Learn]' } = options;
  const lessonProgressById: Record<string, LessonProgressSummary> = {};
  let learnLayout: LearnLayout | null = null;

  if (!event.locals.user) {
    return { learnLayout, lessonProgressById };
  }

  try {
    const tenantDb = await resolveRequestTenantRouter(deps.tenantRouter, event.locals).getTenantDb(
      event.locals.user.id,
    );

    let activeProfileId: string | null = DEFAULT_PROGRESS_PROFILE_ID;
    const activeProfileCookie = event.cookies.get(ACTIVE_PROFILE_COOKIE);
    if (activeProfileCookie) {
      if (!event.locals.session?.id) {
        activeProfileId = null;
      } else {
        const resolved = await resolveActiveLearnerContext(
          {
            controlDb: deps.controlDb ?? controlDb,
            tenantRouter: { getTenantDb: async () => tenantDb },
            secret: deps.secret,
          },
          {
            userId: event.locals.user.id,
            sessionId: event.locals.session.id,
            cookieValue: activeProfileCookie,
          },
        );
        if (resolved.shouldClearCookie) {
          clearActiveProfileCookie(event.cookies);
        }
        if (resolved.context.mode === 'self' && !resolved.shouldClearCookie) {
          activeProfileId = null;
        } else {
          activeProfileId = resolved.context.profileId;
        }
      }
    }

    const [profileResult, progressResult] = await Promise.allSettled([
      includeProfile ? getLearnerProfile(tenantDb, event.locals.user.id) : Promise.resolve(null),
      activeProfileId !== null
        ? listLessonProgress(tenantDb, activeProfileId)
        : Promise.resolve([]),
    ]);

    if (includeProfile) {
      if (profileResult.status === 'fulfilled') {
        const profile = profileResult.value;
        if (profile && isLearnLayout(profile.learnLayout)) {
          learnLayout = profile.learnLayout;
        }
      } else {
        console.warn(
          `${logPrefix} Failed loading learner profile from tenant DB:`,
          sanitizeErrorForLog(profileResult.reason),
        );
      }
    }

    if (progressResult.status === 'fulfilled') {
      for (const entry of progressResult.value) {
        setLessonProgressEntry(lessonProgressById, entry.lessonId, entry);
      }
    } else {
      console.warn(
        `${logPrefix} Failed loading lesson progress from tenant DB:`,
        sanitizeErrorForLog(progressResult.reason),
      );
    }
  } catch (err) {
    console.warn(
      `${logPrefix} Failed loading tenant data from tenant DB:`,
      sanitizeErrorForLog(err),
    );
  }

  return { learnLayout, lessonProgressById };
}
