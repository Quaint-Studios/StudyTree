import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { ORIGIN } from '$app/env/private';
import { hasRole, isAgeBand, normalizeRoles, type AgeBand } from '#lib/domain/auth/index.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  EMPTY_PARENTAL_CONSENT_SUMMARY,
  MAX_CHILD_PROFILES,
  isChildProfileId,
  parseCreateChildInput,
  parseFamilySettingsInput,
  type ChildProfileSummary,
  type FamilySettings,
  type ParentalConsentSummary,
} from '#lib/domain/family/index.ts';
import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
import { resolveTrustedAuthOrigin } from '#lib/server/auth/index.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { getOrRepairUserProfile } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { parentalConsent } from '#lib/server/db/control/schema.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import {
  emailSender,
  renderChildProfileAddedTemplate,
  renderParentalConsentRequestTemplate,
  type TransactionalEmailMessage,
} from '#lib/server/email/index.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  clearActiveProfileCookie,
  resolveSessionFamilyState,
  verifyParentPassword,
  type PasswordVerifier,
} from '#lib/server/family/guard.ts';
import {
  cancelPendingParentalConsent,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
  deleteChildProfile,
  getFamilySettings,
  getParentalConsent,
  listChildProfiles,
  revokeParentalConsentAndDeleteChildren,
  upsertFamilySettings,
} from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { listAllLessonProgress } from '#lib/server/progress/store.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

const ADULT_PARENT_REQUIRED_MESSAGE =
  'Adult parent access is required to manage family profiles and settings.';

type OptionalReadDeleteCookies = Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;

export type FamilyActionName =
  | 'requestConsent'
  | 'resendConsent'
  | 'cancelConsent'
  | 'createChild'
  | 'deleteChild'
  | 'updateSettings'
  | 'revokeConsent';

export type FamilyTenantRouter =
  | Pick<TenantDbRouter, 'getExistingTenantDb' | 'getOrProvisionTenantDb'>
  | (Pick<TenantDbRouter, 'getTenantDb'> &
      Partial<Pick<TenantDbRouter, 'getExistingTenantDb' | 'getOrProvisionTenantDb'>>);

export interface FamilyPageDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: FamilyTenantRouter;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
  readonly getOrigin?: () => string | undefined;
  readonly sendEmail?: (message: TransactionalEmailMessage) => Promise<unknown>;
  readonly verifyPassword?: PasswordVerifier;
}

export interface FamilyChildWithProgress extends ChildProfileSummary {
  readonly lessonProgressById: Record<string, LessonProgressSummary>;
}

export interface FamilyPageData {
  readonly emailVerified: boolean;
  readonly parentEmail: string;
  readonly consent: ParentalConsentSummary;
  readonly children: readonly FamilyChildWithProgress[];
  readonly familySettings: FamilySettings;
  readonly maxChildren: number;
  readonly consentConfirmedBanner: boolean;
}

interface AuthorizedParentContext {
  readonly user: NonNullable<App.Locals['user']>;
  readonly tenantRouter: FamilyTenantRouter;
}

type FamilyActionEvent = GuardEvent & {
  readonly request: Request;
  readonly cookies?: OptionalReadDeleteCookies;
  readonly setHeaders?: (headers: Record<string, string>) => void;
};

const defaultFamilyPageDeps: FamilyPageDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
  getOrigin: () => ORIGIN,
  sendEmail: (message) => emailSender.send(message),
};

async function openExistingTenantDb(
  router: FamilyTenantRouter,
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

async function openOrProvisionTenantDb(
  router: FamilyTenantRouter,
  userId: string,
): Promise<TenantDb> {
  if ('getOrProvisionTenantDb' in router && typeof router.getOrProvisionTenantDb === 'function') {
    return router.getOrProvisionTenantDb(userId);
  }
  if ('getTenantDb' in router && typeof router.getTenantDb === 'function') {
    return router.getTenantDb(userId);
  }
  throw new Error('Tenant router does not support provisioning.');
}

async function isAuthorizedAdultParent(
  deps: FamilyPageDeps,
  locals: GuardEvent['locals'],
  requestTenantRouter: FamilyTenantRouter,
  userId: string,
  roles: readonly string[],
): Promise<boolean> {
  const normalizedRoles = normalizeRoles(roles);
  if (!hasRole(normalizedRoles, 'parent')) {
    return false;
  }

  const canUseLocalsProfile =
    deps.controlDb === controlDb &&
    deps.tenantRouter === tenantDbRouter &&
    deps.secret === undefined &&
    typeof locals.getUserProfile === 'function';

  let ageBand: AgeBand | null = null;
  try {
    const profile = canUseLocalsProfile
      ? await locals.getUserProfile!(userId)
      : await getOrRepairUserProfile(
          deps.controlDb,
          { getExistingTenantDb: (uid) => openExistingTenantDb(requestTenantRouter, uid) },
          userId,
        );
    if (profile && isAgeBand(profile.ageBand)) {
      ageBand = profile.ageBand;
    }
  } catch (err) {
    console.warn(
      '[Family] Failed loading user profile for adult parent gate:',
      sanitizeErrorForLog(err),
    );
  }

  return ageBand === '18_plus';
}

function parseCheckboxBoolean(raw: FormDataEntryValue | null): unknown {
  if (raw === null || raw === '' || raw === 'off' || raw === 'false') {
    return false;
  }
  if (raw === 'on' || raw === 'true') {
    return true;
  }
  return raw;
}

const FORBIDDEN_PROGRESS_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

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

function groupProgressByProfile(
  entries: readonly LessonProgressSummary[],
): Map<string, Record<string, LessonProgressSummary>> {
  const grouped = new Map<string, Record<string, LessonProgressSummary>>();
  for (const entry of entries) {
    let bucket = grouped.get(entry.profileId);
    if (!bucket) {
      bucket = {};
      grouped.set(entry.profileId, bucket);
    }
    setLessonProgressEntry(bucket, entry.lessonId, entry);
  }
  return grouped;
}

async function sendParentalConsentEmail(
  deps: FamilyPageDeps,
  input: {
    readonly email: string;
    readonly displayName: string;
    readonly rawToken: string;
  },
): Promise<void> {
  const getOrigin = deps.getOrigin ?? (() => ORIGIN);
  const safeOrigin = resolveTrustedAuthOrigin(getOrigin());
  const confirmUrl = `${safeOrigin}/family/consent?token=${encodeURIComponent(input.rawToken)}`;
  const rendered = renderParentalConsentRequestTemplate({
    displayName: input.displayName,
    confirmUrl,
  });
  const send =
    deps.sendEmail ?? ((message: TransactionalEmailMessage) => emailSender.send(message));
  await send({
    to: input.email,
    subject: rendered.subject,
    html: rendered.html,
    text: rendered.text,
  });
}

export function _createFamilyLoad(deps: FamilyPageDeps = defaultFamilyPageDeps) {
  return async (
    event: GuardEvent & { readonly cookies?: OptionalReadDeleteCookies },
  ): Promise<FamilyPageData> => {
    const { user, roles } = requireUser(event);
    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
    const requestDeps =
      requestTenantRouter === deps.tenantRouter
        ? deps
        : { ...deps, tenantRouter: requestTenantRouter };
    const canUseRequestLocalsCache =
      deps.controlDb === controlDb &&
      deps.tenantRouter === tenantDbRouter &&
      deps.secret === undefined;

    const familyState = await resolveSessionFamilyState(requestDeps, {
      locals: event.locals,
      cookies: event.cookies,
    });
    if (familyState.shouldClearCookie) {
      clearActiveProfileCookie(event.cookies);
    }
    if (familyState.isChildModeLocked) {
      redirect(303, '/learn');
    }

    if (!(await isAuthorizedAdultParent(deps, event.locals, requestTenantRouter, user.id, roles))) {
      redirect(303, '/account');
    }

    const [consentResult, tenantResult] = await Promise.allSettled([
      canUseRequestLocalsCache && typeof event.locals.getParentalConsent === 'function'
        ? event.locals.getParentalConsent(user.id)
        : getParentalConsent(deps.controlDb, user.id),
      openExistingTenantDb(requestTenantRouter, user.id),
    ]);

    let consent: ParentalConsentSummary = { ...EMPTY_PARENTAL_CONSENT_SUMMARY };
    if (consentResult.status === 'fulfilled') {
      consent = consentResult.value;
    } else {
      console.warn(
        '[Family] Failed loading parental consent state:',
        sanitizeErrorForLog(consentResult.reason),
      );
    }

    let rawChildren: readonly ChildProfileSummary[] = [];
    let progressByProfile = new Map<string, Record<string, LessonProgressSummary>>();
    let familySettings: FamilySettings = { ...DEFAULT_FAMILY_SETTINGS };

    if (tenantResult.status === 'rejected') {
      console.warn(
        '[Family] Failed opening existing tenant DB for family dashboard:',
        sanitizeErrorForLog(tenantResult.reason),
      );
    } else if (tenantResult.value !== null) {
      const tenantDb = tenantResult.value;
      const [childrenResult, progressResult, settingsResult] = await Promise.allSettled([
        listChildProfiles(tenantDb),
        listAllLessonProgress(tenantDb),
        canUseRequestLocalsCache && typeof event.locals.getFamilySettings === 'function'
          ? event.locals.getFamilySettings(user.id)
          : getFamilySettings(tenantDb, user.id),
      ]);

      if (childrenResult.status === 'fulfilled') {
        rawChildren = childrenResult.value;
      } else {
        console.warn(
          '[Family] Failed loading child profiles:',
          sanitizeErrorForLog(childrenResult.reason),
        );
      }

      if (progressResult.status === 'fulfilled') {
        progressByProfile = groupProgressByProfile(progressResult.value);
      } else {
        console.warn(
          '[Family] Failed loading child lesson progress:',
          sanitizeErrorForLog(progressResult.reason),
        );
      }

      if (settingsResult.status === 'fulfilled') {
        familySettings = settingsResult.value;
      } else {
        console.warn(
          '[Family] Failed loading family safety settings:',
          sanitizeErrorForLog(settingsResult.reason),
        );
      }
    }

    const children: FamilyChildWithProgress[] = rawChildren.map((child) => ({
      ...child,
      lessonProgressById: progressByProfile.get(child.id) ?? {},
    }));

    return {
      emailVerified: Boolean(user.emailVerified),
      parentEmail: user.email,
      consent,
      children,
      familySettings,
      maxChildren: MAX_CHILD_PROFILES,
      consentConfirmedBanner: event.url.searchParams.get('consent') === 'confirmed',
    };
  };
}

export function _createFamilyActions(deps: FamilyPageDeps = defaultFamilyPageDeps) {
  const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
  const nowFn = deps.now ?? (() => new Date());

  async function requireAuthorizedParentAction(
    event: FamilyActionEvent,
    action: FamilyActionName,
  ): Promise<
    | { readonly ok: true; readonly context: AuthorizedParentContext }
    | {
        readonly ok: false;
        readonly failure: ReturnType<typeof fail<{ action: FamilyActionName; error: string }>>;
      }
  > {
    const { user, roles } = requireUser(event);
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
      return {
        ok: false,
        failure: fail(403, {
          action,
          error: CHILD_MODE_LOCKED_MESSAGE,
        }),
      };
    }

    if (!(await isAuthorizedAdultParent(deps, event.locals, requestTenantRouter, user.id, roles))) {
      return {
        ok: false,
        failure: fail(403, {
          action,
          error: ADULT_PARENT_REQUIRED_MESSAGE,
        }),
      };
    }

    return {
      ok: true,
      context: {
        user,
        tenantRouter: requestTenantRouter,
      },
    };
  }

  return {
    requestConsent: async (event: FamilyActionEvent) => {
      const authResult = await requireAuthorizedParentAction(event, 'requestConsent');
      if (!authResult.ok) {
        return authResult.failure;
      }
      const { user } = authResult.context;

      if (!user.emailVerified) {
        return fail(400, {
          action: 'requestConsent' as const,
          error: 'Verify your email address before requesting parental consent.',
        });
      }

      const formData = await event.request.formData();
      if (formData.get('agreed') !== 'on') {
        return fail(400, {
          action: 'requestConsent' as const,
          error: 'Please review and confirm the parental consent notice before continuing.',
        });
      }

      const now = nowFn();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyConsentEmailBurst,
            subject: user.id,
            now,
          },
          {
            ...RATE_LIMIT_POLICIES.familyConsentEmailWindow,
            subject: user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Family]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Please wait a moment before requesting another parental consent email.',
        );
        return fail(rateLimitError.status, {
          action: 'requestConsent' as const,
          error: rateLimitError.message,
        });
      }

      const pending = await createOrRefreshPendingParentalConsent(deps.controlDb, user.id, now);
      if (!pending.ok) {
        return fail(409, {
          action: 'requestConsent' as const,
          error: pending.message,
        });
      }

      try {
        await sendParentalConsentEmail(deps, {
          email: user.email,
          displayName: user.name,
          rawToken: pending.rawToken,
        });
      } catch (err) {
        console.warn('[Family] Failed sending parental consent email:', sanitizeErrorForLog(err));
        return fail(502, {
          action: 'requestConsent' as const,
          error: 'We could not send the parental consent email right now. Please try again later.',
        });
      }

      event.locals.invalidateFamilyRequestCache?.();
      return {
        ok: true,
        action: 'requestConsent' as const,
        consent: pending.consent,
        message: 'Parental consent email sent. Check your inbox to confirm.',
      };
    },

    resendConsent: async (event: FamilyActionEvent) => {
      const authResult = await requireAuthorizedParentAction(event, 'resendConsent');
      if (!authResult.ok) {
        return authResult.failure;
      }
      const { user } = authResult.context;

      if (!user.emailVerified) {
        return fail(400, {
          action: 'resendConsent' as const,
          error: 'Verify your email address before requesting parental consent.',
        });
      }

      const existing = await getParentalConsent(deps.controlDb, user.id);
      if (existing.status !== 'pending') {
        return fail(400, {
          action: 'resendConsent' as const,
          error: 'There is no pending parental consent request to resend.',
        });
      }

      const now = nowFn();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyConsentEmailBurst,
            subject: user.id,
            now,
          },
          {
            ...RATE_LIMIT_POLICIES.familyConsentEmailWindow,
            subject: user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Family]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Please wait a moment before requesting another parental consent email.',
        );
        return fail(rateLimitError.status, {
          action: 'resendConsent' as const,
          error: rateLimitError.message,
        });
      }

      const refreshed = await createOrRefreshPendingParentalConsent(deps.controlDb, user.id, now);
      if (!refreshed.ok) {
        return fail(409, {
          action: 'resendConsent' as const,
          error: refreshed.message,
        });
      }

      try {
        await sendParentalConsentEmail(deps, {
          email: user.email,
          displayName: user.name,
          rawToken: refreshed.rawToken,
        });
      } catch (err) {
        console.warn('[Family] Failed resending parental consent email:', sanitizeErrorForLog(err));
        return fail(502, {
          action: 'resendConsent' as const,
          error: 'We could not send the parental consent email right now. Please try again later.',
        });
      }

      event.locals.invalidateFamilyRequestCache?.();
      return {
        ok: true,
        action: 'resendConsent' as const,
        consent: refreshed.consent,
        message: 'A fresh parental consent email has been sent.',
      };
    },

    cancelConsent: async (event: FamilyActionEvent) => {
      const authResult = await requireAuthorizedParentAction(event, 'cancelConsent');
      if (!authResult.ok) {
        return authResult.failure;
      }
      const { user } = authResult.context;

      const now = nowFn();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyMutations,
            subject: user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Family]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Too many family updates in a short time. Please wait a few minutes and try again.',
        );
        return fail(rateLimitError.status, {
          action: 'cancelConsent' as const,
          error: rateLimitError.message,
        });
      }

      const canceled = await cancelPendingParentalConsent(deps.controlDb, user.id);
      event.locals.invalidateFamilyRequestCache?.();
      return {
        ok: true,
        action: 'cancelConsent' as const,
        canceled,
        message: canceled
          ? 'Pending parental consent request canceled.'
          : 'No pending parental consent request was active.',
      };
    },

    createChild: async (event: FamilyActionEvent) => {
      const authResult = await requireAuthorizedParentAction(event, 'createChild');
      if (!authResult.ok) {
        return authResult.failure;
      }
      const { user, tenantRouter } = authResult.context;

      const now = nowFn();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyMutations,
            subject: user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Family]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Too many family updates in a short time. Please wait a few minutes and try again.',
        );
        return fail(rateLimitError.status, {
          action: 'createChild' as const,
          error: rateLimitError.message,
        });
      }

      const consent = await getParentalConsent(deps.controlDb, user.id);
      if (consent.status !== 'active') {
        return fail(403, {
          action: 'createChild' as const,
          error: 'Active parental consent is required before adding a child profile.',
        });
      }

      const formData = await event.request.formData();
      const parsed = parseCreateChildInput({
        nickname: formData.get('nickname'),
        avatarIcon: formData.get('avatarIcon'),
        avatarColor: formData.get('avatarColor'),
      });
      if (!parsed.ok) {
        return fail(400, {
          action: 'createChild' as const,
          error: parsed.error,
        });
      }

      const tenantDb = await openOrProvisionTenantDb(tenantRouter, user.id);
      const created = await createChildProfile(tenantDb, parsed.data, now);
      if (!created.ok) {
        return fail(400, {
          action: 'createChild' as const,
          error: created.message,
        });
      }

      event.locals.invalidateFamilyRequestCache?.();

      try {
        const getOrigin = deps.getOrigin ?? (() => ORIGIN);
        const familyUrl = `${resolveTrustedAuthOrigin(getOrigin())}/family`;
        const rendered = renderChildProfileAddedTemplate({
          displayName: user.name,
          childNickname: created.child.nickname,
          familyUrl,
        });
        const send =
          deps.sendEmail ?? ((message: TransactionalEmailMessage) => emailSender.send(message));
        await send({
          to: user.email,
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
        });
      } catch (err) {
        console.warn(
          '[Family] Failed sending child profile added email:',
          sanitizeErrorForLog(err),
        );
      }

      return {
        ok: true,
        action: 'createChild' as const,
        child: created.child,
        message: `Added ${created.child.nickname}'s learner profile.`,
      };
    },

    deleteChild: async (event: FamilyActionEvent) => {
      const authResult = await requireAuthorizedParentAction(event, 'deleteChild');
      if (!authResult.ok) {
        return authResult.failure;
      }
      const { user, tenantRouter } = authResult.context;

      const now = nowFn();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyMutations,
            subject: user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Family]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Too many family updates in a short time. Please wait a few minutes and try again.',
        );
        return fail(rateLimitError.status, {
          action: 'deleteChild' as const,
          error: rateLimitError.message,
        });
      }

      const formData = await event.request.formData();
      const rawChildId = formData.get('childId');
      if (!isChildProfileId(rawChildId)) {
        return fail(400, {
          action: 'deleteChild' as const,
          error: 'Invalid child profile identifier.',
        });
      }

      const tenantDb = await openExistingTenantDb(tenantRouter, user.id);
      if (!tenantDb) {
        return fail(404, {
          action: 'deleteChild' as const,
          error: 'Child profile was not found.',
        });
      }

      const deleted = await deleteChildProfile(tenantDb, rawChildId);
      if (!deleted) {
        return fail(404, {
          action: 'deleteChild' as const,
          error: 'Child profile was not found.',
        });
      }

      event.locals.invalidateFamilyRequestCache?.();
      return {
        ok: true,
        action: 'deleteChild' as const,
        deletedChildId: rawChildId,
        message: 'Child profile and lesson progress deleted.',
      };
    },

    updateSettings: async (event: FamilyActionEvent) => {
      const authResult = await requireAuthorizedParentAction(event, 'updateSettings');
      if (!authResult.ok) {
        return authResult.failure;
      }
      const { user, tenantRouter } = authResult.context;

      const now = nowFn();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyMutations,
            subject: user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Family]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Too many family updates in a short time. Please wait a few minutes and try again.',
        );
        return fail(rateLimitError.status, {
          action: 'updateSettings' as const,
          error: rateLimitError.message,
        });
      }

      const consent = await getParentalConsent(deps.controlDb, user.id);
      if (consent.status !== 'active') {
        return fail(403, {
          action: 'updateSettings' as const,
          error: 'Active parental consent is required before updating family safety settings.',
        });
      }

      const formData = await event.request.formData();
      const parsed = parseFamilySettingsInput({
        childExitLock: formData.get('childExitLock'),
        allowSiblingSwitch: parseCheckboxBoolean(formData.get('allowSiblingSwitch')),
      });
      if (!parsed.ok) {
        return fail(400, {
          action: 'updateSettings' as const,
          error: parsed.error,
        });
      }

      const tenantDb = await openOrProvisionTenantDb(tenantRouter, user.id);
      const saved = await upsertFamilySettings(tenantDb, user.id, parsed.data, now);
      event.locals.invalidateFamilyRequestCache?.();
      return {
        ok: true,
        action: 'updateSettings' as const,
        familySettings: saved,
        message: 'Family safety settings updated.',
      };
    },

    revokeConsent: async (event: FamilyActionEvent) => {
      const authResult = await requireAuthorizedParentAction(event, 'revokeConsent');
      if (!authResult.ok) {
        return authResult.failure;
      }
      const { user, tenantRouter } = authResult.context;

      const formData = await event.request.formData();
      const rawPassword = formData.get('password');
      if (typeof rawPassword !== 'string' || rawPassword.length === 0) {
        return fail(400, {
          action: 'revokeConsent' as const,
          error: 'Enter your current password to revoke parental consent.',
        });
      }

      const now = nowFn();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyUnlock,
            subject: user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[Family]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Too many verification attempts. Please wait a few minutes and try again.',
        );
        return fail(rateLimitError.status, {
          action: 'revokeConsent' as const,
          error: rateLimitError.message,
        });
      }

      const passwordValid = await verifyParentPassword(
        deps.controlDb,
        user.id,
        rawPassword,
        deps.verifyPassword,
      );
      if (!passwordValid) {
        return fail(401, {
          action: 'revokeConsent' as const,
          error: 'Incorrect password. Parental consent was not revoked.',
        });
      }

      const tenantDb = await openExistingTenantDb(tenantRouter, user.id);
      let revoked: {
        readonly consentRevoked: boolean;
        readonly childrenDeleted: number;
        readonly progressDeleted: number;
      };
      if (tenantDb) {
        revoked = await revokeParentalConsentAndDeleteChildren(deps.controlDb, tenantDb, user.id);
      } else {
        const deletedConsent = await deps.controlDb
          .delete(parentalConsent)
          .where(eq(parentalConsent.userId, user.id))
          .returning({ userId: parentalConsent.userId });
        revoked = {
          consentRevoked: deletedConsent.length > 0,
          childrenDeleted: 0,
          progressDeleted: 0,
        };
      }

      clearActiveProfileCookie(event.cookies);
      event.locals.invalidateFamilyRequestCache?.();

      return {
        ok: true,
        action: 'revokeConsent' as const,
        ...revoked,
        message: 'Parental consent revoked and all child profiles deleted.',
      };
    },
  };
}

export const load: PageServerLoad = _createFamilyLoad();

export const actions: Actions = _createFamilyActions();
