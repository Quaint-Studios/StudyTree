import { sql } from 'drizzle-orm';
import { BETTER_AUTH_SECRET } from '$app/env/private';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import { rateLimitBucket } from '#lib/server/db/control/schema.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

const SECOND_MS = 1_000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const HMAC_DOMAIN_PREFIX = 'studytree:rate-limit:v1';
const VITEST_FALLBACK_SECRET = 'vitest-rate-limit-hmac-fallback-secret-do-not-use-in-prod';
const SCOPE_PATTERN = /^[a-z0-9][a-z0-9_-]{0,47}$/i;
const IPV4_SEGMENT = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4_PATTERN = new RegExp(`^${IPV4_SEGMENT}(?:\\.${IPV4_SEGMENT}){3}$`);
const IPV6_PATTERN = /^[0-9a-f:]{2,45}$/i;
const IPV6_EMBEDDED_IPV4_PATTERN = new RegExp(
  `^[0-9a-f:]{2,30}:${IPV4_SEGMENT}(?:\\.${IPV4_SEGMENT}){3}$`,
  'i',
);
const IPV4_MAPPED_PREFIX = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;
const MAX_IP_LENGTH = 64;
const MAX_CACHED_KEYS = 8;

const textEncoder = new TextEncoder();
const hmacKeyCache = new Map<string, Promise<CryptoKey>>();

export type RateLimitSubjectKind = 'ip' | 'email' | 'user';

export interface RateLimitPolicy {
  readonly scope: string;
  readonly subjectKind: RateLimitSubjectKind;
  readonly limit: number;
  readonly windowMs: number;
}

export interface RateLimitConsumeInput {
  readonly scope: string;
  readonly subject: string;
  readonly limit: number;
  readonly windowMs: number;
  readonly subjectKind?: RateLimitSubjectKind;
  readonly now?: Date;
  readonly secret?: string;
}

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
  readonly degraded?: boolean;
}

export const RATE_LIMIT_UNAVAILABLE_MESSAGE =
  'This service is temporarily unavailable. Please try again shortly.';

export interface RateLimitErrorResponse {
  readonly status: 429 | 503;
  readonly message: string;
}

export function resolveRateLimitError(
  result: Pick<RateLimitResult, 'degraded'>,
  rateLimitedMessage: string,
): RateLimitErrorResponse {
  if (result.degraded === true) {
    return {
      status: 503,
      message: RATE_LIMIT_UNAVAILABLE_MESSAGE,
    };
  }
  return {
    status: 429,
    message: rateLimitedMessage,
  };
}

export interface RateLimitEvaluationOptions {
  readonly failMode?: 'closed' | 'open';
  readonly logPrefix?: string;
  readonly fallbackRetryAfterSeconds?: number;
}

export const RATE_LIMIT_POLICIES = {
  resendVerificationBurst: {
    scope: 'resend_verification_burst',
    subjectKind: 'user',
    limit: 1,
    windowMs: 60 * SECOND_MS,
  },
  resendVerificationWindow: {
    scope: 'resend_verification_window',
    subjectKind: 'user',
    limit: 3,
    windowMs: 15 * MINUTE_MS,
  },
  forgotPasswordIp: {
    scope: 'forgot_password_ip',
    subjectKind: 'ip',
    limit: 5,
    windowMs: 15 * MINUTE_MS,
  },
  forgotPasswordEmailBurst: {
    scope: 'forgot_password_email_burst',
    subjectKind: 'email',
    limit: 1,
    windowMs: 60 * SECOND_MS,
  },
  forgotPasswordEmailWindow: {
    scope: 'forgot_password_email_window',
    subjectKind: 'email',
    limit: 3,
    windowMs: 15 * MINUTE_MS,
  },
  accountExport: {
    scope: 'account_export',
    subjectKind: 'user',
    limit: 3,
    windowMs: 15 * MINUTE_MS,
  },
  deleteAccount: {
    scope: 'delete_account',
    subjectKind: 'user',
    limit: 5,
    windowMs: 15 * MINUTE_MS,
  },
  loginIp: {
    scope: 'login_ip',
    subjectKind: 'ip',
    limit: 15,
    windowMs: 15 * MINUTE_MS,
  },
  loginEmail: {
    scope: 'login_email',
    subjectKind: 'email',
    limit: 8,
    windowMs: 15 * MINUTE_MS,
  },
  signup: {
    scope: 'signup_ip',
    subjectKind: 'ip',
    limit: 5,
    windowMs: HOUR_MS,
  },
  resetPassword: {
    scope: 'reset_password_ip',
    subjectKind: 'ip',
    limit: 10,
    windowMs: 15 * MINUTE_MS,
  },
  verifyEmail: {
    scope: 'verify_email_ip',
    subjectKind: 'ip',
    limit: 10,
    windowMs: 15 * MINUTE_MS,
  },
  accountMutations: {
    scope: 'account_mutations',
    subjectKind: 'user',
    limit: 20,
    windowMs: 5 * MINUTE_MS,
  },
  adminMutations: {
    scope: 'admin_mutations',
    subjectKind: 'user',
    limit: 30,
    windowMs: 5 * MINUTE_MS,
  },
  progressSync: {
    scope: 'progress_sync',
    subjectKind: 'user',
    limit: 30,
    windowMs: 5 * MINUTE_MS,
  },
  familyConsentEmailBurst: {
    scope: 'family_consent_email_burst',
    subjectKind: 'user',
    limit: 1,
    windowMs: 60 * SECOND_MS,
  },
  familyConsentEmailWindow: {
    scope: 'family_consent_email_window',
    subjectKind: 'user',
    limit: 3,
    windowMs: 15 * MINUTE_MS,
  },
  familyMutations: {
    scope: 'family_mutations',
    subjectKind: 'user',
    limit: 20,
    windowMs: 5 * MINUTE_MS,
  },
  familyUnlock: {
    scope: 'family_unlock',
    subjectKind: 'user',
    limit: 10,
    windowMs: 15 * MINUTE_MS,
  },
  feedbackCreateThreadBurst: {
    scope: 'feedback_create_thread_burst',
    subjectKind: 'user',
    limit: 1,
    windowMs: 60 * SECOND_MS,
  },
  feedbackCreateThreadDay: {
    scope: 'feedback_create_thread_day',
    subjectKind: 'user',
    limit: 3,
    windowMs: DAY_MS,
  },
  feedbackReplyBurst: {
    scope: 'feedback_reply_burst',
    subjectKind: 'user',
    limit: 1,
    windowMs: 15 * SECOND_MS,
  },
  feedbackReplyHour: {
    scope: 'feedback_reply_hour',
    subjectKind: 'user',
    limit: 10,
    windowMs: HOUR_MS,
  },
  feedbackNotifyOptInBurst: {
    scope: 'feedback_notify_opt_in_burst',
    subjectKind: 'user',
    limit: 1,
    windowMs: 60 * SECOND_MS,
  },
  feedbackNotifyOptInDay: {
    scope: 'feedback_notify_opt_in_day',
    subjectKind: 'user',
    limit: 3,
    windowMs: DAY_MS,
  },
  feedbackUnsubscribeIp: {
    scope: 'feedback_unsubscribe_ip',
    subjectKind: 'ip',
    limit: 20,
    windowMs: 15 * MINUTE_MS,
  },
  adminFeedbackMutations: {
    scope: 'admin_feedback_mutations',
    subjectKind: 'user',
    limit: 60,
    windowMs: 5 * MINUTE_MS,
  },
} as const satisfies Record<string, RateLimitPolicy>;

function resolveHmacSecret(secretOverride?: string): string {
  const candidate = (secretOverride ?? BETTER_AUTH_SECRET ?? '').trim();
  if (candidate.length > 0) {
    return candidate;
  }
  if (import.meta.env.VITEST) {
    return VITEST_FALLBACK_SECRET;
  }
  throw new Error('Rate limiter requires BETTER_AUTH_SECRET.');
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

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let output = '';
  for (let i = 0; i < bytes.length; i += 1) {
    output += bytes[i]!.toString(16).padStart(2, '0');
  }
  return output;
}

function normalizeCandidateIp(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_IP_LENGTH) {
    return null;
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) {
      return null;
    }
  }

  let candidate = trimmed;
  if (candidate.startsWith('[') && candidate.endsWith(']')) {
    candidate = candidate.slice(1, -1);
  }
  const zoneIndex = candidate.indexOf('%');
  if (zoneIndex !== -1) {
    candidate = candidate.slice(0, zoneIndex);
  }

  const mappedMatch = IPV4_MAPPED_PREFIX.exec(candidate);
  if (mappedMatch && IPV4_PATTERN.test(mappedMatch[1]!)) {
    return mappedMatch[1]!;
  }
  if (IPV4_PATTERN.test(candidate)) {
    return candidate;
  }
  if (
    candidate.includes(':') &&
    (IPV6_PATTERN.test(candidate) || IPV6_EMBEDDED_IPV4_PATTERN.test(candidate))
  ) {
    return candidate.toLowerCase();
  }
  return null;
}

/**
 * Extracts a client network identifier for rate limiting.
 * Prefers Cloudflare's authoritative `cf-connecting-ip` header, falling back to
 * SvelteKit's `getClientAddress` or `'local'` in development and tests.
 * Spoofable forwarding headers such as `x-forwarded-for` are intentionally ignored.
 */
export function extractClientRateLimitSubject(
  request: Pick<Request, 'headers'>,
  getClientAddress?: () => string,
): string {
  const cfIp = normalizeCandidateIp(request.headers.get('cf-connecting-ip'));
  if (cfIp) {
    return cfIp;
  }

  if (typeof getClientAddress === 'function') {
    try {
      const adapterIp = normalizeCandidateIp(getClientAddress());
      if (adapterIp) {
        return adapterIp;
      }
    } catch {
      // Fall through safely when adapter client address is unavailable.
    }
  }

  return 'local';
}

function normalizeSubject(subject: string, subjectKind: RateLimitSubjectKind): string {
  if (subject.includes('\0')) {
    throw new Error('Invalid rate-limit subject.');
  }
  const trimmed = subject.trim();
  if (trimmed.length === 0) {
    throw new Error('Rate-limit subject must be non-empty.');
  }
  if (subjectKind === 'email' || subjectKind === 'ip') {
    return trimmed.toLowerCase();
  }
  return trimmed;
}

/**
 * Derives an opaque, non-reversible HMAC-SHA256 bucket key (`rl:<scope>:<hex>`).
 * Network IP buckets mix in the UTC calendar date so digests rotate daily and cannot
 * be correlated across days.
 */
export async function buildRateLimitBucketKey(input: {
  readonly scope: string;
  readonly subject: string;
  readonly subjectKind?: RateLimitSubjectKind;
  readonly now?: Date;
  readonly secret?: string;
}): Promise<string> {
  if (!SCOPE_PATTERN.test(input.scope)) {
    throw new Error('Invalid rate-limit scope.');
  }
  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new Error('Invalid rate-limit timestamp.');
  }

  const subjectKind = input.subjectKind ?? 'user';
  const normalizedSubject = normalizeSubject(input.subject, subjectKind);
  const secret = resolveHmacSecret(input.secret);
  const hmacKey = await getHmacKey(secret);

  const payload =
    subjectKind === 'ip'
      ? `${HMAC_DOMAIN_PREFIX}:${input.scope}:ip:${now.toISOString().slice(0, 10)}:${normalizedSubject}`
      : `${HMAC_DOMAIN_PREFIX}:${input.scope}:${subjectKind}:${normalizedSubject}`;

  const signature = await crypto.subtle.sign('HMAC', hmacKey, textEncoder.encode(payload));
  return `rl:${input.scope}:${toHex(signature)}`;
}

/**
 * Atomically consumes one unit from a distributed fixed-window rate-limit bucket in
 * the Control Plane database using a single SQLite/libSQL `ON CONFLICT DO UPDATE` upsert.
 */
export async function consumeRateLimit(
  db: ControlDb,
  input: RateLimitConsumeInput,
): Promise<RateLimitResult> {
  if (!Number.isInteger(input.limit) || input.limit < 1) {
    throw new Error('Rate-limit max count must be a positive integer.');
  }
  if (!Number.isFinite(input.windowMs) || input.windowMs < 1) {
    throw new Error('Rate-limit window must be positive.');
  }

  const now = input.now ?? new Date();
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new Error('Invalid rate-limit timestamp.');
  }

  const windowMs = Math.trunc(input.windowMs);
  const nextWindowEndMs = nowMs + windowMs;
  const bucketKey = await buildRateLimitBucketKey({
    scope: input.scope,
    subject: input.subject,
    subjectKind: input.subjectKind,
    now,
    secret: input.secret,
  });

  const [row] = await db
    .insert(rateLimitBucket)
    .values({
      bucketKey,
      count: 1,
      windowEndAt: new Date(nextWindowEndMs),
    })
    .onConflictDoUpdate({
      target: rateLimitBucket.bucketKey,
      set: {
        count: sql`CASE WHEN ${rateLimitBucket.windowEndAt} <= ${nowMs} THEN 1 WHEN ${rateLimitBucket.count} > ${input.limit} THEN ${rateLimitBucket.count} ELSE ${rateLimitBucket.count} + 1 END`,
        windowEndAt: sql`CASE WHEN ${rateLimitBucket.windowEndAt} <= ${nowMs} THEN ${nextWindowEndMs} ELSE ${rateLimitBucket.windowEndAt} END`,
      },
    })
    .returning({
      count: rateLimitBucket.count,
      windowEndAt: rateLimitBucket.windowEndAt,
    });

  if (!row) {
    throw new Error('Rate-limit upsert returned no bucket row.');
  }

  const activeWindowEndMs =
    row.windowEndAt instanceof Date ? row.windowEndAt.getTime() : Number(row.windowEndAt);
  const allowed = row.count <= input.limit;
  const remaining = Math.max(0, input.limit - row.count);
  const retryAfterSeconds = allowed
    ? 0
    : Math.max(1, Math.ceil((activeWindowEndMs - nowMs) / 1000));

  return {
    allowed,
    remaining,
    retryAfterSeconds,
  };
}

/**
 * Evaluates a sequence of rate-limit checks in order (for example, short burst then
 * sustained window), stopping immediately on the first denial so a tripped burst
 * cooldown does not consume longer-window budget.
 */
export async function consumeRateLimitChain(
  db: ControlDb,
  checks: readonly RateLimitConsumeInput[],
): Promise<RateLimitResult> {
  let minRemaining = Number.MAX_SAFE_INTEGER;
  for (const check of checks) {
    const result = await consumeRateLimit(db, check);
    if (!result.allowed) {
      return result;
    }
    if (result.remaining < minRemaining) {
      minRemaining = result.remaining;
    }
  }
  return {
    allowed: true,
    remaining: minRemaining === Number.MAX_SAFE_INTEGER ? 0 : minRemaining,
    retryAfterSeconds: 0,
  };
}

/**
 * Route-level rate-limit evaluator with explicit failure posture and sanitized logging.
 * Defaults to fail-closed so database outages cannot bypass abuse controls.
 */
export async function evaluateRateLimit(
  db: ControlDb | undefined,
  checks: readonly RateLimitConsumeInput[],
  options: RateLimitEvaluationOptions = {},
): Promise<RateLimitResult> {
  if (!db) {
    const prefix = options.logPrefix ?? '[RateLimit]';
    console.warn(`${prefix} Rate-limit database unavailable.`);
    if (options.failMode === 'open') {
      return {
        allowed: true,
        remaining: 0,
        retryAfterSeconds: 0,
      };
    }
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, options.fallbackRetryAfterSeconds ?? 60),
      degraded: true,
    };
  }

  try {
    return await consumeRateLimitChain(db, checks);
  } catch (err) {
    const prefix = options.logPrefix ?? '[RateLimit]';
    console.warn(`${prefix} Rate-limit check failed:`, sanitizeErrorForLog(err));
    if (options.failMode === 'open') {
      return {
        allowed: true,
        remaining: 0,
        retryAfterSeconds: 0,
      };
    }
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, options.fallbackRetryAfterSeconds ?? 60),
      degraded: true,
    };
  }
}

export function applyRetryAfterHeader(
  setHeaders: ((headers: Record<string, string>) => void) | undefined,
  retryAfterSeconds: number,
): void {
  setHeaders?.({
    'Retry-After': String(Math.max(1, Math.ceil(retryAfterSeconds))),
  });
}
