import type { Cookies } from '@sveltejs/kit';
import { isLearnLayout, type LearnLayout } from '#lib/domain/auth/index.ts';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  type LessonProgressSummary,
} from '#lib/domain/progress/index.ts';
import { getOrRepairUserProfile } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
} from '#lib/server/db/tenant/router.ts';
import { clearActiveProfileCookie } from '#lib/server/family/guard.ts';
import {
  ACTIVE_PROFILE_COOKIE,
  resolveActiveLearnerContext,
  type ExistingTenantRouter,
} from '#lib/server/family/session.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { listLessonProgress } from '#lib/server/progress/store.ts';

const FORBIDDEN_PROGRESS_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export interface LearnProgressLoadDeps {
  readonly tenantRouter: ExistingTenantRouter;
  readonly controlDb?: ControlDb;
  readonly secret?: string;
}

export interface LearnProgressLoadEvent {
  readonly locals: Pick<App.Locals, 'user'> &
    Partial<
      Pick<
        App.Locals,
        | 'session'
        | 'roles'
        | 'getExistingTenantDb'
        | 'getOrProvisionTenantDb'
        | 'getTenantDb'
        | 'getUserProfile'
        | 'getActiveLearnerContext'
      >
    >;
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

async function openExistingTenantDb(
  router: ExistingTenantRouter,
  userId: string,
): Promise<TenantDb | null> {
  if ('getExistingTenantDb' in router && typeof router.getExistingTenantDb === 'function') {
    return router.getExistingTenantDb(userId);
  }
  if ('getTenantDb' in router && typeof router.getTenantDb === 'function') {
    return router.getTenantDb(userId);
  }
  return null;
}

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
 * Loads learner progress from an existing tenant database (never provisioning a new one)
 * and optionally reads learnLayout from the Control Plane user_profile table (with
 * read-repair fallback for legacy accounts). Fails closed when a signed child-profile
 * cookie cannot be verified against the Control DB or current session.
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

  const userId = event.locals.user.id;
  const resolvedControlDb = deps.controlDb ?? controlDb;
  const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
  const canUseRequestLocalsCache =
    (deps.controlDb === undefined || deps.controlDb === controlDb) &&
    deps.tenantRouter === tenantDbRouter &&
    deps.secret === undefined;

  let existingTenantPromise: Promise<TenantDb | null> | null = null;
  const getSharedExistingTenantDb = (): Promise<TenantDb | null> => {
    if (!existingTenantPromise) {
      existingTenantPromise = openExistingTenantDb(requestTenantRouter, userId);
    }
    return existingTenantPromise;
  };

  const profilePromise = includeProfile
    ? canUseRequestLocalsCache && typeof event.locals.getUserProfile === 'function'
      ? event.locals.getUserProfile(userId)
      : getOrRepairUserProfile(
          resolvedControlDb,
          { getExistingTenantDb: getSharedExistingTenantDb },
          userId,
        )
    : Promise.resolve(null);

  const progressPromise = (async (): Promise<readonly LessonProgressSummary[]> => {
    let activeProfileId: string | null = DEFAULT_PROGRESS_PROFILE_ID;
    const activeProfileCookie = event.cookies.get(ACTIVE_PROFILE_COOKIE);
    if (activeProfileCookie) {
      if (!event.locals.session?.id) {
        activeProfileId = null;
      } else {
        const resolved =
          canUseRequestLocalsCache && typeof event.locals.getActiveLearnerContext === 'function'
            ? await event.locals.getActiveLearnerContext()
            : await resolveActiveLearnerContext(
                {
                  controlDb: resolvedControlDb,
                  tenantRouter: { getExistingTenantDb: getSharedExistingTenantDb },
                  secret: deps.secret,
                },
                {
                  userId,
                  sessionId: event.locals.session.id,
                  cookieValue: activeProfileCookie,
                  roles: event.locals.roles,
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

    if (activeProfileId === null) {
      return [];
    }

    const tenantDb = await getSharedExistingTenantDb();
    if (!tenantDb) {
      return [];
    }

    return listLessonProgress(tenantDb, activeProfileId);
  })();

  const [profileResult, progressResult] = await Promise.allSettled([
    profilePromise,
    progressPromise,
  ]);

  if (includeProfile) {
    if (profileResult.status === 'fulfilled') {
      const profile = profileResult.value;
      if (profile && isLearnLayout(profile.learnLayout)) {
        learnLayout = profile.learnLayout;
      }
    } else {
      console.warn(
        `${logPrefix} Failed loading learner profile from Control DB:`,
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

  return { learnLayout, lessonProgressById };
}
