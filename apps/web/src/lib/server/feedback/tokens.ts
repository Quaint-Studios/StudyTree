import { BETTER_AUTH_SECRET } from '$app/env/private';
import { isEntityId, type FeedbackThreadId, type UserId } from '#lib/domain/ids/index.ts';

export const FEEDBACK_UNSUBSCRIBE_HMAC_PURPOSE = 'feedback-unsubscribe-v1' as const;
export const FEEDBACK_UNSUBSCRIBE_TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;

const TOKEN_VERSION = 'v1';
const VITEST_FALLBACK_SECRET =
  'vitest-feedback-unsubscribe-hmac-fallback-secret-do-not-use-in-prod';
const MAX_TOKEN_LENGTH = 512;
const MAX_CACHED_KEYS = 8;

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]{16,384}$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const EXPECTED_PAYLOAD_KEYS = new Set(['tid', 'uid', 'optInMs', 'exp']);

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });
const hmacKeyCache = new Map<string, Promise<CryptoKey>>();

export interface FeedbackUnsubscribeTokenPayload {
  readonly tid: FeedbackThreadId;
  readonly uid: UserId;
  readonly optInMs: number;
  readonly exp: number;
}

export interface CreateFeedbackUnsubscribeTokenInput {
  readonly threadId: string;
  readonly userId: string;
  readonly optInAtMs: number;
  readonly now?: Date;
  readonly ttlMs?: number;
  readonly secret?: string;
}

export interface VerifyFeedbackUnsubscribeTokenOptions {
  readonly now?: Date;
  readonly secret?: string;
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

function resolveHmacSecret(secretOverride?: string): string {
  const candidate = (secretOverride ?? BETTER_AUTH_SECRET ?? '').trim();
  if (candidate.length > 0) {
    return candidate;
  }
  if (import.meta.env.VITEST) {
    return VITEST_FALLBACK_SECRET;
  }
  throw new Error('Feedback unsubscribe token signing requires BETTER_AUTH_SECRET.');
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

function encodeBase64Url(value: string): string {
  const bytes = textEncoder.encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(encoded: string): string | null {
  if (!BASE64URL_PATTERN.test(encoded)) {
    return null;
  }
  const paddedLength = encoded.length + ((4 - (encoded.length % 4)) % 4);
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/').padEnd(paddedLength, '=');
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return textDecoder.decode(bytes);
  } catch {
    return null;
  }
}

async function computeHmacHex(encodedPayload: string, secretOverride?: string): Promise<string> {
  const secret = resolveHmacSecret(secretOverride);
  const key = await getHmacKey(secret);
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    textEncoder.encode(`${FEEDBACK_UNSUBSCRIBE_HMAC_PURPOSE}:${encodedPayload}`),
  );
  return bytesToHex(signature);
}

/**
 * Generates a stateless HMAC-SHA256 unsubscribe token bound to a specific feedback thread,
 * account owner, opt-in timestamp, and expiration deadline.
 */
export async function createFeedbackUnsubscribeToken(
  input: CreateFeedbackUnsubscribeTokenInput,
): Promise<string> {
  if (!isEntityId('feedbackThread', input.threadId)) {
    throw new RangeError('Invalid feedback thread ID for unsubscribe token.');
  }
  if (!isEntityId('user', input.userId)) {
    throw new RangeError('Invalid user ID for unsubscribe token.');
  }
  if (!Number.isSafeInteger(input.optInAtMs) || input.optInAtMs <= 0) {
    throw new RangeError('Invalid opt-in timestamp for unsubscribe token.');
  }

  const nowMs = (input.now ?? new Date()).getTime();
  if (!Number.isFinite(nowMs)) {
    throw new RangeError('Invalid current timestamp for unsubscribe token.');
  }

  const ttlMs = input.ttlMs ?? FEEDBACK_UNSUBSCRIBE_TOKEN_TTL_MS;
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError('Invalid TTL for unsubscribe token.');
  }

  const payload: FeedbackUnsubscribeTokenPayload = {
    tid: input.threadId,
    uid: input.userId,
    optInMs: input.optInAtMs,
    exp: Math.trunc(nowMs) + Math.trunc(ttlMs),
  };

  const encodedPayload = encodeBase64Url(JSON.stringify(payload));
  const signature = await computeHmacHex(encodedPayload, input.secret);
  return `${TOKEN_VERSION}.${encodedPayload}.${signature}`;
}

/**
 * Verifies a stateless feedback unsubscribe token using constant-time HMAC-SHA256
 * comparison and strict schema/expiration checks. Returns null on any invalid or expired token.
 */
export async function verifyFeedbackUnsubscribeToken(
  token: string | null | undefined,
  options: VerifyFeedbackUnsubscribeTokenOptions = {},
): Promise<FeedbackUnsubscribeTokenPayload | null> {
  const nowMs = (options.now ?? new Date()).getTime();
  if (
    !Number.isFinite(nowMs) ||
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH ||
    hasControlChars(token)
  ) {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [version, encodedPayload, providedSignature] = parts;
  if (
    version !== TOKEN_VERSION ||
    !encodedPayload ||
    !BASE64URL_PATTERN.test(encodedPayload) ||
    !providedSignature ||
    !SHA256_HEX_PATTERN.test(providedSignature)
  ) {
    return null;
  }

  const expectedSignature = await computeHmacHex(encodedPayload, options.secret);
  if (!constantTimeEqualHex(providedSignature, expectedSignature)) {
    return null;
  }

  const decodedJson = decodeBase64Url(encodedPayload);
  if (!decodedJson) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(decodedJson);
  } catch {
    return null;
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return null;
  }
  const proto = Object.getPrototypeOf(parsed);
  if (proto !== Object.prototype && proto !== null) {
    return null;
  }

  const record = parsed as Record<string, unknown>;
  const keys = Object.getOwnPropertyNames(record);
  if (keys.length !== EXPECTED_PAYLOAD_KEYS.size) {
    return null;
  }
  for (const key of keys) {
    if (!EXPECTED_PAYLOAD_KEYS.has(key)) {
      return null;
    }
  }

  const { tid, uid, optInMs, exp } = record;
  if (
    !isEntityId('feedbackThread', tid) ||
    !isEntityId('user', uid) ||
    typeof optInMs !== 'number' ||
    !Number.isSafeInteger(optInMs) ||
    optInMs <= 0 ||
    typeof exp !== 'number' ||
    !Number.isSafeInteger(exp) ||
    exp <= Math.trunc(nowMs)
  ) {
    return null;
  }

  return {
    tid,
    uid,
    optInMs,
    exp,
  };
}
