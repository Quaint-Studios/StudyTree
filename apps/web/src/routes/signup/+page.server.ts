import { fail, redirect } from '@sveltejs/kit';
import { resolvePostAuthRoute } from '#lib/domain/auth/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import { recordUserSignIn } from '#lib/server/auth/activity.ts';
import { parseSignupForm } from '#lib/server/auth/form-validation.ts';
import { upsertLearnerProfile } from '#lib/server/auth/profile.ts';
import { grantRole } from '#lib/server/auth/roles.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { tenantDbRouter, type TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import type { Actions, PageServerLoad } from './$types';

export interface SignupDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: TenantDbRouter;
  readonly signUpEmail: (input: {
    name: string;
    email: string;
    password: string;
    headers: Headers;
  }) => Promise<{ user: { id: string } }>;
  readonly sendVerificationEmail?: (input: { email: string; headers: Headers }) => Promise<unknown>;
}

const defaultSignupDeps: SignupDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
  signUpEmail: async ({ name, email, password, headers }) => {
    const response = await auth.api.signUpEmail({
      body: { name, email, password },
      headers,
    });
    return { user: { id: response.user.id } };
  },
};

export function _createSignupLoad() {
  return ({ locals, url }: { locals: App.Locals; url: URL }) => {
    const redirectTo = resolvePostAuthRoute(url.searchParams.get('redirectTo'), '/learn');
    if (locals.user && locals.session) {
      redirect(303, redirectTo);
    }
    return { redirectTo };
  };
}

export function _createSignupAction(deps: SignupDeps = defaultSignupDeps) {
  return async ({ request }: { request: Request }) => {
    const formData = await request.formData();
    const parsed = parseSignupForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        errors: parsed.errors,
        formError: parsed.formError,
        values: parsed.values,
      });
    }

    const { displayName, email, password, ageBand, guardianConfirmed, optInRoles, redirectTo } =
      parsed.data;

    let userId: string;
    try {
      const created = await deps.signUpEmail({
        name: displayName,
        email,
        password,
        headers: request.headers,
      });
      userId = created.user.id;
    } catch {
      const emptyErrors: Record<string, string> = {};
      return fail(400, {
        errors: emptyErrors,
        formError:
          "We couldn't create an account with those details. Please check your info or sign in.",
        values: {
          displayName,
          email,
          ageBand,
          guardianConfirmed,
          parent: optInRoles.includes('parent'),
          instructor: optInRoles.includes('instructor'),
          redirectTo,
        },
      });
    }

    await grantRole(deps.controlDb, {
      targetUserId: userId,
      role: 'learner',
      actorUserId: null,
      actorLabel: 'Account signup',
    });

    if (ageBand === '18_plus') {
      for (const optInRole of optInRoles) {
        await grantRole(deps.controlDb, {
          targetUserId: userId,
          role: optInRole,
          actorUserId: userId,
          actorLabel: 'Self-service',
        });
      }
    }

    try {
      await recordUserSignIn(deps.controlDb, userId);
    } catch (err) {
      console.warn('[Signup] Failed recording sign-in activity:', sanitizeErrorForLog(err));
    }

    try {
      const { db: tenantDb } = await deps.tenantRouter.provisionTenantForUser(userId);
      await upsertLearnerProfile(tenantDb, {
        userId,
        ageBand,
        guardianConfirmed: false,
        learnLayout: 'default',
      });
    } catch (err) {
      console.warn('[Signup] Deferred tenant profile initialization:', sanitizeErrorForLog(err));
    }

    if (deps.sendVerificationEmail) {
      try {
        await deps.sendVerificationEmail({ email, headers: request.headers });
      } catch (err) {
        console.warn('[Signup] Failed sending verification email:', sanitizeErrorForLog(err));
      }
    }

    redirect(303, redirectTo);
  };
}

export const load: PageServerLoad = _createSignupLoad();

export const actions: Actions = {
  default: _createSignupAction(),
};
