import type { Cookies } from '@sveltejs/kit';
import { requireCapability, type GuardEvent } from '#lib/server/auth/guards.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  resolveSessionFamilyState,
  type SessionFamilyState,
} from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { exportAllFeedbackThreadsForAdmin } from '#lib/server/feedback/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { RequestHandler } from './$types';

export const _ADMIN_FEEDBACK_EXPORT_FILENAME = 'studytree-feedback-log.json';

const PRIVATE_EXPORT_HEADERS = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

type OptionalReadDeleteCookies = Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;

export interface AdminFeedbackExportDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter?: Pick<TenantDbRouter, 'getTenantDb'>;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
  readonly resolveFamilyState?: (input: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
    readonly tenantRouter: Pick<TenantDbRouter, 'getTenantDb'>;
  }) => Promise<Pick<SessionFamilyState, 'activeLearner' | 'isChildModeLocked'>>;
}

const defaultDeps: AdminFeedbackExportDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
};

async function isChildModeBlocked(
  deps: AdminFeedbackExportDeps,
  event: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
  },
): Promise<boolean> {
  if (event.cookies?.get(ACTIVE_PROFILE_COOKIE)) {
    return true;
  }

  const tenantRouter = resolveRequestTenantRouter(
    deps.tenantRouter ?? tenantDbRouter,
    event.locals,
  );
  try {
    const familyState = deps.resolveFamilyState
      ? await deps.resolveFamilyState({
          locals: event.locals,
          cookies: event.cookies,
          tenantRouter,
        })
      : await resolveSessionFamilyState(
          {
            controlDb: deps.controlDb,
            tenantRouter,
            secret: deps.secret,
          },
          {
            locals: event.locals,
            cookies: event.cookies,
          },
        );
    return familyState.activeLearner.mode !== 'self' || familyState.isChildModeLocked === true;
  } catch (err) {
    console.warn(
      '[AdminFeedbackExport] Family state resolution failed; failing closed:',
      sanitizeErrorForLog(err),
    );
    return true;
  }
}

export function _createAdminFeedbackExportHandler(deps: AdminFeedbackExportDeps = defaultDeps) {
  return async (
    event: GuardEvent & {
      readonly cookies?: OptionalReadDeleteCookies;
    },
  ): Promise<Response> => {
    const { user } = requireCapability(event, 'admin:feedback');

    if (await isChildModeBlocked(deps, event)) {
      return Response.json(
        { error: CHILD_MODE_LOCKED_MESSAGE },
        {
          status: 403,
          headers: PRIVATE_EXPORT_HEADERS,
        },
      );
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.adminFeedbackMutations,
          subject: user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[AdminFeedbackExport]' },
    );
    if (!rateLimit.allowed) {
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many export requests. Please try again shortly.',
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

    const snapshot = await exportAllFeedbackThreadsForAdmin(deps.controlDb, now);

    return new Response(`${JSON.stringify(snapshot, null, 2)}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${_ADMIN_FEEDBACK_EXPORT_FILENAME}"`,
        ...PRIVATE_EXPORT_HEADERS,
      },
    });
  };
}

export const GET: RequestHandler = _createAdminFeedbackExportHandler();
