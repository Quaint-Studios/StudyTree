import type { Cookies } from '@sveltejs/kit';
import { hasRole, isAgeBand, normalizeRoles, type AgeBand } from '#lib/domain/auth/index.ts';
import {
  isChildExitLockMode,
  isChildProfileId,
  type ChildExitLockMode,
} from '#lib/domain/family/index.ts';
import { getOrRepairUserProfile } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
} from '#lib/server/db/tenant/router.ts';
import {
  clearActiveProfileCookie,
  resolveSessionFamilyState,
  setActiveProfileCookie,
  verifyParentPassword,
  type PasswordVerifier,
} from '#lib/server/family/guard.ts';
import {
  createMathExitChallenge,
  signActiveProfileCookie,
  verifyMathExitChallenge,
  type ExistingTenantRouter,
} from '#lib/server/family/session.ts';
import { getChildProfile, getParentalConsent } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { RequestHandler } from './$types';

export const _MAX_SWITCH_PAYLOAD_BYTES = 2048;

const textEncoder = new TextEncoder();

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const ALLOWED_CHILD_TARGET_KEYS: ReadonlySet<string> = new Set(['target', 'childId']);

const ALLOWED_SELF_TARGET_KEYS: ReadonlySet<string> = new Set([
  'target',
  'password',
  'challengeToken',
  'answer',
  'preview',
  'previewLockMode',
]);

export interface FamilySwitchDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: ExistingTenantRouter;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
  readonly verifyPassword?: PasswordVerifier;
}

export interface FamilySwitchGetEvent {
  readonly locals: Pick<App.Locals, 'user' | 'session'>;
}

export interface FamilySwitchPostEvent {
  readonly locals: Pick<App.Locals, 'user' | 'session' | 'roles'> &
    Partial<
      Pick<
        App.Locals,
        | 'getExistingTenantDb'
        | 'getOrProvisionTenantDb'
        | 'getTenantDb'
        | 'getUserProfile'
        | 'getParentalConsent'
        | 'getActiveLearnerContext'
        | 'getFamilySettings'
        | 'invalidateFamilyRequestCache'
      >
    >;
  readonly request: Request;
  readonly cookies: Pick<Cookies, 'get' | 'set' | 'delete'>;
  readonly url: URL;
}

const defaultFamilySwitchDeps: FamilySwitchDeps = {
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

function exceedsDeclaredContentLength(request: Request): boolean {
  const rawLength = request.headers.get('content-length');
  if (rawLength === null) {
    return false;
  }
  const trimmed = rawLength.trim();
  if (!/^\d+$/.test(trimmed)) {
    return false;
  }
  const declaredBytes = Number(trimmed);
  return !Number.isSafeInteger(declaredBytes) || declaredBytes > _MAX_SWITCH_PAYLOAD_BYTES;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function validateAllowedKeys(
  record: Record<string, unknown>,
  allowedKeys: ReadonlySet<string>,
): string | null {
  for (const key of Object.getOwnPropertyNames(record)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      return 'Payload contains a forbidden property.';
    }
    if (!allowedKeys.has(key)) {
      return 'Payload contains an unsupported property.';
    }
  }
  if (Object.getOwnPropertySymbols(record).length > 0) {
    return 'Payload contains an unsupported property.';
  }
  return null;
}

async function isAuthorizedAdultParent(
  deps: FamilySwitchDeps,
  locals: FamilySwitchPostEvent['locals'],
  requestTenantRouter: ExistingTenantRouter,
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
      '[FamilySwitch] Failed loading user profile for adult parent check:',
      sanitizeErrorForLog(err),
    );
  }

  return ageBand === '18_plus';
}

async function verifyExitLockChallenge(
  deps: FamilySwitchDeps,
  input: {
    readonly lockMode: ChildExitLockMode;
    readonly userId: string;
    readonly sessionId: string;
    readonly password: string | undefined;
    readonly challengeToken: string | undefined;
    readonly answer: string | number | undefined;
    readonly now: Date;
  },
): Promise<
  { readonly ok: true } | { readonly ok: false; readonly status: 400 | 401; readonly error: string }
> {
  if (input.lockMode === 'none') {
    return { ok: true };
  }

  if (input.lockMode === 'password') {
    const valid = await verifyParentPassword(
      deps.controlDb,
      input.userId,
      input.password ?? '',
      deps.verifyPassword,
    );
    if (!valid) {
      return {
        ok: false,
        status: 401,
        error: 'Incorrect password.',
      };
    }
    return { ok: true };
  }

  const valid = await verifyMathExitChallenge(
    input.challengeToken ?? '',
    input.answer ?? '',
    input.sessionId,
    input.now,
    deps.secret,
  );
  if (!valid) {
    return {
      ok: false,
      status: 400,
      error: 'Incorrect answer or expired challenge. Please try again.',
    };
  }
  return { ok: true };
}

export function _createFamilySwitchGetHandler(deps: FamilySwitchDeps = defaultFamilySwitchDeps) {
  return async ({ locals }: FamilySwitchGetEvent): Promise<Response> => {
    if (!locals.user || !locals.session) {
      return Response.json(
        { error: 'Authentication required.' },
        { status: 401, headers: BASE_HEADERS },
      );
    }

    try {
      const now = deps.now ? deps.now() : new Date();
      const challenge = await createMathExitChallenge(locals.session.id, now, deps.secret);
      return Response.json(
        {
          challengeToken: challenge.challengeToken,
          a: challenge.a,
          b: challenge.b,
        },
        { status: 200, headers: BASE_HEADERS },
      );
    } catch (err) {
      console.warn('[FamilySwitch] Failed generating math challenge:', sanitizeErrorForLog(err));
      return Response.json(
        { error: 'Unable to create verification challenge right now.' },
        { status: 500, headers: BASE_HEADERS },
      );
    }
  };
}

export function _createFamilySwitchPostHandler(deps: FamilySwitchDeps = defaultFamilySwitchDeps) {
  return async ({ locals, request, cookies, url }: FamilySwitchPostEvent): Promise<Response> => {
    if (!locals.user || !locals.session) {
      return Response.json(
        { error: 'Authentication required.' },
        { status: 401, headers: BASE_HEADERS },
      );
    }

    if (exceedsDeclaredContentLength(request)) {
      return Response.json({ error: 'Payload too large.' }, { status: 413, headers: BASE_HEADERS });
    }

    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return Response.json(
        { error: 'Invalid JSON payload.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    if (textEncoder.encode(rawBody).byteLength > _MAX_SWITCH_PAYLOAD_BYTES) {
      return Response.json({ error: 'Payload too large.' }, { status: 413, headers: BASE_HEADERS });
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return Response.json(
        { error: 'Invalid JSON payload.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    if (!isPlainObject(parsedJson)) {
      return Response.json(
        { error: 'Payload must be a plain object.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const target = Object.prototype.hasOwnProperty.call(parsedJson, 'target')
      ? parsedJson.target
      : undefined;

    if (target !== 'child' && target !== 'self') {
      return Response.json(
        { error: 'Invalid profile switch target.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const keyError = validateAllowedKeys(
      parsedJson,
      target === 'child' ? ALLOWED_CHILD_TARGET_KEYS : ALLOWED_SELF_TARGET_KEYS,
    );
    if (keyError) {
      return Response.json({ error: keyError }, { status: 400, headers: BASE_HEADERS });
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, locals);
    const requestDeps =
      requestTenantRouter === deps.tenantRouter
        ? deps
        : { ...deps, tenantRouter: requestTenantRouter };

    const currentState = await resolveSessionFamilyState(requestDeps, {
      locals,
      cookies,
    });
    if (currentState.shouldClearCookie) {
      clearActiveProfileCookie(cookies);
    }

    if (target === 'child') {
      const childId = Object.prototype.hasOwnProperty.call(parsedJson, 'childId')
        ? parsedJson.childId
        : undefined;
      if (!isChildProfileId(childId)) {
        return Response.json(
          { error: 'Invalid child profile identifier.' },
          { status: 400, headers: BASE_HEADERS },
        );
      }

      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          {
            ...RATE_LIMIT_POLICIES.familyMutations,
            subject: locals.user.id,
            now,
          },
        ],
        { failMode: 'closed', logPrefix: '[FamilySwitch]' },
      );
      if (!rateLimit.allowed) {
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'Too many profile switches in a short time. Please try again shortly.',
        );
        return Response.json(
          { error: rateLimitError.message },
          {
            status: rateLimitError.status,
            headers: {
              ...BASE_HEADERS,
              'Retry-After': String(Math.max(1, Math.ceil(rateLimit.retryAfterSeconds))),
            },
          },
        );
      }

      const inLockedChildModeWithoutSiblingSwitch =
        (currentState.activeLearner.mode === 'child' &&
          currentState.familySettings.childExitLock !== 'none' &&
          !currentState.familySettings.allowSiblingSwitch) ||
        (currentState.activeLearner.mode === 'self' && currentState.isChildModeLocked);

      if (inLockedChildModeWithoutSiblingSwitch) {
        return Response.json(
          { error: 'Parent verification is required to switch profiles.' },
          { status: 403, headers: BASE_HEADERS },
        );
      }

      const canUseRequestLocalsCache =
        deps.controlDb === controlDb &&
        deps.tenantRouter === tenantDbRouter &&
        deps.secret === undefined;

      const allowed = await isAuthorizedAdultParent(
        deps,
        locals,
        requestTenantRouter,
        locals.user.id,
        locals.roles ?? [],
      );
      if (!allowed) {
        return Response.json(
          { error: 'Adult parent access is required to switch to a child profile.' },
          { status: 403, headers: BASE_HEADERS },
        );
      }

      try {
        const consent =
          canUseRequestLocalsCache && typeof locals.getParentalConsent === 'function'
            ? await locals.getParentalConsent(locals.user.id)
            : await getParentalConsent(deps.controlDb, locals.user.id);
        if (consent.status !== 'active') {
          return Response.json(
            { error: 'Active parental consent is required.' },
            { status: 403, headers: BASE_HEADERS },
          );
        }

        const tenantDb = await openExistingTenantDb(requestTenantRouter, locals.user.id);
        if (!tenantDb) {
          return Response.json(
            { error: 'Child profile not found.' },
            { status: 404, headers: BASE_HEADERS },
          );
        }

        const child = await getChildProfile(tenantDb, childId);
        if (!child) {
          return Response.json(
            { error: 'Child profile not found.' },
            { status: 404, headers: BASE_HEADERS },
          );
        }

        const signedValue = await signActiveProfileCookie(locals.session.id, child.id, deps.secret);
        setActiveProfileCookie(cookies, signedValue, url.protocol === 'https:');
        locals.invalidateFamilyRequestCache?.();

        return Response.json(
          { ok: true, mode: 'child', child },
          { status: 200, headers: BASE_HEADERS },
        );
      } catch (err) {
        console.warn('[FamilySwitch] Failed switching to child profile:', sanitizeErrorForLog(err));
        return Response.json(
          { error: 'Unable to switch learner profile right now.' },
          { status: 500, headers: BASE_HEADERS },
        );
      }
    }

    const rawPreview = Object.prototype.hasOwnProperty.call(parsedJson, 'preview')
      ? parsedJson.preview
      : undefined;
    if (rawPreview !== undefined && typeof rawPreview !== 'boolean') {
      return Response.json(
        { error: 'Preview flag must be a boolean.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const rawPreviewLockMode = Object.prototype.hasOwnProperty.call(parsedJson, 'previewLockMode')
      ? parsedJson.previewLockMode
      : undefined;
    if (rawPreviewLockMode !== undefined && !isChildExitLockMode(rawPreviewLockMode)) {
      return Response.json(
        { error: 'Choose a valid child exit lock mode.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const rawPassword = Object.prototype.hasOwnProperty.call(parsedJson, 'password')
      ? parsedJson.password
      : undefined;
    if (rawPassword !== undefined && typeof rawPassword !== 'string') {
      return Response.json(
        { error: 'Password must be a string.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const rawChallengeToken = Object.prototype.hasOwnProperty.call(parsedJson, 'challengeToken')
      ? parsedJson.challengeToken
      : undefined;
    if (rawChallengeToken !== undefined && typeof rawChallengeToken !== 'string') {
      return Response.json(
        { error: 'Challenge token must be a string.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const rawAnswer = Object.prototype.hasOwnProperty.call(parsedJson, 'answer')
      ? parsedJson.answer
      : undefined;
    if (rawAnswer !== undefined && typeof rawAnswer !== 'string' && typeof rawAnswer !== 'number') {
      return Response.json(
        { error: 'Challenge answer must be a string or number.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.familyUnlock,
          subject: locals.user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[FamilySwitch]' },
    );
    if (!rateLimit.allowed) {
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many unlock attempts. Please wait a few minutes and try again.',
      );
      return Response.json(
        { error: rateLimitError.message },
        {
          status: rateLimitError.status,
          headers: {
            ...BASE_HEADERS,
            'Retry-After': String(Math.max(1, Math.ceil(rateLimit.retryAfterSeconds))),
          },
        },
      );
    }

    if (rawPreview === true) {
      if (currentState.activeLearner.mode !== 'self' || currentState.isChildModeLocked) {
        return Response.json(
          { error: 'Exit lock preview is only available outside child mode.' },
          { status: 403, headers: BASE_HEADERS },
        );
      }

      const allowed = await isAuthorizedAdultParent(
        deps,
        locals,
        requestTenantRouter,
        locals.user.id,
        locals.roles ?? [],
      );
      if (!allowed) {
        return Response.json(
          { error: 'Adult parent access is required.' },
          { status: 403, headers: BASE_HEADERS },
        );
      }

      if (!rawPreviewLockMode) {
        return Response.json(
          { error: 'Choose a valid child exit lock mode.' },
          { status: 400, headers: BASE_HEADERS },
        );
      }

      const verified = await verifyExitLockChallenge(deps, {
        lockMode: rawPreviewLockMode,
        userId: locals.user.id,
        sessionId: locals.session.id,
        password: rawPassword,
        challengeToken: rawChallengeToken,
        answer: rawAnswer,
        now,
      });
      if (!verified.ok) {
        return Response.json(
          { error: verified.error },
          { status: verified.status, headers: BASE_HEADERS },
        );
      }

      return Response.json({ ok: true, preview: true }, { status: 200, headers: BASE_HEADERS });
    }

    if (currentState.activeLearner.mode === 'self' && !currentState.isChildModeLocked) {
      clearActiveProfileCookie(cookies);
      locals.invalidateFamilyRequestCache?.();
      return Response.json({ ok: true, mode: 'self' }, { status: 200, headers: BASE_HEADERS });
    }

    const verified = await verifyExitLockChallenge(deps, {
      lockMode: currentState.familySettings.childExitLock,
      userId: locals.user.id,
      sessionId: locals.session.id,
      password: rawPassword,
      challengeToken: rawChallengeToken,
      answer: rawAnswer,
      now,
    });
    if (!verified.ok) {
      return Response.json(
        { error: verified.error },
        { status: verified.status, headers: BASE_HEADERS },
      );
    }

    clearActiveProfileCookie(cookies);
    locals.invalidateFamilyRequestCache?.();
    return Response.json({ ok: true, mode: 'self' }, { status: 200, headers: BASE_HEADERS });
  };
}

export const GET: RequestHandler = _createFamilySwitchGetHandler();
export const POST: RequestHandler = _createFamilySwitchPostHandler();
