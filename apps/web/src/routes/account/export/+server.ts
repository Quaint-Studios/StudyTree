import { error } from '@sveltejs/kit';
import { buildUserDataExport, type UserDataExportDeps } from '#lib/server/auth/export.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { controlDb } from '#lib/server/db/control/client.ts';
import { tenantDbRouter } from '#lib/server/db/tenant/router.ts';
import type { RequestHandler } from './$types';

export const _EXPORT_FILENAME = 'studytree-account-export.json';

const defaultExportDeps: UserDataExportDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
};

export function _createAccountExportHandler(deps: UserDataExportDeps = defaultExportDeps) {
  return async (event: GuardEvent): Promise<Response> => {
    const { user } = requireUser(event);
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
