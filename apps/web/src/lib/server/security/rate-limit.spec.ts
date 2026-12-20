import { createClient, type Client } from '@libsql/client/node';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { rateLimitBucket } from '#lib/server/db/control/schema.ts';
import {
  RATE_LIMIT_POLICIES,
  RATE_LIMIT_UNAVAILABLE_MESSAGE,
  applyRetryAfterHeader,
  buildRateLimitBucketKey,
  consumeRateLimit,
  consumeRateLimitChain,
  evaluateRateLimit,
  extractClientRateLimitSubject,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';

interface RateLimitHarness {
  readonly client: Client;
  readonly db: ControlDb;
  close(): void;
}

const activeHarnesses: RateLimitHarness[] = [];

async function createRateLimitHarness(): Promise<RateLimitHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const db = createControlDb(client);
  const harness: RateLimitHarness = {
    client,
    db,
    close() {
      client.close();
    },
  };
  activeHarnesses.push(harness);
  return harness;
}

afterEach(() => {
  vi.restoreAllMocks();
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('privacy-preserving rate-limit key derivation and client extraction', () => {
  it('stores only keyed HMAC-SHA256 digests with zero raw IP, email, or userId in SQLite rows', async () => {
    const { db } = await createRateLimitHarness();
    const now = new Date('2026-12-14T10:00:00.000Z');
    const rawIp = '203.0.113.42';
    const rawEmail = 'victim@example.com';
    const rawUserId = 'usr_01j9x7k0000000000000000042';

    await consumeRateLimit(db, {
      scope: 'login_ip',
      subject: rawIp,
      subjectKind: 'ip',
      limit: 5,
      windowMs: 60_000,
      now,
    });
    await consumeRateLimit(db, {
      scope: 'login_email',
      subject: rawEmail,
      subjectKind: 'email',
      limit: 5,
      windowMs: 60_000,
      now,
    });
    await consumeRateLimit(db, {
      scope: 'account_export',
      subject: rawUserId,
      subjectKind: 'user',
      limit: 3,
      windowMs: 60_000,
      now,
    });

    const rows = await db.select().from(rateLimitBucket);
    expect(rows).toHaveLength(3);

    const serialized = JSON.stringify(rows);
    expect(serialized).not.toContain(rawIp);
    expect(serialized).not.toContain(rawEmail);
    expect(serialized).not.toContain(rawUserId);
    expect(serialized).not.toContain('victim');
    expect(serialized).not.toContain('203.0.113');

    for (const row of rows) {
      expect(row.bucketKey).toMatch(/^rl:[a-z0-9_-]+:[0-9a-f]{64}$/);
    }
  });

  it('rotates IP bucket keys across UTC calendar day boundaries while normalizing case and whitespace', async () => {
    const dayOne = new Date('2026-12-13T23:59:59.000Z');
    const dayTwo = new Date('2026-12-14T00:00:00.000Z');

    const ipDayOne = await buildRateLimitBucketKey({
      scope: 'signup_ip',
      subject: '203.0.113.42',
      subjectKind: 'ip',
      now: dayOne,
      secret: 'unit-test-hmac-secret',
    });
    const ipDayTwo = await buildRateLimitBucketKey({
      scope: 'signup_ip',
      subject: '203.0.113.42',
      subjectKind: 'ip',
      now: dayTwo,
      secret: 'unit-test-hmac-secret',
    });
    expect(ipDayOne).not.toBe(ipDayTwo);

    const ipDifferentSecret = await buildRateLimitBucketKey({
      scope: 'signup_ip',
      subject: '203.0.113.42',
      subjectKind: 'ip',
      now: dayOne,
      secret: 'other-hmac-secret',
    });
    expect(ipDifferentSecret).not.toBe(ipDayOne);

    const emailLower = await buildRateLimitBucketKey({
      scope: 'login_email',
      subject: 'victim@example.com',
      subjectKind: 'email',
      now: dayOne,
      secret: 'unit-test-hmac-secret',
    });
    const emailMixedDayTwo = await buildRateLimitBucketKey({
      scope: 'login_email',
      subject: '  VICTIM@Example.COM  ',
      subjectKind: 'email',
      now: dayTwo,
      secret: 'unit-test-hmac-secret',
    });
    expect(emailMixedDayTwo).toBe(emailLower);

    const userDayOne = await buildRateLimitBucketKey({
      scope: 'account_export',
      subject: 'usr_CaseSensitive123',
      subjectKind: 'user',
      now: dayOne,
      secret: 'unit-test-hmac-secret',
    });
    const userDayTwo = await buildRateLimitBucketKey({
      scope: 'account_export',
      subject: 'usr_CaseSensitive123',
      subjectKind: 'user',
      now: dayTwo,
      secret: 'unit-test-hmac-secret',
    });
    expect(userDayTwo).toBe(userDayOne);
  });

  it('extracts cf-connecting-ip authoritatively, ignores spoofed forwarding headers, and normalizes IPv4-mapped IPv6', () => {
    const spoofedWithCf = new Request('https://studytree.org/login', {
      headers: {
        'cf-connecting-ip': '::ffff:203.0.113.42',
        'x-forwarded-for': '198.51.100.1, 198.51.100.2',
        'x-real-ip': '198.51.100.99',
        'true-client-ip': '198.51.100.77',
      },
    });
    expect(extractClientRateLimitSubject(spoofedWithCf, () => '192.0.2.10')).toBe('203.0.113.42');

    const spoofedWithoutCf = new Request('https://studytree.org/login', {
      headers: {
        'x-forwarded-for': '198.51.100.5',
        'x-real-ip': '198.51.100.6',
      },
    });
    expect(extractClientRateLimitSubject(spoofedWithoutCf, () => '[::FFFF:192.0.2.55]')).toBe(
      '192.0.2.55',
    );
    expect(extractClientRateLimitSubject(spoofedWithoutCf)).toBe('local');

    const ipv6ZoneReq = new Request('https://studytree.org/login', {
      headers: { 'cf-connecting-ip': '[2001:DB8::1%eth0]' },
    });
    expect(extractClientRateLimitSubject(ipv6ZoneReq)).toBe('2001:db8::1');

    const hostileHeaders = [
      '203.0.113.1, 198.51.100.2',
      '203.0.113.1\r\nX-Injected: 1',
      '203.0.113.1\0',
      '999.999.999.999',
      '::ffff:999.0.0.1',
      'not-an-ip-address',
      'a'.repeat(100),
    ];
    for (const badIp of hostileHeaders) {
      const mockReq = {
        headers: {
          get: (name: string) => (name.toLowerCase() === 'cf-connecting-ip' ? badIp : null),
        } as unknown as Headers,
      };
      expect(
        extractClientRateLimitSubject(mockReq, () => '198.51.100.20'),
        badIp,
      ).toBe('198.51.100.20');
    }

    const throwingGetClient = () => {
      throw new Error('Client address unavailable');
    };
    expect(
      extractClientRateLimitSubject(new Request('https://studytree.org/login'), throwingGetClient),
    ).toBe('local');
  });

  it('rejects malformed scopes, subjects, timestamps, and limits', async () => {
    const { db } = await createRateLimitHarness();
    const now = new Date('2026-12-14T10:00:00.000Z');

    await expect(
      buildRateLimitBucketKey({ scope: '../bad', subject: 'usr_1', now }),
    ).rejects.toThrow();
    await expect(
      buildRateLimitBucketKey({ scope: 'login_ip', subject: '   ', now }),
    ).rejects.toThrow();
    await expect(
      buildRateLimitBucketKey({ scope: 'login_ip', subject: 'user\0null', now }),
    ).rejects.toThrow();
    await expect(
      buildRateLimitBucketKey({ scope: 'login_ip', subject: 'usr_1', now: new Date('invalid') }),
    ).rejects.toThrow();
    await expect(
      consumeRateLimit(db, { scope: 'login_ip', subject: 'usr_1', limit: 0, windowMs: 60_000 }),
    ).rejects.toThrow();
    await expect(
      consumeRateLimit(db, { scope: 'login_ip', subject: 'usr_1', limit: 1, windowMs: 0 }),
    ).rejects.toThrow();
  });
});

describe('atomic fixed-window enforcement, chain short-circuiting, and fail-closed handling', () => {
  it('enforces fixed windows atomically, caps denied counts, and rolls over cleanly at window expiry', async () => {
    const { db } = await createRateLimitHarness();
    const t0 = new Date('2026-12-14T12:00:00.000Z');

    const concurrent = await Promise.all(
      Array.from({ length: 5 }, () =>
        consumeRateLimit(db, {
          scope: 'signup_ip',
          subject: '203.0.113.10',
          subjectKind: 'ip',
          limit: 3,
          windowMs: 60_000,
          now: t0,
        }),
      ),
    );
    expect(concurrent.filter((r) => r.allowed)).toHaveLength(3);
    expect(concurrent.filter((r) => !r.allowed)).toHaveLength(2);

    const midWindowDenied = await consumeRateLimit(db, {
      scope: 'signup_ip',
      subject: '203.0.113.10',
      subjectKind: 'ip',
      limit: 3,
      windowMs: 60_000,
      now: new Date(t0.getTime() + 19_500),
    });
    expect(midWindowDenied).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 41,
    });

    const [storedRow] = await db.select().from(rateLimitBucket);
    expect(storedRow?.count).toBe(4);

    const exactBoundaryReset = await consumeRateLimit(db, {
      scope: 'signup_ip',
      subject: '203.0.113.10',
      subjectKind: 'ip',
      limit: 3,
      windowMs: 60_000,
      now: new Date(t0.getTime() + 60_000),
    });
    expect(exactBoundaryReset).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
  });

  it('short-circuits consumeRateLimitChain on burst denial without burning longer-window quota', async () => {
    const { db } = await createRateLimitHarness();
    const t0 = new Date('2026-12-14T12:00:00.000Z');

    const makeChecks = (at: Date) =>
      [
        {
          scope: 'resend_verification_burst',
          subject: 'usr_spammer',
          subjectKind: 'user' as const,
          limit: 1,
          windowMs: 60_000,
          now: at,
        },
        {
          scope: 'resend_verification_window',
          subject: 'usr_spammer',
          subjectKind: 'user' as const,
          limit: 3,
          windowMs: 15 * 60_000,
          now: at,
        },
      ] as const;

    const first = await consumeRateLimitChain(db, makeChecks(t0));
    expect(first.allowed).toBe(true);

    for (let i = 1; i <= 5; i += 1) {
      const burstBlocked = await consumeRateLimitChain(
        db,
        makeChecks(new Date(t0.getTime() + i * 5_000)),
      );
      expect(burstBlocked.allowed).toBe(false);
      expect(burstBlocked.retryAfterSeconds).toBeLessThanOrEqual(60);
    }

    const second = await consumeRateLimitChain(db, makeChecks(new Date(t0.getTime() + 61_000)));
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);

    const third = await consumeRateLimitChain(db, makeChecks(new Date(t0.getTime() + 122_000)));
    expect(third.allowed).toBe(true);

    const fourth = await consumeRateLimitChain(db, makeChecks(new Date(t0.getTime() + 183_000)));
    expect(fourth.allowed).toBe(false);
    expect(fourth.retryAfterSeconds).toBeGreaterThan(600);
  });

  it('fails closed by default on DB errors, sanitizes logs, supports fail-open, and formats Retry-After', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const brokenDb = {
      insert() {
        const err = new Error('SQLITE_BUSY for victim@example.com secret-token-xyz');
        (err as Error & { code?: string }).code = 'SQLITE_BUSY';
        throw err;
      },
    } as unknown as ControlDb;

    const checks = [
      {
        scope: 'login_ip',
        subject: '203.0.113.5',
        subjectKind: 'ip' as const,
        limit: 5,
        windowMs: 60_000,
      },
    ];

    const closedResult = await evaluateRateLimit(brokenDb, checks, {
      logPrefix: '[TestRateLimit]',
      fallbackRetryAfterSeconds: 45,
    });
    expect(closedResult).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 45,
      degraded: true,
    });

    expect(resolveRateLimitError(closedResult, 'Too many login attempts.')).toEqual({
      status: 503,
      message: RATE_LIMIT_UNAVAILABLE_MESSAGE,
    });
    expect(resolveRateLimitError({ degraded: false }, 'Too many login attempts.')).toEqual({
      status: 429,
      message: 'Too many login attempts.',
    });
    expect(resolveRateLimitError({}, 'Too many login attempts.')).toEqual({
      status: 429,
      message: 'Too many login attempts.',
    });

    const openResult = await evaluateRateLimit(brokenDb, checks, {
      failMode: 'open',
      logPrefix: '[TestRateLimit]',
    });
    expect(openResult).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    const logged = JSON.stringify(warnSpy.mock.calls);
    expect(logged).toContain('SQLITE_BUSY');
    expect(logged).not.toContain('victim@example.com');
    expect(logged).not.toContain('secret-token-xyz');

    const headers: Record<string, string> = {};
    applyRetryAfterHeader((h) => Object.assign(headers, h), 0.2);
    expect(headers['Retry-After']).toBe('1');
    applyRetryAfterHeader((h) => Object.assign(headers, h), 41.2);
    expect(headers['Retry-After']).toBe('42');
  });

  it('honors failMode when db is undefined (fails closed by default, fails open only when explicitly configured)', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const checks = [
      {
        scope: 'login_ip',
        subject: '203.0.113.5',
        subjectKind: 'ip' as const,
        limit: 5,
        windowMs: 60_000,
      },
    ];

    const defaultClosed = await evaluateRateLimit(undefined, checks, {
      logPrefix: '[MissingDbTest]',
      fallbackRetryAfterSeconds: 30,
    });
    expect(defaultClosed).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 30,
      degraded: true,
    });

    const explicitClosed = await evaluateRateLimit(undefined, checks, {
      failMode: 'closed',
      logPrefix: '[MissingDbTest]',
    });
    expect(explicitClosed).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 60,
      degraded: true,
    });

    const explicitOpen = await evaluateRateLimit(undefined, checks, {
      failMode: 'open',
      logPrefix: '[MissingDbTest]',
    });
    expect(explicitOpen).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    expect(warnSpy).toHaveBeenCalledTimes(3);
  });

  it('defines feedback burst, daily, hourly, unsubscribe IP, and admin triage rate-limit policies', () => {
    expect(RATE_LIMIT_POLICIES.feedbackCreateThreadBurst).toMatchObject({
      subjectKind: 'user',
      limit: 1,
      windowMs: 60_000,
    });
    expect(RATE_LIMIT_POLICIES.feedbackCreateThreadDay).toMatchObject({
      subjectKind: 'user',
      limit: 3,
      windowMs: 86_400_000,
    });
    expect(RATE_LIMIT_POLICIES.feedbackReplyBurst).toMatchObject({
      subjectKind: 'user',
      limit: 1,
      windowMs: 15_000,
    });
    expect(RATE_LIMIT_POLICIES.feedbackReplyHour).toMatchObject({
      subjectKind: 'user',
      limit: 10,
      windowMs: 3_600_000,
    });
    expect(RATE_LIMIT_POLICIES.feedbackNotifyOptInBurst).toMatchObject({
      subjectKind: 'user',
      limit: 1,
      windowMs: 60_000,
    });
    expect(RATE_LIMIT_POLICIES.feedbackNotifyOptInDay).toMatchObject({
      subjectKind: 'user',
      limit: 3,
      windowMs: 86_400_000,
    });
    expect(RATE_LIMIT_POLICIES.feedbackUnsubscribeIp).toMatchObject({
      subjectKind: 'ip',
      limit: 20,
      windowMs: 900_000,
    });
    expect(RATE_LIMIT_POLICIES.adminFeedbackMutations).toMatchObject({
      subjectKind: 'user',
      limit: 60,
      windowMs: 300_000,
    });
  });
});
