import type { Cookies } from '@sveltejs/kit';
import { hasRole, isAgeBand, normalizeRoles, type AgeBand } from '#lib/domain/auth/index.ts';
import { isChildProfileId, type ChildProfileSummary } from '#lib/domain/family/index.ts';
import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
import {
  backfillUserProfileFromLegacy,
  getLearnerProfile,
  getUserProfile,
} from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
} from '#lib/server/db/tenant/router.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  clearActiveProfileCookie,
  resolveSessionFamilyState,
} from '#lib/server/family/guard.ts';
import type { ExistingTenantRouter } from '#lib/server/family/session.ts';
import { getChildProfile } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { listLessonProgress } from '#lib/server/progress/store.ts';
import {
  RATE_LIMIT_POLICIES,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { RequestHandler } from './$types';

export const _CHILD_EXPORT_FILENAME = 'studytree-child-export.json';

const PRIVATE_EXPORT_HEADERS = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

export interface ChildExportDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: ExistingTenantRouter;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
}

export interface ChildDataExport {
  readonly exportedAt: string;
  readonly child: ChildProfileSummary;
  readonly lessonProgress: readonly LessonProgressSummary[];
}

export interface ChildExportEvent {
  readonly locals: Pick<App.Locals, 'user' | 'session' | 'roles'> &
    Partial<
      Pick<
        App.Locals,
        | 'getExistingTenantDb'
        | 'getOrProvisionTenantDb'
        | 'getTenantDb'
        | 'getUserProfile'
        | 'getActiveLearnerContext'
        | 'getFamilySettings'
      >
    >;
  readonly params: { readonly childId: string };
  readonly cookies?: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
}

const defaultChildExportDeps: ChildExportDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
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

export function _createChildExportHandler(deps: ChildExportDeps = defaultChildExportDeps) {
  return async ({ locals, params, cookies }: ChildExportEvent): Promise<Response> => {
    if (!locals.user || !locals.session) {
      return Response.json(
        { error: 'Authentication required.' },
        { status: 401, headers: PRIVATE_EXPORT_HEADERS },
      );
    }

    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, locals);
    const requestDeps =
      requestTenantRouter === deps.tenantRouter
        ? deps
        : { ...deps, tenantRouter: requestTenantRouter };

    const familyState = await resolveSessionFamilyState(requestDeps, {
      locals,
      cookies,
    });
    if (familyState.shouldClearCookie) {
      clearActiveProfileCookie(cookies);
    }
    if (familyState.isChildModeLocked) {
      return Response.json(
        { error: CHILD_MODE_LOCKED_MESSAGE },
        { status: 403, headers: PRIVATE_EXPORT_HEADERS },
      );
    }

    const roles = normalizeRoles(locals.roles ?? []);
    if (!hasRole(roles, 'parent')) {
      return Response.json(
        { error: 'Adult parent access is required.' },
        { status: 403, headers: PRIVATE_EXPORT_HEADERS },
      );
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.accountExport,
          subject: locals.user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[ChildExport]' },
    );
    if (!rateLimit.allowed) {
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many export requests. Please try again later.',
      );
      return Response.json(
        { error: rateLimitError.message },
        {
          status: rateLimitError.status,
          headers: {
            'Retry-After': String(Math.max(1, Math.ceil(rateLimit.retryAfterSeconds))),
            ...PRIVATE_EXPORT_HEADERS,
          },
        },
      );
    }

    if (!isChildProfileId(params.childId)) {
      return Response.json(
        { error: 'Invalid child profile identifier.' },
        { status: 400, headers: PRIVATE_EXPORT_HEADERS },
      );
    }

    try {
      const canUseLocalsProfile =
        deps.controlDb === controlDb &&
        deps.tenantRouter === tenantDbRouter &&
        deps.secret === undefined &&
        typeof locals.getUserProfile === 'function';

      let ageBand: AgeBand | null = null;
      let tenantDb: TenantDb | null = null;

      if (canUseLocalsProfile) {
        const profile = await locals.getUserProfile!(locals.user.id);
        ageBand = profile && isAgeBand(profile.ageBand) ? profile.ageBand : null;
      } else {
        const controlProfile = await getUserProfile(deps.controlDb, locals.user.id);
        if (
          controlProfile &&
          (controlProfile.ageBand !== null || controlProfile.termsAcceptedAt !== null)
        ) {
          ageBand = isAgeBand(controlProfile.ageBand) ? controlProfile.ageBand : null;
        } else {
          tenantDb = await openExistingTenantDb(requestTenantRouter, locals.user.id);
          if (tenantDb) {
            const legacy = await getLearnerProfile(tenantDb, locals.user.id);
            if (legacy) {
              const repaired = await backfillUserProfileFromLegacy(
                deps.controlDb,
                locals.user.id,
                legacy,
              );
              ageBand = isAgeBand(repaired.ageBand) ? repaired.ageBand : null;
            }
          } else {
            ageBand =
              controlProfile && isAgeBand(controlProfile.ageBand) ? controlProfile.ageBand : null;
          }
        }
      }

      if (ageBand !== '18_plus') {
        return Response.json(
          { error: 'Adult parent access is required.' },
          { status: 403, headers: PRIVATE_EXPORT_HEADERS },
        );
      }

      if (!tenantDb) {
        tenantDb = await openExistingTenantDb(requestTenantRouter, locals.user.id);
      }
      if (!tenantDb) {
        return Response.json(
          { error: 'Child profile not found.' },
          { status: 404, headers: PRIVATE_EXPORT_HEADERS },
        );
      }

      const child = await getChildProfile(tenantDb, params.childId);
      if (!child) {
        return Response.json(
          { error: 'Child profile not found.' },
          { status: 404, headers: PRIVATE_EXPORT_HEADERS },
        );
      }

      const lessonProgress = await listLessonProgress(tenantDb, child.id);
      const payload: ChildDataExport = {
        exportedAt: now.toISOString(),
        child,
        lessonProgress,
      };

      return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${_CHILD_EXPORT_FILENAME}"`,
          ...PRIVATE_EXPORT_HEADERS,
        },
      });
    } catch (err) {
      console.warn('[ChildExport] Failed exporting child profile data:', sanitizeErrorForLog(err));
      return Response.json(
        { error: 'Unable to export child profile data right now.' },
        { status: 503, headers: PRIVATE_EXPORT_HEADERS },
      );
    }
  };
}

export const GET: RequestHandler = _createChildExportHandler();
