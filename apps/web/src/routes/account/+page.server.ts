import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { verifyPassword } from 'better-auth/crypto';
import {
  hasRole,
  isAgeBand,
  isLearnLayout,
  type AgeBand,
  type LearnLayout,
  type Role,
} from '#lib/domain/auth/index.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  EMPTY_PARENTAL_CONSENT_SUMMARY,
  MAX_CHILD_PROFILES,
  type ChildExitLockMode,
  type ParentalConsentSummary,
} from '#lib/domain/family/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import { getUserLastSignInAt } from '#lib/server/auth/activity.ts';
import {
  ADULT_ONLY_ROLES_MESSAGE,
  MAX_PASSWORD_LENGTH,
  parseAccountRolesForm,
  parseLearnLayoutForm,
} from '#lib/server/auth/form-validation.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { getOrRepairUserProfile, updateUserLearnLayout } from '#lib/server/auth/profile.ts';
import { eraseUserAccount, getUserRoles, grantRole, revokeRole } from '#lib/server/auth/roles.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import { emailSender, renderAccountDeletedTemplate } from '#lib/server/email/index.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  clearActiveProfileCookie,
  resolveSessionFamilyState,
  verifyParentPassword,
} from '#lib/server/family/guard.ts';
import type { ExistingTenantRouter } from '#lib/server/family/session.ts';
import {
  getFamilySettings,
  getParentalConsent,
  listChildProfiles,
} from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

export const _LEARN_LAYOUT_COOKIE = 'st_learn_layout';

const SESSION_COOKIE_NAMES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
] as const;

type OptionalReadDeleteCookies = Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;

export interface AccountDeps {
  readonly controlDb: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly tenantRouter: TenantDbRouter;
  readonly secret?: string;
  readonly signOut?: (headers: Headers) => Promise<unknown>;
  readonly verifyPassword?: (input: { hash: string; password: string }) => Promise<boolean>;
  readonly sendVerificationEmail?: (input: { email: string; headers: Headers }) => Promise<unknown>;
  readonly sendAccountDeletedEmail?: (input: {
    email: string;
    displayName: string;
  }) => Promise<unknown>;
}

async function sendDefaultAccountDeletedEmail(input: {
  email: string;
  displayName: string;
}): Promise<void> {
  const rendered = renderAccountDeletedTemplate({ displayName: input.displayName });
  await emailSender.send({
    to: input.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });
}

const defaultAccountDeps: AccountDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
  signOut: (headers) => auth.api.signOut({ headers }),
  verifyPassword,
  sendVerificationEmail: ({ email, headers }) =>
    auth.api.sendVerificationEmail({
      body: { email },
      headers,
    }),
  sendAccountDeletedEmail: sendDefaultAccountDeletedEmail,
};

export interface AccountFamilySummary {
  readonly consentStatus: ParentalConsentSummary['status'];
  readonly childCount: number;
  readonly maxChildren: number;
  readonly childExitLock: ChildExitLockMode;
  readonly allowSiblingSwitch: boolean;
  readonly emailVerified: boolean;
}

export interface AccountPageData {
  readonly account: {
    readonly name: string;
    readonly email: string;
    readonly emailVerified?: boolean;
  };
  readonly roles: readonly Role[];
  readonly isAdmin: boolean;
  readonly learnLayout: LearnLayout;
  readonly ageBand: AgeBand | null;
  readonly isAdult: boolean;
  readonly lastSignInAt?: string | null;
  readonly familySummary: AccountFamilySummary | null;
}

function toExistingTenantRouter(
  router: ExistingTenantRouter,
): Pick<TenantDbRouter, 'getExistingTenantDb'> {
  return {
    getExistingTenantDb: async (userId: string): Promise<TenantDb | null> => {
      if ('getExistingTenantDb' in router && typeof router.getExistingTenantDb === 'function') {
        return router.getExistingTenantDb(userId);
      }
      if ('getTenantDb' in router && typeof router.getTenantDb === 'function') {
        return router.getTenantDb(userId);
      }
      return null;
    },
  };
}

async function checkChildModeLock(
  deps: Pick<AccountDeps, 'controlDb' | 'secret'> & {
    readonly tenantRouter?: ExistingTenantRouter;
  },
  event: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
  },
): Promise<boolean> {
  const configuredTenantRouter = deps.tenantRouter ?? tenantDbRouter;
  const tenantRouter = resolveRequestTenantRouter(configuredTenantRouter, event.locals);
  const familyState = await resolveSessionFamilyState(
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
  if (familyState.shouldClearCookie) {
    clearActiveProfileCookie(event.cookies);
  }
  return familyState.isChildModeLocked;
}

export function _createAccountLoad(deps: AccountDeps = defaultAccountDeps) {
  return async (event: GuardEvent & { cookies: Cookies }): Promise<AccountPageData> => {
    const { user, roles } = requireUser(event);
    if (await checkChildModeLock(deps, event)) {
      redirect(303, '/learn');
    }

    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
    const existingTenantRouter = toExistingTenantRouter(requestTenantRouter);
    const canUseRequestLocalsCache =
      deps.controlDb === controlDb &&
      deps.tenantRouter === tenantDbRouter &&
      deps.secret === undefined;

    const cookieLayout = event.cookies.get(_LEARN_LAYOUT_COOKIE);
    let learnLayout: LearnLayout = isLearnLayout(cookieLayout) ? cookieLayout : 'default';
    let ageBand: AgeBand | null = null;

    try {
      const profile =
        canUseRequestLocalsCache && typeof event.locals.getUserProfile === 'function'
          ? await event.locals.getUserProfile(user.id)
          : await getOrRepairUserProfile(deps.controlDb, existingTenantRouter, user.id);
      if (profile) {
        if (isLearnLayout(profile.learnLayout)) {
          learnLayout = profile.learnLayout;
        }
        if (isAgeBand(profile.ageBand)) {
          ageBand = profile.ageBand;
        }
      }
    } catch (err) {
      console.warn('[Account] Failed loading user profile:', sanitizeErrorForLog(err));
      // Fall back safely to cookie or default layout and fail closed on age band.
    }

    let lastSignInAt: string | null = null;
    try {
      const recorded = await getUserLastSignInAt(deps.controlDb, user.id);
      lastSignInAt = recorded ? recorded.toISOString() : null;
    } catch (err) {
      console.warn('[Account] Failed loading last sign-in timestamp:', sanitizeErrorForLog(err));
    }

    let familySummary: AccountFamilySummary | null = null;
    if (ageBand === '18_plus' && hasRole(roles, 'parent')) {
      let consent: ParentalConsentSummary = { ...EMPTY_PARENTAL_CONSENT_SUMMARY };
      let childCount = 0;
      let settings = { ...DEFAULT_FAMILY_SETTINGS };

      try {
        consent =
          canUseRequestLocalsCache && typeof event.locals.getParentalConsent === 'function'
            ? await event.locals.getParentalConsent(user.id)
            : await getParentalConsent(deps.controlDb, user.id);
      } catch (err) {
        console.warn(
          '[Account] Failed loading parental consent summary:',
          sanitizeErrorForLog(err),
        );
      }

      let tenantDb: TenantDb | null = null;
      try {
        tenantDb = await existingTenantRouter.getExistingTenantDb(user.id);
      } catch (err) {
        console.warn(
          '[Account] Failed opening existing tenant DB for family summary:',
          sanitizeErrorForLog(err),
        );
      }

      if (tenantDb) {
        const [childrenResult, settingsResult] = await Promise.allSettled([
          listChildProfiles(tenantDb),
          canUseRequestLocalsCache && typeof event.locals.getFamilySettings === 'function'
            ? event.locals.getFamilySettings(user.id)
            : getFamilySettings(tenantDb, user.id),
        ]);
        if (childrenResult.status === 'fulfilled') {
          childCount = childrenResult.value.length;
        } else {
          console.warn(
            '[Account] Failed loading child profiles for summary:',
            sanitizeErrorForLog(childrenResult.reason),
          );
        }
        if (settingsResult.status === 'fulfilled') {
          settings = settingsResult.value;
        } else {
          console.warn(
            '[Account] Failed loading family settings for summary:',
            sanitizeErrorForLog(settingsResult.reason),
          );
        }
      }

      familySummary = {
        consentStatus: consent.status,
        childCount,
        maxChildren: MAX_CHILD_PROFILES,
        childExitLock: settings.childExitLock,
        allowSiblingSwitch: settings.allowSiblingSwitch,
        emailVerified: Boolean(user.emailVerified),
      };
    }

    return {
      account: {
        name: user.name,
        email: user.email,
        emailVerified: Boolean(user.emailVerified),
      },
      roles,
      isAdmin: hasRole(roles, 'admin'),
      learnLayout,
      ageBand,
      isAdult: ageBand === '18_plus',
      lastSignInAt,
      familySummary,
    };
  };
}

export function _createAccountUpdateRolesAction(deps: AccountDeps = defaultAccountDeps) {
  return async (
    event: GuardEvent & {
      request: Request;
      cookies?: OptionalReadDeleteCookies;
      setHeaders?: (headers: Record<string, string>) => void;
    },
  ) => {
    const { user } = requireUser(event);
    if (await checkChildModeLock(deps, event)) {
      return fail(403, {
        roleError: CHILD_MODE_LOCKED_MESSAGE,
      });
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.accountMutations,
          subject: user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[Account]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many role changes in a short time. Please wait a few minutes and try again.',
      );
      return fail(rateLimitError.status, {
        roleError: rateLimitError.message,
      });
    }

    const formData = await event.request.formData();
    const parsed = parseAccountRolesForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        roleError: parsed.message,
      });
    }

    let ageBand: AgeBand | null = null;
    try {
      const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
      const canUseLocalsProfile =
        deps.controlDb === controlDb &&
        deps.tenantRouter === tenantDbRouter &&
        deps.secret === undefined &&
        typeof event.locals.getUserProfile === 'function';
      const profile = canUseLocalsProfile
        ? await event.locals.getUserProfile!(user.id)
        : await getOrRepairUserProfile(
            deps.controlDb,
            toExistingTenantRouter(requestTenantRouter),
            user.id,
          );
      if (profile && isAgeBand(profile.ageBand)) {
        ageBand = profile.ageBand;
      }
    } catch (err) {
      console.warn(
        '[Account] Failed loading user profile for role update:',
        sanitizeErrorForLog(err),
      );
    }

    if ((parsed.data.parent || parsed.data.instructor) && ageBand !== '18_plus') {
      return fail(400, {
        roleError: ADULT_ONLY_ROLES_MESSAGE,
      });
    }

    const currentRoles = await getUserRoles(deps.controlDb, user.id);

    if (parsed.data.parent && !hasRole(currentRoles, 'parent')) {
      await grantRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'parent',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
    } else if (!parsed.data.parent && hasRole(currentRoles, 'parent')) {
      await revokeRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'parent',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
      event.locals.invalidateFamilyRequestCache?.();
    }

    if (parsed.data.instructor && !hasRole(currentRoles, 'instructor')) {
      await grantRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'instructor',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
    } else if (!parsed.data.instructor && hasRole(currentRoles, 'instructor')) {
      await revokeRole(deps.controlDb, {
        targetUserId: user.id,
        role: 'instructor',
        actorUserId: user.id,
        actorLabel: 'Self-service',
      });
    }

    return {
      rolesSaved: true,
      roleMessage: 'Role settings updated.',
    };
  };
}

export function _createAccountUpdateLayoutAction(deps: AccountDeps = defaultAccountDeps) {
  return async (
    event: GuardEvent & {
      request: Request;
      cookies: Cookies;
      setHeaders?: (headers: Record<string, string>) => void;
    },
  ) => {
    const { user } = requireUser(event);
    if (await checkChildModeLock(deps, event)) {
      return fail(403, {
        layoutError: CHILD_MODE_LOCKED_MESSAGE,
      });
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.accountMutations,
          subject: user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[Account]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many layout changes in a short time. Please wait a few minutes and try again.',
      );
      return fail(rateLimitError.status, {
        layoutError: rateLimitError.message,
      });
    }

    const formData = await event.request.formData();
    const parsed = parseLearnLayoutForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, { layoutError: parsed.message });
    }

    event.cookies.set(_LEARN_LAYOUT_COOKIE, parsed.layout, {
      path: '/',
      sameSite: 'lax',
      httpOnly: false,
      secure: event.url.protocol === 'https:',
      maxAge: 60 * 60 * 24 * 365,
    });

    try {
      await updateUserLearnLayout(deps.controlDb, user.id, parsed.layout, now);
      event.locals.evictUserProfile?.(user.id);
    } catch (err) {
      console.warn('[Account] Failed syncing learnLayout to Control DB:', sanitizeErrorForLog(err));
    }

    return {
      layoutSaved: true,
      learnLayout: parsed.layout,
    };
  };
}

export function _createAccountResendVerificationAction(
  deps: Pick<AccountDeps, 'sendVerificationEmail' | 'rateLimitDb' | 'now' | 'secret'> & {
    readonly controlDb?: ControlDb;
    readonly tenantRouter?: ExistingTenantRouter;
  } = defaultAccountDeps,
) {
  return async (
    event: GuardEvent & {
      request: Request;
      cookies?: OptionalReadDeleteCookies;
      setHeaders?: (headers: Record<string, string>) => void;
    },
  ) => {
    const { user } = requireUser(event);
    if (
      await checkChildModeLock(
        {
          controlDb: deps.controlDb ?? controlDb,
          tenantRouter: deps.tenantRouter ?? tenantDbRouter,
          secret: deps.secret,
        },
        event,
      )
    ) {
      return fail(403, {
        verifyError: CHILD_MODE_LOCKED_MESSAGE,
      });
    }

    if (user.emailVerified) {
      return {
        verifyMessage: 'Your email address is already verified.',
      };
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.resendVerificationBurst,
          subject: user.id,
          now,
        },
        {
          ...RATE_LIMIT_POLICIES.resendVerificationWindow,
          subject: user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[Account]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Please wait a moment before requesting another verification email.',
      );
      return fail(rateLimitError.status, {
        verifyError: rateLimitError.message,
      });
    }

    const sendVerification =
      deps.sendVerificationEmail ??
      (({ email, headers }: { email: string; headers: Headers }) =>
        auth.api.sendVerificationEmail({
          body: { email },
          headers,
        }));

    try {
      await sendVerification({
        email: user.email,
        headers: event.request.headers,
      });
    } catch (err) {
      console.warn('[Account] Failed sending verification email:', sanitizeErrorForLog(err));
      return fail(502, {
        verifyError: 'We could not send a verification email right now. Please try again later.',
      });
    }

    return {
      verifyMessage: 'Verification email sent. Check your inbox for the link.',
    };
  };
}

export function _createAccountDeleteAction(deps: AccountDeps = defaultAccountDeps) {
  return async (
    event: GuardEvent & {
      request: Request;
      cookies: Cookies;
      setHeaders?: (headers: Record<string, string>) => void;
    },
  ) => {
    const { user } = requireUser(event);
    if (await checkChildModeLock(deps, event)) {
      return fail(403, {
        deleteError: CHILD_MODE_LOCKED_MESSAGE,
      });
    }

    const deletedEmail = user.email;
    const deletedName = user.name;
    const formData = await event.request.formData();
    const rawPassword = formData.get('password');

    if (typeof rawPassword !== 'string' || rawPassword.length === 0) {
      return fail(400, {
        deleteError: 'Please enter your current password to confirm account deletion.',
      });
    }

    if (rawPassword.length > MAX_PASSWORD_LENGTH || rawPassword.includes('\0')) {
      return fail(400, {
        deleteError: 'Incorrect password. Your account was not deleted.',
      });
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.deleteAccount,
          subject: user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[Account]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many deletion attempts. Please wait a few minutes and try again.',
      );
      return fail(rateLimitError.status, {
        deleteError: rateLimitError.message,
      });
    }

    const passwordValid = await verifyParentPassword(
      deps.controlDb,
      user.id,
      rawPassword,
      deps.verifyPassword ?? verifyPassword,
    );

    if (!passwordValid) {
      return fail(400, {
        deleteError: 'Incorrect password. Your account was not deleted.',
      });
    }

    let eraseResult;
    try {
      eraseResult = await eraseUserAccount(deps.controlDb, deps.tenantRouter, user.id);
    } catch (err) {
      console.error('[Account] Account erasure failed:', sanitizeErrorForLog(err));
      return fail(500, {
        deleteError:
          'We could not complete account deletion right now. Please try again or contact privacy@studytree.org.',
      });
    } finally {
      event.locals.evictTenantDb?.(user.id);
      event.locals.evictUserProfile?.(user.id);
      event.locals.invalidateFamilyRequestCache?.();
    }

    if (!eraseResult.ok) {
      if (eraseResult.code === 'LAST_ADMIN_PROTECTED') {
        return fail(400, {
          deleteError: 'Promote another administrator before deleting the last admin account.',
        });
      }
      return fail(404, {
        deleteError: 'Account could not be found.',
      });
    }

    const sendDeletedEmail = deps.sendAccountDeletedEmail ?? sendDefaultAccountDeletedEmail;
    try {
      await sendDeletedEmail({
        email: deletedEmail,
        displayName: deletedName,
      });
    } catch (err) {
      console.warn(
        '[Account] Failed sending account deletion confirmation email:',
        sanitizeErrorForLog(err),
      );
    }

    const signOut = deps.signOut ?? ((headers: Headers) => auth.api.signOut({ headers }));
    try {
      await signOut(event.request.headers);
    } catch {
      // Session row is already deleted by eraseUserAccount; clear session cookies explicitly below.
    }

    for (const cookieName of SESSION_COOKIE_NAMES) {
      event.cookies.delete(cookieName, { path: '/' });
    }
    clearActiveProfileCookie(event.cookies);

    redirect(303, '/?accountDeleted=1');
  };
}

export const load: PageServerLoad = _createAccountLoad();

export const actions: Actions = {
  updateRoles: _createAccountUpdateRolesAction(),
  updateLayout: _createAccountUpdateLayoutAction(),
  resendVerification: _createAccountResendVerificationAction(),
  deleteAccount: _createAccountDeleteAction(),
};
