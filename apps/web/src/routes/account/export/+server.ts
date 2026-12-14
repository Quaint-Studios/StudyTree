import { error } from '@sveltejs/kit';
import { buildUserDataExport, type UserDataExportDeps } from '#lib/server/auth/export.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { tenantDbRouter } from '#lib/server/db/tenant/router.ts';
import {
  RATE_LIMIT_POLICIES,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { RequestHandler } from './$types';

export const _EXPORT_FILENAME = 'studytree-account-export.json';

export interface AccountExportDeps extends UserDataExportDeps {
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
}

const defaultExportDeps: AccountExportDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
};

export function _createAccountExportHandler(deps: AccountExportDeps = defaultExportDeps) {
  return async (event: GuardEvent): Promise<Response> => {
    const { user } = requireUser(event);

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
            'Cache-Control': 'no-store',
            Pragma: 'no-cache',
            'X-Content-Type-Options': 'nosniff',
          },
        },
      );
    }

    const payload = await buildUserDataExport(deps, user.id);

    if (!payload) {
      error(404, 'Account not found.');
    }

    return new Response(`${JSON.stringify(payload, null, 2)}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${_EXPORT_FILENAME}"`,
        'Cache-Control': 'no-store',
        Pragma: 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  };
}

export const GET: RequestHandler = _createAccountExportHandler();
