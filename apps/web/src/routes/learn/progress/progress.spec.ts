import { createClient, type Client } from '@libsql/client/node';
import type { Session, User } from 'better-auth';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { user, userRole } from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDriver,
  createTenantDbRouter,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import { ACTIVE_PROFILE_COOKIE, signActiveProfileCookie } from '#lib/server/family/session.ts';
import {
  confirmParentalConsentByToken,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
} from '#lib/server/family/store.ts';
import { listLessonProgress } from '#lib/server/progress/store.ts';
import { RATE_LIMIT_UNAVAILABLE_MESSAGE } from '#lib/server/security/rate-limit.ts';
import { _MAX_PROGRESS_PAYLOAD_BYTES, _createRecordProgressHandler } from './+server.ts';

interface ProgressRouteHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: ProgressRouteHarness[] = [];

async function createProgressRouteHarness(): Promise<ProgressRouteHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: ProgressRouteHarness = {
    client,
    controlDb,
    driver,
    tenantRouter,
    close() {
      driver.close?.();
      client.close();
    },
  };
  activeHarnesses.push(harness);
  return harness;
}

function makeAuthLocals(userId: string): Pick<App.Locals, 'user' | 'session'> {
  const now = new Date();
  const authUser: User = {
    id: userId,
    name: 'Maya Chen',
    email: 'maya@studytree.example',
    emailVerified: true,
    createdAt: now,
    updatedAt: now,
  };
  const authSession: Session = {
    id: createEntityId('session'),
    userId,
    token: 'csprng-session-token',
    expiresAt: new Date(now.getTime() + 3_600_000),
    createdAt: now,
    updatedAt: now,
  };
  return { user: authUser, session: authSession };
}

function makeJsonRequest(body: string, extraHeaders: Record<string, string> = {}): Request {
  return new Request('https://studytree.example/learn/progress', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    body,
  });
}

function assertPrivateSecurityHeaders(response: Response): void {
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
}

afterEach(() => {
  vi.restoreAllMocks();
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('POST /learn/progress endpoint security and persistence contracts', () => {
  it('rejects unauthenticated guests with 401 and no-store without touching tenant DB', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
    });

    const response = await handler({
      locals: { user: undefined, session: undefined },
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        }),
      ),
    });

    expect(response.status).toBe(401);
    assertPrivateSecurityHeaders(response);
    expect(await response.json()).toEqual({ error: 'Authentication required.' });
    expect(getExistingSpy).not.toHaveBeenCalled();
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON, non-objects, upcoming/unknown lessons, prototype pollution, and unknown keys with 400', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Maya Chen',
      email: 'maya@studytree.example',
    });

    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
    });
    const locals = makeAuthLocals(userId);

    const badBodies = [
      '{not-json',
      'null',
      '[]',
      '"subitizing"',
      '123',
      JSON.stringify({
        lessonId: 'counting-one-to-one',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
      JSON.stringify({
        lessonId: 'math-s1-02-counting-one-to-one',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
      JSON.stringify({
        lessonId: 'toString',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
      JSON.stringify({
        lessonId: 'constructor',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
      JSON.stringify({
        lessonId: '../admin',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
      JSON.stringify({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'invalid-tier',
        practiceMode: 'flash',
      }),
      JSON.stringify({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'toString',
        practiceMode: 'flash',
      }),
      JSON.stringify({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'invalid-mode',
      }),
      JSON.stringify({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        userId: 'usr_victim',
      }),
      JSON.stringify({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        profileId: 'spoofed-profile',
      }),
      '{"lessonId":"math-s1-01-subitizing","completionTier":"strong","practiceMode":"flash","__proto__":{"polluted":true}}',
      '{"lessonId":"math-s1-01-subitizing","completionTier":"strong","practiceMode":"flash","constructor":{"polluted":true}}',
    ];

    for (const rawBody of badBodies) {
      const response = await handler({
        locals,
        request: makeJsonRequest(rawBody),
      });
      expect(response.status).toBe(400);
      assertPrivateSecurityHeaders(response);
      const parsed = (await response.json()) as { error?: string };
      expect(typeof parsed.error).toBe('string');
      expect((parsed.error ?? '').length).toBeGreaterThan(0);
    }

    expect(getExistingSpy).not.toHaveBeenCalled();
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('rejects oversized payloads with 413 via both Content-Length and actual UTF-8 byte length', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Maya Chen',
      email: 'maya@studytree.example',
    });

    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
    });
    const locals = makeAuthLocals(userId);

    const declaredTooLarge = await handler({
      locals,
      request: makeJsonRequest('{"lessonId":"subitizing"}', {
        'Content-Length': String(_MAX_PROGRESS_PAYLOAD_BYTES + 1),
      }),
    });
    expect(declaredTooLarge.status).toBe(413);
    assertPrivateSecurityHeaders(declaredTooLarge);
    expect(await declaredTooLarge.json()).toEqual({ error: 'Payload too large.' });

    const oversizedAscii = JSON.stringify({
      lessonId: 'subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
      pad: 'a'.repeat(_MAX_PROGRESS_PAYLOAD_BYTES),
    });
    const bodyTooLarge = await handler({
      locals,
      request: makeJsonRequest(oversizedAscii),
    });
    expect(bodyTooLarge.status).toBe(413);
    assertPrivateSecurityHeaders(bodyTooLarge);
    expect(await bodyTooLarge.json()).toEqual({ error: 'Payload too large.' });

    // Multi-byte UTF-8 body stays under 2048 JS code units while exceeding 2048 UTF-8 bytes.
    const multiByteString = '\u00e9'.repeat(1100);
    expect(multiByteString.length).toBeLessThan(_MAX_PROGRESS_PAYLOAD_BYTES);
    const multiByteBody = JSON.stringify({
      lessonId: multiByteString,
      completionTier: 'strong',
      practiceMode: 'flash',
    });
    const utf8TooLarge = await handler({
      locals,
      request: makeJsonRequest(multiByteBody, { 'Content-Length': '100' }),
    });
    expect(utf8TooLarge.status).toBe(413);
    assertPrivateSecurityHeaders(utf8TooLarge);
    expect(await utf8TooLarge.json()).toEqual({ error: 'Payload too large.' });

    expect(getExistingSpy).not.toHaveBeenCalled();
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('persists valid completions monotonically scoped to locals.user.id and default self profile', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Maya Chen',
      email: 'maya@studytree.example',
    });

    const timestamps = [
      new Date('2026-12-14T12:00:00.000Z'),
      new Date('2026-12-14T12:05:00.000Z'),
      new Date('2026-12-14T12:10:00.000Z'),
    ];
    let tick = 0;

    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter,
      now: () => timestamps[tick++] ?? timestamps[timestamps.length - 1],
    });
    const locals = makeAuthLocals(userId);

    const firstRes = await handler({
      locals,
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'growing',
          practiceMode: 'steady',
        }),
      ),
    });
    expect(firstRes.status).toBe(200);
    assertPrivateSecurityHeaders(firstRes);
    expect(await firstRes.json()).toEqual({
      progress: {
        profileId: DEFAULT_PROGRESS_PROFILE_ID,
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 1,
        bestTier: 'growing',
        lastTier: 'growing',
        lastMode: 'steady',
        lastCompletedAt: timestamps[0].toISOString(),
        updatedAt: timestamps[0].toISOString(),
      },
    });

    const secondRes = await handler({
      locals,
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        }),
      ),
    });
    expect(secondRes.status).toBe(200);
    assertPrivateSecurityHeaders(secondRes);
    expect(await secondRes.json()).toEqual({
      progress: {
        profileId: DEFAULT_PROGRESS_PROFILE_ID,
        lessonId: 'math-s1-01-subitizing',
        status: 'mastered',
        sessionsCompleted: 2,
        bestTier: 'strong',
        lastTier: 'strong',
        lastMode: 'flash',
        lastCompletedAt: timestamps[1].toISOString(),
        updatedAt: timestamps[1].toISOString(),
      },
    });

    const thirdRes = await handler({
      locals,
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'subitizing',
          completionTier: 'struggle',
          practiceMode: 'steady',
        }),
      ),
    });
    expect(thirdRes.status).toBe(200);
    assertPrivateSecurityHeaders(thirdRes);
    const thirdBody = (await thirdRes.json()) as {
      progress: {
        lessonId: string;
        status: string;
        sessionsCompleted: number;
        bestTier: string;
        lastTier: string;
        lastMode: string;
      };
    };
    expect(thirdBody.progress).toMatchObject({
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: 3,
      bestTier: 'strong',
      lastTier: 'tricky',
      lastMode: 'steady',
    });

    const tenantDb = await tenantRouter.getTenantDb(userId);
    const stored = await listLessonProgress(tenantDb);
    expect(stored).toHaveLength(1);
    expect(stored[0]?.lessonId).toBe('math-s1-01-subitizing');
    expect(stored[0]?.sessionsCompleted).toBe(3);
    expect(stored[0]?.bestTier).toBe('strong');
    expect(stored[0]?.lastTier).toBe('tricky');
    expect(stored[0]?.status).toBe('mastered');
  });

  it('accepts legacy lesson ID and completion tier payloads and returns normalized canonical values', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Legacy Client',
      email: 'legacy@studytree.example',
    });

    const completedAt = new Date('2026-12-14T13:00:00.000Z');
    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter,
      now: () => completedAt,
    });
    const locals = makeAuthLocals(userId);

    const response = await handler({
      locals,
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'subitizing',
          completionTier: 'developing',
          practiceMode: 'steady',
        }),
      ),
    });
    expect(response.status).toBe(200);
    assertPrivateSecurityHeaders(response);
    expect(await response.json()).toEqual({
      progress: {
        profileId: DEFAULT_PROGRESS_PROFILE_ID,
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 1,
        bestTier: 'growing',
        lastTier: 'growing',
        lastMode: 'steady',
        lastCompletedAt: completedAt.toISOString(),
        updatedAt: completedAt.toISOString(),
      },
    });
  });

  it('enforces 30/5m per-user rate limit with 429, Retry-After, and no-store', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const aliceId = createEntityId('user');
    const bobId = createEntityId('user');
    await controlDb.insert(user).values([
      { id: aliceId, name: 'Alice', email: 'alice@studytree.example' },
      { id: bobId, name: 'Bob', email: 'bob@studytree.example' },
    ]);

    const fixedNow = new Date('2026-12-14T15:00:00.000Z');
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createRecordProgressHandler({
      controlDb,
      rateLimitDb: controlDb,
      tenantRouter: {
        getExistingTenantDb: tenantRouter.getExistingTenantDb,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
      now: () => fixedNow,
    });

    const aliceLocals = makeAuthLocals(aliceId);
    const payload = JSON.stringify({
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
    });

    for (let i = 0; i < 30; i += 1) {
      const ok = await handler({
        locals: aliceLocals,
        request: makeJsonRequest(payload),
      });
      expect(ok.status).toBe(200);
    }
    expect(getOrProvisionSpy).toHaveBeenCalledTimes(30);

    const limited = await handler({
      locals: aliceLocals,
      request: makeJsonRequest(payload),
    });
    expect(limited.status).toBe(429);
    assertPrivateSecurityHeaders(limited);
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(await limited.json()).toEqual({
      error: 'Too many progress updates in a short time. Please try again shortly.',
    });
    expect(getOrProvisionSpy).toHaveBeenCalledTimes(30);

    const bobOk = await handler({
      locals: makeAuthLocals(bobId),
      request: makeJsonRequest(payload),
    });
    expect(bobOk.status).toBe(200);
    expect(getOrProvisionSpy).toHaveBeenCalledTimes(31);
  });

  it('fails closed with 503, Retry-After, and unavailable message when rate-limit DB is degraded', async () => {
    const { tenantRouter } = await createProgressRouteHarness();
    const emptyClient = createClient({ url: ':memory:' });
    const degradedRateLimitDb = createControlDb(emptyClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);

    try {
      const handler = _createRecordProgressHandler({
        rateLimitDb: degradedRateLimitDb,
        tenantRouter: {
          getExistingTenantDb: tenantRouter.getExistingTenantDb,
          getOrProvisionTenantDb: getOrProvisionSpy,
        },
      });

      const response = await handler({
        locals: makeAuthLocals(createEntityId('user')),
        request: makeJsonRequest(
          JSON.stringify({
            lessonId: 'math-s1-01-subitizing',
            completionTier: 'strong',
            practiceMode: 'flash',
          }),
        ),
      });

      expect(response.status).toBe(503);
      assertPrivateSecurityHeaders(response);
      expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
      expect(await response.json()).toEqual({ error: RATE_LIMIT_UNAVAILABLE_MESSAGE });
      expect(getOrProvisionSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      emptyClient.close();
    }
  });

  it('returns sanitized 500 error and strips sensitive details from logs when tenant DB fails', async () => {
    const { controlDb } = await createProgressRouteHarness();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter: {
        async getExistingTenantDb(): Promise<never> {
          const err = new Error('SQLITE_IOERR on libsql://secret-token@tenant.turso.io');
          (err as Error & { code?: string }).code = 'SQLITE_IOERR';
          throw err;
        },
        async getOrProvisionTenantDb(): Promise<never> {
          const err = new Error('SQLITE_IOERR on libsql://secret-token@tenant.turso.io');
          (err as Error & { code?: string }).code = 'SQLITE_IOERR';
          throw err;
        },
      },
    });

    const response = await handler({
      locals: makeAuthLocals(createEntityId('user')),
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        }),
      ),
    });

    expect(response.status).toBe(500);
    assertPrivateSecurityHeaders(response);
    const body = (await response.json()) as { error: string };
    expect(body).toEqual({ error: 'Unable to save lesson progress right now.' });
    expect(JSON.stringify(body)).not.toContain('secret-token');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warnSpy.mock.calls[0])).not.toContain('secret-token');
    expect(warnSpy.mock.calls[0]?.[1]).toEqual({ name: 'Error', code: 'SQLITE_IOERR' });
  });

  it('routes completion writes to the active child profile cookie isolated from adult self progress', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const userId = createEntityId('user');
    const now = new Date('2026-12-14T18:00:00.000Z');
    const secret = 'test-progress-child-cookie-secret';

    await controlDb.insert(user).values({
      id: userId,
      name: 'Parent Learner',
      email: 'parent-progress@studytree.example',
      emailVerified: true,
    });
    await controlDb.insert(userRole).values({
      userId,
      role: 'parent',
    });

    const pending = await createOrRefreshPendingParentalConsent(controlDb, userId, now);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(controlDb, userId, pending.rawToken, now);

    const tenantDb = await tenantRouter.getTenantDb(userId);
    const childResult = await createChildProfile(
      tenantDb,
      { nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' },
      now,
    );
    expect(childResult.ok).toBe(true);
    if (!childResult.ok) return;

    const locals = makeAuthLocals(userId);
    const signedCookie = await signActiveProfileCookie(
      locals.session!.id,
      childResult.child.id,
      secret,
    );

    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter,
      secret,
      now: () => now,
    });

    const childResp = await handler({
      locals,
      cookies: {
        get: (name: string) => (name === ACTIVE_PROFILE_COOKIE ? signedCookie : undefined),
      },
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'growing',
          practiceMode: 'steady',
        }),
      ),
    });
    expect(childResp.status).toBe(200);
    const childJson = (await childResp.json()) as {
      progress: { profileId: string; status: string };
    };
    expect(childJson.progress.profileId).toBe(childResult.child.id);
    expect(childJson.progress.status).toBe('completed');

    const selfResp = await handler({
      locals,
      cookies: { get: () => undefined },
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        }),
      ),
    });
    expect(selfResp.status).toBe(200);
    const selfJson = (await selfResp.json()) as { progress: { profileId: string; status: string } };
    expect(selfJson.progress.profileId).toBe(DEFAULT_PROGRESS_PROFILE_ID);
    expect(selfJson.progress.status).toBe('mastered');

    const childRows = await listLessonProgress(tenantDb, childResult.child.id);
    const selfRows = await listLessonProgress(tenantDb, DEFAULT_PROGRESS_PROFILE_ID);
    expect(childRows).toHaveLength(1);
    expect(childRows[0]?.status).toBe('completed');
    expect(selfRows).toHaveLength(1);
    expect(selfRows[0]?.status).toBe('mastered');
  });

  it('validates active child cookie via getExistingTenantDb without provisioning on outage, and clears stale child cookie on zero-tenant account before saving self progress', async () => {
    const { controlDb, tenantRouter } = await createProgressRouteHarness();
    const userId = createEntityId('user');
    const now = new Date('2026-12-14T19:00:00.000Z');
    const secret = 'test-progress-deferred-child-secret';
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await controlDb.insert(user).values({
      id: userId,
      name: 'Deferred Parent',
      email: 'deferred-progress@studytree.example',
      emailVerified: true,
    });
    await controlDb.insert(userRole).values({ userId, role: 'parent' });
    const pending = await createOrRefreshPendingParentalConsent(controlDb, userId, now);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(controlDb, userId, pending.rawToken, now);

    const locals = makeAuthLocals(userId);
    const signedCookie = await signActiveProfileCookie(
      locals.session!.id,
      'chd_0123456789abcdef0123456789abcdef',
      secret,
    );

    // Transient Control DB outage while child cookie is present must fail closed 500 without provisioning.
    const emptyControlClient = createClient({ url: ':memory:' });
    const degradedControlDb = createControlDb(emptyControlClient);
    const getOrProvisionOutageSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    try {
      const outageHandler = _createRecordProgressHandler({
        controlDb: degradedControlDb,
        rateLimitDb: controlDb,
        tenantRouter: {
          getExistingTenantDb: tenantRouter.getExistingTenantDb,
          getOrProvisionTenantDb: getOrProvisionOutageSpy,
        },
        secret,
        now: () => now,
      });
      const outageRes = await outageHandler({
        locals,
        cookies: {
          get: (name: string) => (name === ACTIVE_PROFILE_COOKIE ? signedCookie : undefined),
        },
        request: makeJsonRequest(
          JSON.stringify({
            lessonId: 'math-s1-01-subitizing',
            completionTier: 'strong',
            practiceMode: 'flash',
          }),
        ),
      });
      expect(outageRes.status).toBe(500);
      expect(getOrProvisionOutageSpy).not.toHaveBeenCalled();
    } finally {
      emptyControlClient.close();
      warnSpy.mockRestore();
    }

    // Zero-tenant account with stale signed child cookie clears cookie via getExistingTenantDb
    // and then provisions lazily only for the self completion write.
    const deletedCookies: string[] = [];
    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createRecordProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
      secret,
      now: () => now,
    });

    const resp = await handler({
      locals,
      cookies: {
        get: (name: string) => (name === ACTIVE_PROFILE_COOKIE ? signedCookie : undefined),
        delete: (name: string) => {
          deletedCookies.push(name);
        },
      },
      request: makeJsonRequest(
        JSON.stringify({
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        }),
      ),
    });

    expect(resp.status).toBe(200);
    expect(deletedCookies).toEqual([ACTIVE_PROFILE_COOKIE]);
    expect(getExistingSpy).toHaveBeenCalledTimes(1);
    expect(getOrProvisionSpy).toHaveBeenCalledTimes(1);
    const body = (await resp.json()) as { progress: { profileId: string } };
    expect(body.progress.profileId).toBe(DEFAULT_PROGRESS_PROFILE_ID);
  });
});
