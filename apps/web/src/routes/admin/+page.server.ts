import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { ROLE_LABELS } from '#lib/components/atoms/badge.ts';
import {
  parseAdminListParams,
  queryAdminAccounts,
  queryAdminAuditLog,
} from '#lib/server/auth/admin-queries.ts';
import { parseAdminMutationForm } from '#lib/server/auth/form-validation.ts';
import { requireCapability, type GuardEvent } from '#lib/server/auth/guards.ts';
import { grantRole, revokeRole } from '#lib/server/auth/roles.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { user } from '#lib/server/db/control/schema.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  clearActiveProfileCookie,
  resolveSessionFamilyState,
} from '#lib/server/family/guard.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

type OptionalReadDeleteCookies = Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;

export interface AdminDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter?: Pick<TenantDbRouter, 'getTenantDb'>;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
}

const defaultAdminDeps: AdminDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
};

async function isAdminChildModeLocked(
  deps: AdminDeps,
  event: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
  },
): Promise<boolean> {
  const familyState = await resolveSessionFamilyState(
    {
      controlDb: deps.controlDb,
      tenantRouter: resolveRequestTenantRouter(deps.tenantRouter ?? tenantDbRouter, event.locals),
      secret: deps.secret,
    },
    {
      locals: event.locals,
      cookies: event.cookies,
    },
  );
  if (familyState.shouldClearCookie) {
    clearActiveProfileCookie(event.cookies);
  }
  return familyState.isChildModeLocked;
}

export function _createAdminLoad(deps: AdminDeps = defaultAdminDeps) {
  return async (event: GuardEvent & { readonly cookies?: OptionalReadDeleteCookies }) => {
    requireCapability(event, 'admin:roles');
    if (await isAdminChildModeLocked(deps, event)) {
      redirect(303, '/learn');
    }

    const params = parseAdminListParams(event.url.searchParams);

    const [accountsPage, auditPage] = await Promise.all([
      queryAdminAccounts(deps.controlDb, {
        q: params.tab === 'accounts' ? params.q : '',
        role: params.tab === 'accounts' ? params.role : 'all',
        page: params.tab === 'accounts' ? params.page : 1,
        pageSize: params.pageSize,
      }),
      queryAdminAuditLog(deps.controlDb, {
        q: params.tab === 'audit' ? params.q : '',
        auditRole: params.tab === 'audit' ? params.auditRole : 'all',
        action: params.tab === 'audit' ? params.action : 'all',
        page: params.tab === 'audit' ? params.page : 1,
        pageSize: params.pageSize,
      }),
    ]);

    return {
      params,
      accounts: accountsPage,
      audit: auditPage,
    };
  };
}

export function _createAdminMutateRoleAction(deps: AdminDeps = defaultAdminDeps) {
  return async (
    event: GuardEvent & {
      request: Request;
      cookies?: OptionalReadDeleteCookies;
      setHeaders?: (headers: Record<string, string>) => void;
    },
  ) => {
    const { user: actor } = requireCapability(event, 'admin:roles');
    if (await isAdminChildModeLocked(deps, event)) {
      return fail(403, {
        tone: 'error' as const,
        message: CHILD_MODE_LOCKED_MESSAGE,
      });
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.adminMutations,
          subject: actor.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[Admin]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many role changes in a short time. Please wait a few minutes and try again.',
      );
      return fail(rateLimitError.status, {
        tone: 'error' as const,
        message: rateLimitError.message,
      });
    }

    const formData = await event.request.formData();
    const parsed = parseAdminMutationForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        tone: 'error' as const,
        message: parsed.message,
      });
    }

    const { targetUserId, role, action, reason } = parsed.data;
    const [target] = await deps.controlDb
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(eq(user.id, targetUserId))
      .limit(1);

    if (!target) {
      return fail(404, {
        tone: 'error' as const,
        message: 'Target account was not found.',
      });
    }

    const mutationResult =
      action === 'grant'
        ? await grantRole(deps.controlDb, {
            targetUserId: target.id,
            role,
            actorUserId: actor.id,
            actorLabel: actor.email,
            reason,
          })
        : await revokeRole(deps.controlDb, {
            targetUserId: target.id,
            role,
            actorUserId: actor.id,
            actorLabel: actor.email,
            reason,
          });

    if (!mutationResult.ok) {
      const errorMessage =
        mutationResult.code === 'LAST_ADMIN_PROTECTED'
          ? 'Cannot remove the last active Admin account.'
          : mutationResult.code === 'FORBIDDEN_ROLE_MUTATION'
            ? 'You do not have permission to update roles.'
            : mutationResult.message;

      return fail(mutationResult.code === 'FORBIDDEN_ROLE_MUTATION' ? 403 : 400, {
        tone: 'error' as const,
        message: errorMessage,
      });
    }

    const verb = action === 'grant' ? 'Granted' : 'Revoked';
    return {
      tone: 'success' as const,
      message: `${verb} ${ROLE_LABELS[role]} for ${target.email} and logged to Audit History.`,
    };
  };
}

export const load: PageServerLoad = _createAdminLoad();

export const actions: Actions = {
  mutateRole: _createAdminMutateRoleAction(),
};
