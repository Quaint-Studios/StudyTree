import { BETTER_AUTH_SECRET } from '$app/env/private';
import { hasRole, type Role } from '#lib/domain/auth/index.ts';
import type { ActiveLearnerContext } from '#lib/domain/family/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { getUserRoles } from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { getChildProfile, getParentalConsent } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

export const ACTIVE_PROFILE_COOKIE = 'st_active_profile';
export const MATH_EXIT_CHALLENGE_TTL_MS = 10 * 60 * 1000;

const COOKIE_VERSION = 'v1';
const CHALLENGE_VERSION = 'v1';
const COOKIE_HMAC_DOMAIN = 'studytree:active-profile:v1';
const CHALLENGE_HMAC_DOMAIN = 'studytree:math-exit-challenge:v1';
const VITEST_FALLBACK_SECRET = 'vitest-family-session-hmac-fallback-secret-do-not-use-in-prod';

const MAX_SESSION_ID_LENGTH = 128;
const MAX_COOKIE_VALUE_LENGTH = 256;
const MAX_CHALLENGE_TOKEN_LENGTH = 256;
const MAX_CACHED_KEYS = 8;

const SAFE_PROFILE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const MATH_A_PATTERN = /^[6-9]$/;
const MATH_B_PATTERN = /^[3-8]$/;
const EPOCH_MS_PATTERN = /^\d{1,16}$/;
const INTEGER_ANSWER_PATTERN = /^\d{1,4}$/;

const SELF_LEARNER_CONTEXT: ActiveLearnerContext = Object.freeze({
  mode: 'self',
  profileId: DEFAULT_PROGRESS_PROFILE_ID,
  child: null,
});

const textEncoder = new TextEncoder();
const hmacKeyCache = new Map<string, Promise<CryptoKey>>();

export type ExistingTenantRouter =
  | Pick<TenantDbRouter, 'getExistingTenantDb'>
  | (Pick<TenantDbRouter, 'getTenantDb'> & Partial<Pick<TenantDbRouter, 'getExistingTenantDb'>>);

export interface ActiveLearnerContextDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: ExistingTenantRouter;
  readonly secret?: string;
}

export interface ResolveActiveLearnerContextInput {
  readonly userId: string;
  readonly sessionId: string;
  readonly cookieValue: string | null | undefined;
  readonly roles?: readonly Role[];
}

export interface ResolveActiveLearnerContextResult {
  readonly context: ActiveLearnerContext;
  readonly shouldClearCookie: boolean;
}

export interface MathExitChallenge {
  readonly challengeToken: string;
  readonly a: number;
  readonly b: number;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function isValidSessionId(sessionId: unknown): sessionId is string {
  return (
    typeof sessionId === 'string' &&
    sessionId.length > 0 &&
    sessionId.length <= MAX_SESSION_ID_LENGTH &&
    sessionId === sessionId.trim() &&
    !sessionId.includes(':') &&
    !hasControlChars(sessionId)
  );
}

function resolveHmacSecret(secretOverride?: string): string {
  const candidate = (secretOverride ?? BETTER_AUTH_SECRET ?? '').trim();
  if (candidate.length > 0) {
    return candidate;
  }
  if (import.meta.env.VITEST) {
    return VITEST_FALLBACK_SECRET;
  }
  throw new Error('Family session signing requires BETTER_AUTH_SECRET.');
}

function getHmacKey(secret: string): Promise<CryptoKey> {
  const cached = hmacKeyCache.get(secret);
  if (cached) {
    return cached;
  }
  if (hmacKeyCache.size >= MAX_CACHED_KEYS) {
    hmacKeyCache.clear();
  }
  const keyPromise = crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  hmacKeyCache.set(secret, keyPromise);
  return keyPromise;
}

function bytesToHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let output = '';
  for (let i = 0; i < bytes.length; i += 1) {
    output += bytes[i]!.toString(16).padStart(2, '0');
  }
  return output;
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacHex(payload: string, secretOverride?: string): Promise<string> {
  const secret = resolveHmacSecret(secretOverride);
  const key = await getHmacKey(secret);
  const signature = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payload));
  return bytesToHex(signature);
}

function randomIntInclusive(min: number, max: number): number {
  const span = max - min + 1;
  const maxUnbiased = Math.floor(256 / span) * span;
  const buf = new Uint8Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    const sample = buf[0]!;
    if (sample < maxUnbiased) {
      return min + (sample % span);
    }
  }
}

/**
 * Signs an active learner profile cookie value bound via HMAC-SHA256 to the current session ID.
 */
export async function signActiveProfileCookie(
  sessionId: string,
  profileId: string,
  secret?: string,
): Promise<string> {
  if (!isValidSessionId(sessionId)) {
    throw new Error('Invalid session identifier.');
  }
  if (typeof profileId !== 'string' || !SAFE_PROFILE_ID_PATTERN.test(profileId)) {
    throw new Error('Invalid profile identifier.');
  }

  const signature = await computeHmacHex(`${COOKIE_HMAC_DOMAIN}:${sessionId}:${profileId}`, secret);
  return `${COOKIE_VERSION}.${profileId}.${signature}`;
}

/**
 * Verifies an active learner profile cookie against the current session ID using constant-time
 * HMAC comparison. Returns the verified profile ID or null on any invalid or mismatched input.
 */
export async function verifyActiveProfileCookie(
  cookieValue: string | null | undefined,
  sessionId: string,
  secret?: string,
): Promise<string | null> {
  if (
    typeof cookieValue !== 'string' ||
    cookieValue.length === 0 ||
    cookieValue.length > MAX_COOKIE_VALUE_LENGTH ||
    hasControlChars(cookieValue) ||
    !isValidSessionId(sessionId)
  ) {
    return null;
  }

  const parts = cookieValue.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [version, profileId, providedSignature] = parts;
  if (
    version !== COOKIE_VERSION ||
    !profileId ||
    !SAFE_PROFILE_ID_PATTERN.test(profileId) ||
    !providedSignature ||
    !SHA256_HEX_PATTERN.test(providedSignature)
  ) {
    return null;
  }

  const expectedSignature = await computeHmacHex(
    `${COOKIE_HMAC_DOMAIN}:${sessionId}:${profileId}`,
    secret,
  );
  if (!constantTimeEqualHex(providedSignature, expectedSignature)) {
    return null;
  }

  return profileId;
}

/**
 * Resolves the active learner context for an authenticated request by verifying the per-session
 * active-profile cookie, confirming active parental consent, and verifying the child profile
 * still exists in the parent's isolated tenant database.
 */
export async function resolveActiveLearnerContext(
  deps: ActiveLearnerContextDeps,
  input: ResolveActiveLearnerContextInput,
): Promise<ResolveActiveLearnerContextResult> {
  if (!input.cookieValue) {
    return {
      context: SELF_LEARNER_CONTEXT,
      shouldClearCookie: false,
    };
  }

  const verifiedProfileId = await verifyActiveProfileCookie(
    input.cookieValue,
    input.sessionId,
    deps.secret,
  );
  if (!verifiedProfileId) {
    return {
      context: SELF_LEARNER_CONTEXT,
      shouldClearCookie: true,
    };
  }

  try {
    const roles =
      input.roles !== undefined ? input.roles : await getUserRoles(deps.controlDb, input.userId);
    if (!hasRole(roles, 'parent')) {
      return {
        context: SELF_LEARNER_CONTEXT,
        shouldClearCookie: true,
      };
    }

    const consent = await getParentalConsent(deps.controlDb, input.userId);
    if (consent.status !== 'active') {
      return {
        context: SELF_LEARNER_CONTEXT,
        shouldClearCookie: true,
      };
    }

    const tenantDb =
      'getExistingTenantDb' in deps.tenantRouter &&
      typeof deps.tenantRouter.getExistingTenantDb === 'function'
        ? await deps.tenantRouter.getExistingTenantDb(input.userId)
        : 'getTenantDb' in deps.tenantRouter && typeof deps.tenantRouter.getTenantDb === 'function'
          ? await deps.tenantRouter.getTenantDb(input.userId)
          : null;
    if (!tenantDb) {
      return {
        context: SELF_LEARNER_CONTEXT,
        shouldClearCookie: true,
      };
    }

    const child = await getChildProfile(tenantDb, verifiedProfileId);
    if (!child) {
      return {
        context: SELF_LEARNER_CONTEXT,
        shouldClearCookie: true,
      };
    }

    return {
      context: {
        mode: 'child',
        profileId: child.id,
        child,
      },
      shouldClearCookie: false,
    };
  } catch (err) {
    console.warn(
      '[FamilySession] Failed to resolve active child profile context:',
      sanitizeErrorForLog(err),
    );
    return {
      context: SELF_LEARNER_CONTEXT,
      shouldClearCookie: false,
    };
  }
}

/**
 * Generates a short-lived signed multiplication exit challenge (`a * b`) bound to the current
 * session ID (`a` in 6..9, `b` in 3..8, 10-minute TTL).
 */
export async function createMathExitChallenge(
  sessionId: string,
  now: Date = new Date(),
  secret?: string,
): Promise<MathExitChallenge> {
  if (!isValidSessionId(sessionId)) {
    throw new Error('Invalid session identifier.');
  }
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new Error('Invalid timestamp.');
  }

  const a = randomIntInclusive(6, 9);
  const b = randomIntInclusive(3, 8);
  const exp = Math.trunc(nowMs) + MATH_EXIT_CHALLENGE_TTL_MS;
  const signature = await computeHmacHex(
    `${CHALLENGE_HMAC_DOMAIN}:${sessionId}:${a}:${b}:${exp}`,
    secret,
  );

  return {
    challengeToken: `${CHALLENGE_VERSION}.${a}.${b}.${exp}.${signature}`,
    a,
    b,
  };
}

function parseMathAnswer(answer: number | string): number | null {
  if (typeof answer === 'number') {
    return Number.isSafeInteger(answer) && answer >= 0 && answer <= 9999 ? answer : null;
  }
  if (typeof answer === 'string') {
    const trimmed = answer.trim();
    if (!INTEGER_ANSWER_PATTERN.test(trimmed)) {
      return null;
    }
    return Number.parseInt(trimmed, 10);
  }
  return null;
}

/**
 * Verifies a signed multiplication exit challenge against the current session ID, expiry window,
 * and expected product. Fails closed on tampered, expired, wrong-session, or wrong-answer inputs.
 */
export async function verifyMathExitChallenge(
  challengeToken: string | null | undefined,
  answer: number | string,
  sessionId: string,
  now: Date = new Date(),
  secret?: string,
): Promise<boolean> {
  const nowMs = now.getTime();
  if (
    !Number.isFinite(nowMs) ||
    !isValidSessionId(sessionId) ||
    typeof challengeToken !== 'string' ||
    challengeToken.length === 0 ||
    challengeToken.length > MAX_CHALLENGE_TOKEN_LENGTH ||
    hasControlChars(challengeToken)
  ) {
    return false;
  }

  const parsedAnswer = parseMathAnswer(answer);
  if (parsedAnswer === null) {
    return false;
  }

  const parts = challengeToken.split('.');
  if (parts.length !== 5) {
    return false;
  }

  const [version, rawA, rawB, rawExp, providedSignature] = parts;
  if (
    version !== CHALLENGE_VERSION ||
    !rawA ||
    !MATH_A_PATTERN.test(rawA) ||
    !rawB ||
    !MATH_B_PATTERN.test(rawB) ||
    !rawExp ||
    !EPOCH_MS_PATTERN.test(rawExp) ||
    !providedSignature ||
    !SHA256_HEX_PATTERN.test(providedSignature)
  ) {
    return false;
  }

  const a = Number.parseInt(rawA, 10);
  const b = Number.parseInt(rawB, 10);
  const exp = Number.parseInt(rawExp, 10);
  if (!Number.isSafeInteger(exp) || exp <= Math.trunc(nowMs)) {
    return false;
  }

  const expectedSignature = await computeHmacHex(
    `${CHALLENGE_HMAC_DOMAIN}:${sessionId}:${a}:${b}:${exp}`,
    secret,
  );
  if (!constantTimeEqualHex(providedSignature, expectedSignature)) {
    return false;
  }

  return parsedAnswer === a * b;
}
