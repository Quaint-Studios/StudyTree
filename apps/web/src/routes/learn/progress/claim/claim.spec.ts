import { createClient, type Client } from '@libsql/client/node';
import type { Session, User } from 'better-auth';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import {
  CURRENT_TERMS_VERSION,
  upsertLearnerProfile,
  upsertUserProfileOnSignup,
} from '#lib/server/auth/profile.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { user } from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDriver,
  createTenantDbRouter,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import { lessonProgress } from '#lib/server/db/tenant/schema.ts';
import { ACTIVE_PROFILE_COOKIE, signActiveProfileCookie } from '#lib/server/family/session.ts';
import {
  confirmParentalConsentByToken,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
} from '#lib/server/family/store.ts';
import { listLessonProgress, recordLessonCompletion } from '#lib/server/progress/store.ts';
import { RATE_LIMIT_UNAVAILABLE_MESSAGE } from '#lib/server/security/rate-limit.ts';
import { _MAX_CLAIM_PAYLOAD_BYTES, _createClaimProgressHandler } from './+server.ts';

interface ClaimRouteHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: ClaimRouteHarness[] = [];

async function createClaimRouteHarness(): Promise<ClaimRouteHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: ClaimRouteHarness = {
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

function makeAuthLocals(
  userId: string,
  roles: readonly Role[] = ['learner'],
): Pick<App.Locals, 'user' | 'session' | 'roles'> {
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
  return { user: authUser, session: authSession, roles: [...roles] };
}

function makeJsonRequest(body: string, extraHeaders: Record<string, string> = {}): Request {
  return new Request('https://studytree.example/learn/progress/claim', {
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

const VALID_SELF_CLAIM_BODY = JSON.stringify({
  targetProfileId: 'self',
  entries: [
    {
      lessonId: 'math-s1-01-subitizing',
      bestTier: 'strong',
      lastTier: 'strong',
      lastMode: 'flash',
      sessionsCompleted: 2,
    },
  ],
});

afterEach(() => {
  vi.restoreAllMocks();
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('POST /learn/progress/claim security, COPPA, and atomic merge contracts', () => {
  it('rejects unauthenticated requests with 401 and no-store without touching tenant DB', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
    });

    const response = await handler({
      locals: { user: undefined, session: undefined },
      request: makeJsonRequest(VALID_SELF_CLAIM_BODY),
    });

    expect(response.status).toBe(401);
    assertPrivateSecurityHeaders(response);
    expect(await response.json()).toEqual({ error: 'Authentication required.' });
    expect(getExistingSpy).not.toHaveBeenCalled();
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('fails closed with 403 whenever st_active_profile cookie is present', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Parent User',
      email: 'parent-cookie@studytree.example',
      emailVerified: true,
    });

    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
    });
    const locals = makeAuthLocals(userId);
    const signedCookie = await signActiveProfileCookie(
      locals.session!.id,
      'chd_0123456789abcdef0123456789abcdef',
      'claim-test-secret',
    );

    for (const cookieVal of [signedCookie, 'tampered-or-stale-cookie']) {
      const response = await handler({
        locals,
        cookies: {
          get: (name: string) => (name === ACTIVE_PROFILE_COOKIE ? cookieVal : undefined),
        },
        request: makeJsonRequest(VALID_SELF_CLAIM_BODY),
      });

      expect(response.status).toBe(403);
      assertPrivateSecurityHeaders(response);
      expect(await response.json()).toEqual({
        error: 'Guest progress cannot be claimed while using a child profile.',
      });
    }

    expect(getExistingSpy).not.toHaveBeenCalled();
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('rejects non-parent roles and non-18_plus or missing ageBand accounts targeting a child profile with 403', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const nonParentId = createEntityId('user');
    const missingAgeId = createEntityId('user');
    const teenParentId = createEntityId('user');
    const now = new Date('2026-12-18T07:30:00.000Z');

    await controlDb.insert(user).values([
      {
        id: nonParentId,
        name: 'Learner Only',
        email: 'learner-only@studytree.example',
        emailVerified: true,
      },
      {
        id: missingAgeId,
        name: 'Missing Age',
        email: 'missing-age@studytree.example',
        emailVerified: true,
      },
      {
        id: teenParentId,
        name: 'Teen Role',
        email: 'teen-role@studytree.example',
        emailVerified: true,
      },
    ]);

    const nonParentTenant = await tenantRouter.getTenantDb(nonParentId);
    await upsertLearnerProfile(nonParentTenant, {
      userId: nonParentId,
      ageBand: '18_plus',
      learnLayout: 'default',
    });

    const teenTenant = await tenantRouter.getTenantDb(teenParentId);
    await upsertLearnerProfile(teenTenant, {
      userId: teenParentId,
      ageBand: '13_to_17',
      learnLayout: 'default',
    });

    for (const uid of [nonParentId, missingAgeId, teenParentId]) {
      const pending = await createOrRefreshPendingParentalConsent(controlDb, uid, now);
      expect(pending.ok).toBe(true);
      if (!pending.ok) return;
      await confirmParentalConsentByToken(controlDb, uid, pending.rawToken, now);
    }

    const childClaimBody = JSON.stringify({
      targetProfileId: 'chd_0123456789abcdef0123456789abcdef',
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ],
    });

    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter,
      now: () => now,
    });

    const nonParentRes = await handler({
      locals: makeAuthLocals(nonParentId, ['learner']),
      request: makeJsonRequest(childClaimBody),
    });
    expect(nonParentRes.status).toBe(403);
    assertPrivateSecurityHeaders(nonParentRes);
    expect(await nonParentRes.json()).toEqual({
      error: 'Only adult parent accounts can save progress to a child profile.',
    });

    const missingAgeRes = await handler({
      locals: makeAuthLocals(missingAgeId, ['learner', 'parent']),
      request: makeJsonRequest(childClaimBody),
    });
    expect(missingAgeRes.status).toBe(403);
    assertPrivateSecurityHeaders(missingAgeRes);
    expect(await missingAgeRes.json()).toEqual({
      error: 'Only adult parent accounts can save progress to a child profile.',
    });

    const teenRes = await handler({
      locals: makeAuthLocals(teenParentId, ['learner', 'parent']),
      request: makeJsonRequest(childClaimBody),
    });
    expect(teenRes.status).toBe(403);
    assertPrivateSecurityHeaders(teenRes);
    expect(await teenRes.json()).toEqual({
      error: 'Only adult parent accounts can save progress to a child profile.',
    });
  });

  it('rejects non-consented and pending-consent parents targeting a child profile with 403', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const userId = createEntityId('user');
    const now = new Date('2026-12-18T08:00:00.000Z');
    await controlDb.insert(user).values({
      id: userId,
      name: 'No Consent Parent',
      email: 'noconsent@studytree.example',
      emailVerified: true,
    });

    const tenantDb = await tenantRouter.getTenantDb(userId);
    await upsertLearnerProfile(tenantDb, {
      userId,
      ageBand: '18_plus',
      learnLayout: 'default',
    });

    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter,
      now: () => now,
    });
    const locals = makeAuthLocals(userId, ['learner', 'parent']);
    const childClaimBody = JSON.stringify({
      targetProfileId: 'chd_0123456789abcdef0123456789abcdef',
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ],
    });

    const noConsentRes = await handler({
      locals,
      request: makeJsonRequest(childClaimBody),
    });
    expect(noConsentRes.status).toBe(403);
    assertPrivateSecurityHeaders(noConsentRes);

    await createOrRefreshPendingParentalConsent(controlDb, userId, now);
    const pendingRes = await handler({
      locals,
      request: makeJsonRequest(childClaimBody),
    });
    expect(pendingRes.status).toBe(403);
    assertPrivateSecurityHeaders(pendingRes);
  });

  it('returns 404 when a consented parent targets a missing or another user child profile', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const parentA = createEntityId('user');
    const parentB = createEntityId('user');
    const now = new Date('2026-12-18T09:00:00.000Z');
    await controlDb.insert(user).values([
      { id: parentA, name: 'Parent A', email: 'parent-a@studytree.example', emailVerified: true },
      { id: parentB, name: 'Parent B', email: 'parent-b@studytree.example', emailVerified: true },
    ]);

    for (const parentId of [parentA, parentB]) {
      const tenant = await tenantRouter.getTenantDb(parentId);
      await upsertLearnerProfile(tenant, {
        userId: parentId,
        ageBand: '18_plus',
        learnLayout: 'default',
      });
      const pending = await createOrRefreshPendingParentalConsent(controlDb, parentId, now);
      expect(pending.ok).toBe(true);
      if (!pending.ok) return;
      await confirmParentalConsentByToken(controlDb, parentId, pending.rawToken, now);
    }

    const tenantB = await tenantRouter.getTenantDb(parentB);
    const childB = await createChildProfile(
      tenantB,
      { nickname: 'Leo', avatarIcon: 'star', avatarColor: 'sky' },
      now,
    );
    expect(childB.ok).toBe(true);
    if (!childB.ok) return;

    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter,
      now: () => now,
    });
    const localsA = makeAuthLocals(parentA, ['learner', 'parent']);

    for (const badTarget of [childB.child.id, 'chd_ffffffffffffffffffffffffffffffff', 'unknown']) {
      const res = await handler({
        locals: localsA,
        request: makeJsonRequest(
          JSON.stringify({
            targetProfileId: badTarget,
            entries: [
              {
                lessonId: 'math-s1-01-subitizing',
                bestTier: 'strong',
                lastTier: 'strong',
                lastMode: 'flash',
                sessionsCompleted: 1,
              },
            ],
          }),
        ),
      });
      expect(res.status).toBe(404);
      assertPrivateSecurityHeaders(res);
      expect(await res.json()).toEqual({ error: 'Child profile not found.' });
    }
  });

  it('rejects oversized payloads with 413 via Content-Length and UTF-8 byte length', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Maya Chen',
      email: 'maya-size@studytree.example',
    });

    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
    });
    const locals = makeAuthLocals(userId);

    const declaredTooLarge = await handler({
      locals,
      request: makeJsonRequest(VALID_SELF_CLAIM_BODY, {
        'Content-Length': String(_MAX_CLAIM_PAYLOAD_BYTES + 1),
      }),
    });
    expect(declaredTooLarge.status).toBe(413);
    assertPrivateSecurityHeaders(declaredTooLarge);

    const oversizedAscii = JSON.stringify({
      targetProfileId: 'self',
      entries: [],
      pad: 'a'.repeat(_MAX_CLAIM_PAYLOAD_BYTES),
    });
    const bodyTooLarge = await handler({
      locals,
      request: makeJsonRequest(oversizedAscii),
    });
    expect(bodyTooLarge.status).toBe(413);
    assertPrivateSecurityHeaders(bodyTooLarge);

    const multiByteBody = JSON.stringify({
      targetProfileId: '\u00e9'.repeat(2100),
      entries: [],
    });
    expect(multiByteBody.length).toBeLessThan(_MAX_CLAIM_PAYLOAD_BYTES);
    const utf8TooLarge = await handler({
      locals,
      request: makeJsonRequest(multiByteBody, { 'Content-Length': '100' }),
    });
    expect(utf8TooLarge.status).toBe(413);
    assertPrivateSecurityHeaders(utf8TooLarge);

    expect(getExistingSpy).not.toHaveBeenCalled();
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('rejects malformed JSON, prototype pollution, invalid entries, and extra keys with 400', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Maya Chen',
      email: 'maya-bad@studytree.example',
    });

    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createClaimProgressHandler({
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
      JSON.stringify({ targetProfileId: 'self', entries: [] }),
      '{"targetProfileId":"self","entries":[{"lessonId":"math-s1-01-subitizing","bestTier":"strong","lastTier":"strong","lastMode":"flash","sessionsCompleted":1}],"__proto__":{"polluted":true}}',
      '{"targetProfileId":"self","entries":[{"lessonId":"math-s1-01-subitizing","bestTier":"strong","lastTier":"strong","lastMode":"flash","sessionsCompleted":1,"constructor":{"polluted":true}}]}',
      JSON.stringify({
        targetProfileId: 'self',
        entries: [
          {
            lessonId: 'math-s1-02-counting-one-to-one',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
          },
        ],
      }),
      JSON.stringify({
        targetProfileId: 'self',
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'invalid-tier',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
          },
        ],
      }),
      JSON.stringify({
        targetProfileId: 'self',
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 0,
          },
        ],
      }),
      JSON.stringify({
        targetProfileId: 'self',
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 101,
          },
        ],
      }),
      JSON.stringify({
        targetProfileId: 'self',
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
            timestamp: 12345,
          },
        ],
      }),
    ];

    for (const rawBody of badBodies) {
      const res = await handler({
        locals,
        request: makeJsonRequest(rawBody),
      });
      expect(res.status).toBe(400);
      assertPrivateSecurityHeaders(res);
    }

    expect(getExistingSpy).not.toHaveBeenCalled();
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('enforces per-user rate limit (429) and fails closed (503) when rate-limit DB is degraded', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Rate User',
      email: 'rate-claim@studytree.example',
    });

    const fixedNow = new Date('2026-12-18T10:00:00.000Z');
    const handler = _createClaimProgressHandler({
      controlDb,
      rateLimitDb: controlDb,
      tenantRouter,
      now: () => fixedNow,
    });
    const locals = makeAuthLocals(userId);

    for (let i = 0; i < 30; i += 1) {
      const ok = await handler({
        locals,
        request: makeJsonRequest(VALID_SELF_CLAIM_BODY),
      });
      expect(ok.status).toBe(200);
    }

    const limited = await handler({
      locals,
      request: makeJsonRequest(VALID_SELF_CLAIM_BODY),
    });
    expect(limited.status).toBe(429);
    assertPrivateSecurityHeaders(limited);
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0);

    const emptyClient = createClient({ url: ':memory:' });
    const degradedDb = createControlDb(emptyClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const degradedHandler = _createClaimProgressHandler({
        rateLimitDb: degradedDb,
        tenantRouter,
      });
      const degradedRes = await degradedHandler({
        locals,
        request: makeJsonRequest(VALID_SELF_CLAIM_BODY),
      });
      expect(degradedRes.status).toBe(503);
      assertPrivateSecurityHeaders(degradedRes);
      expect(await degradedRes.json()).toEqual({ error: RATE_LIMIT_UNAVAILABLE_MESSAGE });
    } finally {
      warnSpy.mockRestore();
      emptyClient.close();
    }
  });

  it('merges guest progress monotonically without downgrading existing strong tier and cleans legacy aliases', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const userId = createEntityId('user');
    const tExisting = new Date('2026-12-10T10:00:00.000Z');
    const tClaim = new Date('2026-12-18T11:00:00.000Z');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Monotonic Learner',
      email: 'monotonic@studytree.example',
    });

    const tenantDb = await tenantRouter.getTenantDb(userId);
    await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { profileId: DEFAULT_PROGRESS_PROFILE_ID, now: tExisting },
    );

    await tenantDb.insert(lessonProgress).values({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'growing',
      lastTier: 'growing',
      lastMode: 'steady',
      lastCompletedAt: tExisting,
      createdAt: tExisting,
      updatedAt: tExisting,
    });

    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter,
      now: () => tClaim,
    });
    const response = await handler({
      locals: makeAuthLocals(userId),
      request: makeJsonRequest(
        JSON.stringify({
          targetProfileId: 'self',
          entries: [
            {
              lessonId: 'subitizing',
              bestTier: 'tricky',
              lastTier: 'tricky',
              lastMode: 'steady',
              sessionsCompleted: 3,
            },
          ],
        }),
      ),
    });

    expect(response.status).toBe(200);
    assertPrivateSecurityHeaders(response);
    expect(await response.json()).toEqual({
      claimedCount: 1,
      profileId: 'self',
      progress: [
        {
          profileId: 'self',
          lessonId: 'math-s1-01-subitizing',
          status: 'mastered',
          sessionsCompleted: 6,
          bestTier: 'strong',
          lastTier: 'tricky',
          lastMode: 'steady',
          lastCompletedAt: tClaim.toISOString(),
          updatedAt: tClaim.toISOString(),
        },
      ],
    });

    const rawRows = await tenantDb.select().from(lessonProgress);
    expect(rawRows.map((row) => row.lessonId)).toEqual(['math-s1-01-subitizing']);
  });

  it('allows a parent with verified active consent to claim guest progress into their child profile', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const parentId = createEntityId('user');
    const now = new Date('2026-12-18T12:00:00.000Z');
    await controlDb.insert(user).values({
      id: parentId,
      name: 'Verified Parent',
      email: 'verified-parent@studytree.example',
      emailVerified: true,
    });

    const pending = await createOrRefreshPendingParentalConsent(controlDb, parentId, now);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(controlDb, parentId, pending.rawToken, now);

    const tenantDb = await tenantRouter.getTenantDb(parentId);
    await upsertLearnerProfile(tenantDb, {
      userId: parentId,
      ageBand: '18_plus',
      learnLayout: 'default',
    });
    const createdChild = await createChildProfile(
      tenantDb,
      { nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' },
      now,
    );
    expect(createdChild.ok).toBe(true);
    if (!createdChild.ok) return;

    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter,
      now: () => now,
    });
    const response = await handler({
      locals: makeAuthLocals(parentId, ['learner', 'parent']),
      request: makeJsonRequest(
        JSON.stringify({
          targetProfileId: createdChild.child.id,
          entries: [
            {
              lessonId: 'math-s1-01-subitizing',
              bestTier: 'strong',
              lastTier: 'growing',
              lastMode: 'flash',
              sessionsCompleted: 4,
            },
          ],
        }),
      ),
    });

    expect(response.status).toBe(200);
    assertPrivateSecurityHeaders(response);
    expect(await response.json()).toEqual({
      claimedCount: 1,
      profileId: createdChild.child.id,
      progress: [
        {
          profileId: createdChild.child.id,
          lessonId: 'math-s1-01-subitizing',
          status: 'mastered',
          sessionsCompleted: 4,
          bestTier: 'strong',
          lastTier: 'growing',
          lastMode: 'flash',
          lastCompletedAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
    });

    expect(await listLessonProgress(tenantDb, createdChild.child.id)).toHaveLength(1);
    expect(await listLessonProgress(tenantDb, DEFAULT_PROGRESS_PROFILE_ID)).toHaveLength(0);
  });

  it('never provisions a tenant DB when claiming to a child profile fails validation/consent/existence, and provisions lazily on valid self claim', async () => {
    const { controlDb, tenantRouter } = await createClaimRouteHarness();
    const parentId = createEntityId('user');
    const now = new Date('2026-12-20T12:00:00.000Z');
    await controlDb.insert(user).values({
      id: parentId,
      name: 'Zero Tenant Parent',
      email: 'zero-claim@studytree.example',
      emailVerified: true,
    });
    await upsertUserProfileOnSignup(controlDb, {
      userId: parentId,
      ageBand: '18_plus',
      learnLayout: 'default',
      termsAcceptedAt: now,
      termsVersion: CURRENT_TERMS_VERSION,
    });

    const getExistingSpy = vi.fn(tenantRouter.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
    const handler = _createClaimProgressHandler({
      controlDb,
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
      now: () => now,
    });

    const childBody = JSON.stringify({
      targetProfileId: 'chd_0123456789abcdef0123456789abcdef',
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ],
    });

    // Unconsented parent -> 403 without provisioning.
    const unconsentedRes = await handler({
      locals: makeAuthLocals(parentId, ['learner', 'parent']),
      request: makeJsonRequest(childBody),
    });
    expect(unconsentedRes.status).toBe(403);
    expect(getOrProvisionSpy).not.toHaveBeenCalled();

    // Consented parent with zero tenant DB -> 404 without provisioning.
    const pending = await createOrRefreshPendingParentalConsent(controlDb, parentId, now);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(controlDb, parentId, pending.rawToken, now);

    const missingTenantRes = await handler({
      locals: makeAuthLocals(parentId, ['learner', 'parent']),
      request: makeJsonRequest(childBody),
    });
    expect(missingTenantRes.status).toBe(404);
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
    expect(await tenantRouter.getExistingTenantDb(parentId)).toBeNull();

    // Valid self claim lazily provisions the tenant DB.
    const selfRes = await handler({
      locals: makeAuthLocals(parentId, ['learner', 'parent']),
      request: makeJsonRequest(VALID_SELF_CLAIM_BODY),
    });
    expect(selfRes.status).toBe(200);
    expect(getOrProvisionSpy).toHaveBeenCalledTimes(1);
    expect(await tenantRouter.getExistingTenantDb(parentId)).not.toBeNull();
  });
});
