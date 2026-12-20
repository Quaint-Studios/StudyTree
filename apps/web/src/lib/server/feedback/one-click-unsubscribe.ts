import { createClient, type Client } from '@libsql/client/web';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import { isEntityId, type FeedbackThreadId, type UserId } from '#lib/domain/ids/index.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import * as controlSchema from '#lib/server/db/control/schema.ts';
import { feedbackThread, rateLimitBucket } from '#lib/server/db/control/schema.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

const FEEDBACK_UNSUBSCRIBE_HMAC_PURPOSE = 'feedback-unsubscribe-v1';
const RATE_LIMIT_HMAC_DOMAIN_PREFIX = 'studytree:rate-limit:v1';
const RATE_LIMIT_SCOPE = 'feedback_unsubscribe_ip';
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const FALLBACK_RETRY_AFTER_SECONDS = 60;

const TOKEN_VERSION = 'v1';
const MAX_TOKEN_LENGTH = 512;
const MAX_BODY_BYTES = 4096;
const MAX_IP_LENGTH = 64;
const MAX_CACHED_KEYS = 8;

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]{16,384}$/;
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;
const EXPECTED_PAYLOAD_KEYS = new Set(['tid', 'uid', 'optInMs', 'exp']);
const REMOTE_URL_SCHEME_PATTERN = /^(?:libsql|turso|https?|wss?):\/\//i;

const IPV4_SEGMENT = '(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const IPV4_PATTERN = new RegExp(`^${IPV4_SEGMENT}(?:\\.${IPV4_SEGMENT}){3}$`);
const IPV6_PATTERN = /^[0-9a-f:]{2,45}$/i;
const IPV6_EMBEDDED_IPV4_PATTERN = new RegExp(
  `^[0-9a-f:]{2,30}:${IPV4_SEGMENT}(?:\\.${IPV4_SEGMENT}){3}$`,
  'i',
);
const IPV4_MAPPED_PREFIX = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;

const HSTS_HEADER_VALUE = 'max-age=31536000; includeSubDomains';
const NON_HTML_CSP_VALUE = "default-src 'none'; frame-ancestors 'none'";

const INVALID_TOKEN_MESSAGE = 'This turn-off link is invalid or has expired.';
const RATE_LIMIT_EXCEEDED_MESSAGE = 'Too many requests. Please wait a few minutes and try again.';
const SERVICE_UNAVAILABLE_MESSAGE =
  'This service is temporarily unavailable. Please try again shortly.';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder('utf-8', { fatal: true });
const hmacKeyCache = new Map<string, Promise<CryptoKey>>();

export interface OneClickUnsubscribeEnv {
  readonly DATABASE_URL?: string;
  readonly DATABASE_AUTH_TOKEN?: string;
  readonly BETTER_AUTH_SECRET?: string;
}

export interface OneClickUnsubscribeDeps {
  readonly controlDb?: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly secret?: string;
  readonly now?: () => Date;
  readonly getClientAddress?: () => string;
}

interface VerifiedUnsubscribePayload {
  readonly tid: FeedbackThreadId;
  readonly uid: UserId;
  readonly optInMs: number;
  readonly exp: number;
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

function sanitizeTokenParam(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TOKEN_LENGTH || hasControlChars(trimmed)) {
    return '';
  }
  return trimmed;
}

function normalizeRemoteLibsqlUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed;
}

function isRemoteDatabaseUrl(url: string): boolean {
  return REMOTE_URL_SCHEME_PATTERN.test(url);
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

async function signHmacHex(secret: string, payload: string): Promise<string> {
  const key = await getHmacKey(secret);
  const signature = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payload));
  return bytesToHex(signature);
}

async function verifyUnsubscribeTokenStateless(
  token: string,
  secret: string,
  now: Date,
): Promise<VerifiedUnsubscribePayload | null> {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs) || token.length === 0 || token.length > MAX_TOKEN_LENGTH) {
    return null;
  }
  if (hasControlChars(token)) {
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

  const expectedSignature = await signHmacHex(
    secret,
    `${FEEDBACK_UNSUBSCRIBE_HMAC_PURPOSE}:${encodedPayload}`,
  );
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

  return { tid, uid, optInMs, exp };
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

function extractClientIp(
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

function isAllowedContentType(rawHeader: string | null): boolean {
  if (rawHeader === null || rawHeader.trim().length === 0) {
    return true;
  }
  const mediaType = rawHeader.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  return mediaType === 'application/x-www-form-urlencoded';
}

function buildSecurityHeaders(
  protocol: string,
  extraHeaders: Record<string, string> = {},
): Record<string, string> {
  const headers: Record<string, string> = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': NON_HTML_CSP_VALUE,
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    ...extraHeaders,
  };
  if (protocol.toLowerCase() === 'https:') {
    headers['Strict-Transport-Security'] = HSTS_HEADER_VALUE;
  }
  return headers;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  protocol: string,
  extraHeaders: Record<string, string> = {},
): Response {
  return Response.json(body, {
    status,
    headers: buildSecurityHeaders(protocol, extraHeaders),
  });
}

async function consumeIpRateLimit(
  db: ControlDb,
  ipSubject: string,
  secret: string,
  now: Date,
): Promise<{ readonly allowed: boolean; readonly retryAfterSeconds: number }> {
  const nowMs = now.getTime();
  const nextWindowEndMs = nowMs + RATE_LIMIT_WINDOW_MS;
  const normalizedIp = ipSubject.trim().toLowerCase();
  const hmacPayload = `${RATE_LIMIT_HMAC_DOMAIN_PREFIX}:${RATE_LIMIT_SCOPE}:ip:${now.toISOString().slice(0, 10)}:${normalizedIp}`;
  const digest = await signHmacHex(secret, hmacPayload);
  const bucketKey = `rl:${RATE_LIMIT_SCOPE}:${digest}`;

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
        count: sql`CASE WHEN ${rateLimitBucket.windowEndAt} <= ${nowMs} THEN 1 WHEN ${rateLimitBucket.count} > ${RATE_LIMIT_MAX_REQUESTS} THEN ${rateLimitBucket.count} ELSE ${rateLimitBucket.count} + 1 END`,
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
  const allowed = row.count <= RATE_LIMIT_MAX_REQUESTS;
  const retryAfterSeconds = allowed
    ? 0
    : Math.max(1, Math.ceil((activeWindowEndMs - nowMs) / 1000));
  return { allowed, retryAfterSeconds };
}

/**
 * Stateless RFC 8058 one-click unsubscribe handler. Authenticates requests strictly via
 * the signed query token and `List-Unsubscribe=One-Click` form body without reading cookies.
 */
export async function handleOneClickUnsubscribe(
  request: Request,
  deps: OneClickUnsubscribeDeps,
): Promise<Response> {
  let requestUrl: URL;
  try {
    requestUrl = new URL(request.url);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid request URL.' }, 400, 'http:');
  }

  const protocol = requestUrl.protocol;

  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, protocol, {
      Allow: 'POST',
    });
  }

  if (!isAllowedContentType(request.headers.get('content-type'))) {
    return jsonResponse(
      { ok: false, error: 'Expected application/x-www-form-urlencoded request body.' },
      400,
      protocol,
    );
  }

  let bodyText: string;
  try {
    bodyText = await request.text();
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid request body.' }, 400, protocol);
  }

  if (bodyText.length === 0 || textEncoder.encode(bodyText).byteLength > MAX_BODY_BYTES) {
    return jsonResponse(
      { ok: false, error: 'Missing List-Unsubscribe=One-Click request body.' },
      400,
      protocol,
    );
  }

  const bodyParams = new URLSearchParams(bodyText);
  if (bodyParams.get('List-Unsubscribe') !== 'One-Click') {
    return jsonResponse(
      { ok: false, error: 'Missing List-Unsubscribe=One-Click form parameter.' },
      400,
      protocol,
    );
  }

  const secret = (deps.secret ?? '').trim();
  const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
  const now = deps.now ? deps.now() : new Date();

  if (!rateLimitDb || !deps.controlDb || secret.length === 0) {
    console.warn(
      '[FeedbackOneClickUnsubscribe] Rate-limit or database configuration unavailable; failing closed.',
    );
    return jsonResponse({ ok: false, error: SERVICE_UNAVAILABLE_MESSAGE }, 503, protocol, {
      'Retry-After': String(FALLBACK_RETRY_AFTER_SECONDS),
    });
  }

  const ipSubject = extractClientIp(request, deps.getClientAddress);
  try {
    const rateLimit = await consumeIpRateLimit(rateLimitDb, ipSubject, secret, now);
    if (!rateLimit.allowed) {
      return jsonResponse({ ok: false, error: RATE_LIMIT_EXCEEDED_MESSAGE }, 429, protocol, {
        'Retry-After': String(Math.max(1, Math.ceil(rateLimit.retryAfterSeconds))),
      });
    }
  } catch (err) {
    console.warn(
      '[FeedbackOneClickUnsubscribe] Rate-limit check failed; failing closed:',
      sanitizeErrorForLog(err),
    );
    return jsonResponse({ ok: false, error: SERVICE_UNAVAILABLE_MESSAGE }, 503, protocol, {
      'Retry-After': String(FALLBACK_RETRY_AFTER_SECONDS),
    });
  }

  const rawToken = sanitizeTokenParam(requestUrl.searchParams.get('token'));
  const payload = await verifyUnsubscribeTokenStateless(rawToken, secret, now);
  if (!payload) {
    return jsonResponse({ ok: false, error: INVALID_TOKEN_MESSAGE }, 400, protocol);
  }

  try {
    const nowMs = now.getTime();
    await deps.controlDb
      .update(feedbackThread)
      .set({
        notifyByEmail: false,
        notifyOptInAt: null,
        updatedAt: new Date(Math.max(nowMs, payload.optInMs)),
      })
      .where(
        and(
          eq(feedbackThread.id, payload.tid),
          eq(feedbackThread.userId, payload.uid),
          eq(feedbackThread.notifyByEmail, true),
          eq(feedbackThread.notifyOptInAt, new Date(payload.optInMs)),
        ),
      )
      .returning({ id: feedbackThread.id });
  } catch (err) {
    console.warn('[FeedbackOneClickUnsubscribe] Database update failed:', sanitizeErrorForLog(err));
    return jsonResponse({ ok: false, error: SERVICE_UNAVAILABLE_MESSAGE }, 503, protocol, {
      'Retry-After': String(FALLBACK_RETRY_AFTER_SECONDS),
    });
  }

  return jsonResponse({ ok: true, unsubscribed: true }, 200, protocol);
}

/**
 * Cloudflare Worker entrypoint for RFC 8058 one-click unsubscribe POST requests.
 * Runs ahead of SvelteKit CSRF enforcement because mail providers send origin-less
 * form-encoded POST requests authenticated solely by the signed query token.
 */
export async function handleWorkerOneClickUnsubscribe(
  request: Request,
  env: OneClickUnsubscribeEnv,
): Promise<Response> {
  const databaseUrl = normalizeRemoteLibsqlUrl(env.DATABASE_URL);
  if (!databaseUrl || !isRemoteDatabaseUrl(databaseUrl)) {
    return handleOneClickUnsubscribe(request, {
      controlDb: undefined,
      secret: env.BETTER_AUTH_SECRET,
    });
  }

  let client: Client | null = null;
  try {
    client = createClient({
      url: databaseUrl,
      authToken: env.DATABASE_AUTH_TOKEN || undefined,
      fetch: (input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init),
    });
    const db = drizzle(client, { schema: controlSchema });
    return await handleOneClickUnsubscribe(request, {
      controlDb: db,
      secret: env.BETTER_AUTH_SECRET,
    });
  } catch (err) {
    console.warn(
      '[FeedbackOneClickUnsubscribe] Failed initializing database client:',
      sanitizeErrorForLog(err),
    );
    let protocol = 'http:';
    try {
      protocol = new URL(request.url).protocol;
    } catch {
      // Keep default HTTP protocol when request URL cannot be parsed.
    }
    return jsonResponse({ ok: false, error: SERVICE_UNAVAILABLE_MESSAGE }, 503, protocol, {
      'Retry-After': String(FALLBACK_RETRY_AFTER_SECONDS),
    });
  } finally {
    client?.close();
  }
}
