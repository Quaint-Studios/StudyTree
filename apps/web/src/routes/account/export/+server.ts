import { error, type Cookies } from '@sveltejs/kit';
import {
  ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE,
  AccountExportUnavailableError,
  buildUserDataExport,
  type UserDataExport,
  type UserDataExportDeps,
} from '#lib/server/auth/export.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { resolveRequestTenantRouter, tenantDbRouter } from '#lib/server/db/tenant/router.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  clearActiveProfileCookie,
  resolveSessionFamilyState,
} from '#lib/server/family/guard.ts';
import {
  RATE_LIMIT_POLICIES,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { RequestHandler } from './$types';

export const _EXPORT_FILENAME = 'studytree-account-export.json';

const PRIVATE_EXPORT_HEADERS = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

export interface AccountExportDeps extends UserDataExportDeps {
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
}

const defaultExportDeps: AccountExportDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
};

export function _createAccountExportHandler(deps: AccountExportDeps = defaultExportDeps) {
  return async (
    event: GuardEvent & {
      readonly cookies?: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
    },
  ): Promise<Response> => {
    const { user } = requireUser(event);
    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
    const requestDeps =
      requestTenantRouter === deps.tenantRouter
        ? deps
        : { ...deps, tenantRouter: requestTenantRouter };

    const familyState = await resolveSessionFamilyState(requestDeps, {
      locals: event.locals,
      cookies: event.cookies,
    });
    if (familyState.shouldClearCookie) {
      clearActiveProfileCookie(event.cookies);
    }
    if (familyState.isChildModeLocked) {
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
          ...RATE_LIMIT_POLICIES.accountExport,
          subject: user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[AccountExport]' },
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

    let payload: UserDataExport | null;
    try {
      payload = await buildUserDataExport(requestDeps, user.id, now);
    } catch (err) {
      if (err instanceof AccountExportUnavailableError) {
        return Response.json(
          { error: ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE },
          {
            status: 503,
            headers: PRIVATE_EXPORT_HEADERS,
          },
        );
      }
      throw err;
    }

    if (!payload) {
      error(404, 'Account not found.');
    }

    return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${_EXPORT_FILENAME}"`,
        ...PRIVATE_EXPORT_HEADERS,
      },
    });
  };
}

export const GET: RequestHandler = _createAccountExportHandler();
