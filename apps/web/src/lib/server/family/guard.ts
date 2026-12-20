import type { Cookies } from '@sveltejs/kit';
import { verifyPassword } from 'better-auth/crypto';
import { and, eq } from 'drizzle-orm';
import {
  DEFAULT_FAMILY_SETTINGS,
  type ActiveLearnerContext,
  type FamilySettings,
} from '#lib/domain/family/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { MAX_PASSWORD_LENGTH } from '#lib/server/auth/form-validation.ts';
import { controlDb as defaultControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { account } from '#lib/server/db/control/schema.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter as defaultTenantDbRouter,
  type TenantDb,
} from '#lib/server/db/tenant/router.ts';
import {
  ACTIVE_PROFILE_COOKIE,
  resolveActiveLearnerContext,
  type ExistingTenantRouter,
} from '#lib/server/family/session.ts';
import { getFamilySettings } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

export const ACTIVE_PROFILE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export const CHILD_MODE_LOCKED_MESSAGE = 'Exit child mode to access parent settings.';

export const SELF_ACTIVE_LEARNER_CONTEXT: ActiveLearnerContext = Object.freeze({
  mode: 'self',
  profileId: DEFAULT_PROGRESS_PROFILE_ID,
  child: null,
});

export type PasswordVerifier = (input: { hash: string; password: string }) => Promise<boolean>;

export interface SessionFamilyStateDeps {
  readonly controlDb?: ControlDb;
  readonly tenantRouter?: ExistingTenantRouter;
  readonly secret?: string;
}

export interface SessionFamilyStateInput {
  readonly locals: Pick<App.Locals, 'user'> &
    Partial<
      Pick<
        App.Locals,
        | 'session'
        | 'roles'
        | 'getExistingTenantDb'
        | 'getOrProvisionTenantDb'
        | 'getTenantDb'
        | 'getActiveLearnerContext'
        | 'getFamilySettings'
      >
    >;
  readonly cookies?: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
  readonly loadSettingsWhenSelf?: boolean;
}

export interface SessionFamilyState {
  readonly activeLearner: ActiveLearnerContext;
  readonly familySettings: FamilySettings;
  readonly isChildModeLocked: boolean;
  readonly shouldClearCookie: boolean;
}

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

/**
 * Clears the active child learner profile cookie using canonical root path attributes.
 */
export function clearActiveProfileCookie(
  cookies: Partial<Pick<Cookies, 'delete'>> | undefined,
): void {
  cookies?.delete?.(ACTIVE_PROFILE_COOKIE, { path: '/' });
}

/**
 * Sets the signed active child learner profile cookie with consistent security attributes.
 */
export function setActiveProfileCookie(
  cookies: Pick<Cookies, 'set'>,
  signedValue: string,
  isSecure: boolean,
): void {
  cookies.set(ACTIVE_PROFILE_COOKIE, signedValue, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecure,
    maxAge: ACTIVE_PROFILE_COOKIE_MAX_AGE_SECONDS,
  });
}

/**
 * Resolves the active learner profile, family safety settings, and child-mode lock state
 * for an authenticated request. Fails closed when a signed child profile cookie cannot be
 * verified against the database due to transient outages.
 */
export async function resolveSessionFamilyState(
  deps: SessionFamilyStateDeps,
  input: SessionFamilyStateInput,
): Promise<SessionFamilyState> {
  const user = input.locals.user;
  if (!user) {
    return {
      activeLearner: SELF_ACTIVE_LEARNER_CONTEXT,
      familySettings: { ...DEFAULT_FAMILY_SETTINGS },
      isChildModeLocked: false,
      shouldClearCookie: false,
    };
  }

  const resolvedControlDb = deps.controlDb ?? defaultControlDb;
  const resolvedTenantRouter = deps.tenantRouter ?? defaultTenantDbRouter;
  const requestTenantRouter = resolveRequestTenantRouter(resolvedTenantRouter, input.locals);
  const isDefaultTenantRouter =
    deps.tenantRouter === undefined ||
    deps.tenantRouter === defaultTenantDbRouter ||
    (typeof input.locals.getExistingTenantDb === 'function' &&
      'getExistingTenantDb' in deps.tenantRouter &&
      deps.tenantRouter.getExistingTenantDb === input.locals.getExistingTenantDb);
  const canUseRequestLocalsCache =
    (deps.controlDb === undefined || deps.controlDb === defaultControlDb) &&
    isDefaultTenantRouter &&
    deps.secret === undefined;

  const cookieValue = input.cookies?.get(ACTIVE_PROFILE_COOKIE);
  const sessionId = input.locals.session?.id;

  let activeLearner: ActiveLearnerContext = SELF_ACTIVE_LEARNER_CONTEXT;
  let shouldClearCookie = false;
  let transientChildResolutionFailure = false;

  if (cookieValue && sessionId) {
    const resolved =
      canUseRequestLocalsCache && typeof input.locals.getActiveLearnerContext === 'function'
        ? await input.locals.getActiveLearnerContext()
        : await resolveActiveLearnerContext(
            {
              controlDb: resolvedControlDb,
              tenantRouter: requestTenantRouter,
              secret: deps.secret,
            },
            {
              userId: user.id,
              sessionId,
              cookieValue,
              roles: input.locals.roles,
            },
          );
    activeLearner = resolved.context;
    shouldClearCookie = resolved.shouldClearCookie;
    if (activeLearner.mode === 'self' && !shouldClearCookie) {
      transientChildResolutionFailure = true;
    }
  }

  let familySettings: FamilySettings = { ...DEFAULT_FAMILY_SETTINGS };
  if (activeLearner.mode === 'child' || input.loadSettingsWhenSelf === true) {
    try {
      if (canUseRequestLocalsCache && typeof input.locals.getFamilySettings === 'function') {
        familySettings = await input.locals.getFamilySettings(user.id);
      } else {
        const tenantDb = await openExistingTenantDb(requestTenantRouter, user.id);
        familySettings = tenantDb
          ? await getFamilySettings(tenantDb, user.id)
          : { ...DEFAULT_FAMILY_SETTINGS };
      }
    } catch (err) {
      console.warn(
        '[FamilyGuard] Failed loading family settings; failing closed:',
        sanitizeErrorForLog(err),
      );
      familySettings = { ...DEFAULT_FAMILY_SETTINGS };
    }
  }

  const isChildModeLocked =
    transientChildResolutionFailure ||
    (activeLearner.mode === 'child' && familySettings.childExitLock !== 'none');

  return {
    activeLearner,
    familySettings,
    isChildModeLocked,
    shouldClearCookie,
  };
}

/**
 * Verifies a parent account's credential password using Better Auth's scrypt verifier.
 * Rejects empty, oversized, null-byte, or missing credential passwords without throwing.
 */
export async function verifyParentPassword(
  controlDb: ControlDb,
  userId: string,
  password: unknown,
  verifyImpl: PasswordVerifier = verifyPassword,
): Promise<boolean> {
  if (
    typeof password !== 'string' ||
    password.length === 0 ||
    password.length > MAX_PASSWORD_LENGTH ||
    password.includes('\0')
  ) {
    return false;
  }

  const [credentialAccount] = await controlDb
    .select({ password: account.password })
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
    .limit(1);

  if (!credentialAccount?.password) {
    return false;
  }

  try {
    return await verifyImpl({
      hash: credentialAccount.password,
      password,
    });
  } catch (err) {
    console.warn(
      '[FamilyGuard] Unexpected error verifying parent password:',
      sanitizeErrorForLog(err),
    );
    return false;
  }
}
