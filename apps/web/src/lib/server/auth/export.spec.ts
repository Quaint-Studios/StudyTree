import { createClient, type Client } from '@libsql/client/node';
import type { Session, User } from 'better-auth';
import { sql } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  FEEDBACK_TEAM_DISPLAY_NAME,
  REDACTED_MESSAGE_PLACEHOLDER,
} from '#lib/domain/feedback/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { recordUserSignIn } from '#lib/server/auth/activity.ts';
import {
  ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE,
  AccountExportUnavailableError,
  buildUserDataExport,
} from '#lib/server/auth/export.ts';
import { upsertLearnerProfile } from '#lib/server/auth/profile.ts';
import { grantRole, promoteUserToAdminByEmail } from '#lib/server/auth/roles.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { account, session, user } from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDriver,
  createTenantDbRouter,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import {
  confirmParentalConsentByToken,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
  upsertFamilySettings,
} from '#lib/server/family/store.ts';
import {
  addAdminReply,
  addUserFeedbackReply,
  createFeedbackThread,
  redactFeedbackMessageBody,
} from '#lib/server/feedback/store.ts';
import { recordLessonCompletion } from '#lib/server/progress/store.ts';
import { RATE_LIMIT_UNAVAILABLE_MESSAGE } from '#lib/server/security/rate-limit.ts';
import {
  _EXPORT_FILENAME,
  _createAccountExportHandler,
} from '../../../routes/account/export/+server.ts';

interface ExportTestHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: ExportTestHarness[] = [];

async function createExportHarness(): Promise<ExportTestHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: ExportTestHarness = {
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
  id: string,
  name: string,
  email: string,
  roles: readonly Role[],
): App.Locals {
  const now = new Date();
  const u: User = {
    id,
    name,
    email,
    emailVerified: true,
    image: 'https://private.example/avatar.png',
    createdAt: now,
    updatedAt: now,
  };
  const s: Session = {
    id: createEntityId('session'),
    userId: id,
    token: 'csprng-secret-session-token-never-export',
    expiresAt: new Date(now.getTime() + 3_600_000),
    createdAt: now,
    updatedAt: now,
    ipAddress: '198.51.100.42',
    userAgent: 'SecretBrowser/99.0',
  };
  return { user: u, session: s, roles };
}

async function catchRedirectOrError(fn: () => Promise<unknown> | unknown): Promise<{
  status?: number;
  location?: string;
  body?: { message?: string };
}> {
  try {
    await fn();
    return {};
  } catch (thrown) {
    return thrown as { status?: number; location?: string; body?: { message?: string } };
  }
}

afterEach(() => {
  vi.restoreAllMocks();
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('user data export builder and /account/export route', () => {
  it('builds complete sanitized export JSON with zero secrets, tokens, network metadata, or cross-user PII', async () => {
    const { controlDb, tenantRouter } = await createExportHarness();
    const aliceId = createEntityId('user');
    const bobId = createEntityId('user');
    const exportedAt = new Date('2026-12-13T12:00:00.000Z');
    const lastSignIn = new Date('2026-12-12T08:30:00.000Z');

    await controlDb.insert(user).values([
      {
        id: aliceId,
        name: 'Alice Admin',
        email: 'alice@studytree.example',
        emailVerified: true,
        image: 'https://cdn.example/unused-alice-avatar.png',
      },
      {
        id: bobId,
        name: 'Bob Private Learner',
        email: 'bob-secret@studytree.example',
        emailVerified: false,
      },
    ]);

    const secretPasswordHash = 'scrypt$salt-secret-value$hash-secret-value';
    const secretAccessToken = 'oauth-secret-access-token-xyz';
    const secretRefreshToken = 'oauth-secret-refresh-token-xyz';
    const secretSessionToken = 'bearer-session-secret-token-999';
    const secretIp = '203.0.113.77';
    const secretUa = 'PrivateAgent/42.1';

    await controlDb.insert(account).values({
      id: createEntityId('account'),
      userId: aliceId,
      accountId: aliceId,
      providerId: 'credential',
      password: secretPasswordHash,
      accessToken: secretAccessToken,
      refreshToken: secretRefreshToken,
    });

    const sessionId = createEntityId('session');
    await controlDb.insert(session).values({
      id: sessionId,
      userId: aliceId,
      token: secretSessionToken,
      ipAddress: secretIp,
      userAgent: secretUa,
      expiresAt: new Date('2026-12-20T00:00:00.000Z'),
    });

    await promoteUserToAdminByEmail(controlDb, 'alice@studytree.example', {
      reason: 'Internal bootstrap note for Alice',
    });
    await grantRole(controlDb, {
      targetUserId: aliceId,
      role: 'parent',
      actorUserId: aliceId,
      actorLabel: 'alice@studytree.example',
      reason: 'Self-enabled parent view',
    });
    await grantRole(controlDb, {
      targetUserId: bobId,
      role: 'reviewer',
      actorUserId: aliceId,
      actorLabel: 'alice@studytree.example',
      reason: 'Confidential review note mentioning Bob Private Learner',
    });

    await recordUserSignIn(controlDb, aliceId, lastSignIn);

    const { db: aliceTenantDb } = await tenantRouter.provisionTenantForUser(aliceId);
    await upsertLearnerProfile(aliceTenantDb, {
      userId: aliceId,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'compact',
    });
    const consentRequestedAt = new Date('2026-12-12T10:00:00.000Z');
    const pendingConsent = await createOrRefreshPendingParentalConsent(
      controlDb,
      aliceId,
      consentRequestedAt,
    );
    expect(pendingConsent.ok).toBe(true);
    const consentConfirmedAt = new Date('2026-12-12T10:05:00.000Z');
    if (pendingConsent.ok) {
      await confirmParentalConsentByToken(
        controlDb,
        aliceId,
        pendingConsent.rawToken,
        consentConfirmedAt,
      );
    }
    await upsertFamilySettings(
      aliceTenantDb,
      aliceId,
      { childExitLock: 'math_check', allowSiblingSwitch: true },
      consentConfirmedAt,
    );
    const createdChild = await createChildProfile(
      aliceTenantDb,
      { nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' },
      consentConfirmedAt,
    );
    expect(createdChild.ok).toBe(true);
    const childId = createdChild.ok ? createdChild.child.id : 'chd_fallback';

    const completedAtSelf = new Date('2026-12-13T09:00:00.000Z');
    const completedAtChild = new Date('2026-12-13T09:05:00.000Z');
    await recordLessonCompletion(
      aliceTenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { profileId: 'self', now: completedAtSelf },
    );
    await recordLessonCompletion(
      aliceTenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'growing',
        practiceMode: 'steady',
      },
      { profileId: childId, now: completedAtChild },
    );

    const feedbackCreatedAt = new Date('2026-12-13T10:00:00.000Z');
    const feedbackFollowUpAt = new Date('2026-12-13T10:05:00.000Z');
    const feedbackReplyAt = new Date('2026-12-13T10:10:00.000Z');
    const aliceFeedback = await createFeedbackThread(controlDb, {
      userId: aliceId,
      topic: 'curriculum',
      body: 'Please add fractions lessons.',
      notifyByEmail: true,
      now: feedbackCreatedAt,
    });
    expect(aliceFeedback.ok).toBe(true);
    const aliceThreadId = aliceFeedback.ok ? aliceFeedback.thread.id : 'fbt_fallback';
    const sensitiveFollowUp = await addUserFeedbackReply(controlDb, {
      userId: aliceId,
      threadId: aliceThreadId,
      body: 'Accidental sensitive phone 555-0199',
      now: feedbackFollowUpAt,
    });
    expect(sensitiveFollowUp.ok).toBe(true);
    if (sensitiveFollowUp.ok) {
      await redactFeedbackMessageBody(controlDb, sensitiveFollowUp.message.id, feedbackReplyAt);
    }
    await addAdminReply(controlDb, {
      threadId: aliceThreadId,
      adminUserId: bobId,
      body: 'Fractions are planned for an upcoming stage.',
      now: feedbackReplyAt,
    });

    const bobFeedback = await createFeedbackThread(controlDb, {
      userId: bobId,
      topic: 'bug',
      body: 'Bob private feedback note never exported to Alice',
      notifyByEmail: false,
      now: feedbackCreatedAt,
    });
    expect(bobFeedback.ok).toBe(true);
    if (bobFeedback.ok) {
      await addAdminReply(controlDb, {
        threadId: bobFeedback.thread.id,
        adminUserId: aliceId,
        body: 'Alice admin reply on Bob thread must never appear in Alice export',
        now: feedbackReplyAt,
      });
    }

    const payload = await buildUserDataExport({ controlDb, tenantRouter }, aliceId, exportedAt);
    expect(payload).not.toBeNull();
    expect(payload?.exportedAt).toBe(exportedAt.toISOString());
    expect(payload?.account).toMatchObject({
      id: aliceId,
      name: 'Alice Admin',
      email: 'alice@studytree.example',
      emailVerified: true,
      lastSignInAt: lastSignIn.toISOString(),
    });
    expect(payload?.roles).toEqual(['learner', 'parent', 'admin']);
    expect(payload?.learnerProfile).toMatchObject({
      ageBand: '18_plus',
      learnLayout: 'compact',
    });
    expect(payload?.parentalConsent).toEqual({
      status: 'active',
      noticeVersion: '2026-04-v1',
      requestedAt: consentRequestedAt.toISOString(),
      expiresAt: null,
      confirmedAt: consentConfirmedAt.toISOString(),
      followUpSentAt: null,
    });
    expect(payload?.familySettings).toEqual({
      childExitLock: 'math_check',
      allowSiblingSwitch: true,
    });
    expect(payload?.childProfiles).toHaveLength(1);
    expect(payload?.childProfiles[0]).toMatchObject({
      id: childId,
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
    });
    expect(payload?.lessonProgress).toEqual([
      {
        profileId: childId,
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 1,
        bestTier: 'growing',
        lastTier: 'growing',
        lastMode: 'steady',
        lastCompletedAt: completedAtChild.toISOString(),
        updatedAt: completedAtChild.toISOString(),
      },
      {
        profileId: 'self',
        lessonId: 'math-s1-01-subitizing',
        status: 'mastered',
        sessionsCompleted: 1,
        bestTier: 'strong',
        lastTier: 'strong',
        lastMode: 'flash',
        lastCompletedAt: completedAtSelf.toISOString(),
        updatedAt: completedAtSelf.toISOString(),
      },
    ]);
    expect(payload?.feedbackThreads).toHaveLength(1);
    expect(payload?.feedbackThreads[0]).toMatchObject({
      id: aliceThreadId,
      topic: 'curriculum',
      status: 'open',
      notifyByEmail: true,
      notifyOptInAt: feedbackCreatedAt.toISOString(),
    });
    expect(payload?.feedbackThreads[0]?.messages).toHaveLength(3);
    expect(payload?.feedbackThreads[0]?.messages[0]).toMatchObject({
      senderRole: 'user',
      senderLabel: 'You',
      body: 'Please add fractions lessons.',
      redacted: false,
    });
    expect(payload?.feedbackThreads[0]?.messages[1]).toMatchObject({
      senderRole: 'user',
      senderLabel: 'You',
      body: REDACTED_MESSAGE_PLACEHOLDER,
      redacted: true,
    });
    expect(payload?.feedbackThreads[0]?.messages[2]).toMatchObject({
      senderRole: 'admin',
      senderLabel: FEEDBACK_TEAM_DISPLAY_NAME,
      body: 'Fractions are planned for an upcoming stage.',
      redacted: false,
    });
    expect(payload?.sessions).toHaveLength(1);
    expect(payload?.sessions[0]?.id).toBe(sessionId);

    const targetOnly = payload?.auditLog.find((entry) => entry.role === 'admin');
    const selfAction = payload?.auditLog.find((entry) => entry.role === 'parent');
    const actorOnly = payload?.auditLog.find((entry) => entry.role === 'reviewer');
    expect(targetOnly).toMatchObject({ isTarget: true, isActor: false });
    expect(selfAction).toMatchObject({ isTarget: true, isActor: true });
    expect(actorOnly).toMatchObject({ isTarget: false, isActor: true });

    const serialized = JSON.stringify(payload);
    for (const forbidden of [
      secretPasswordHash,
      secretAccessToken,
      secretRefreshToken,
      secretSessionToken,
      secretIp,
      secretUa,
      'unused-alice-avatar.png',
      'bob-secret@studytree.example',
      'Bob Private Learner',
      bobId,
      'Confidential review note',
      'Internal bootstrap note',
      '"password"',
      '"token"',
      '"tokenHash"',
      '"ipAddress"',
      '"userAgent"',
      '"image"',
      '"targetEmail"',
      '"targetName"',
      '"actorLabel"',
      '"reason"',
      '"senderUserId"',
      'Accidental sensitive phone 555-0199',
      'Bob private feedback note never exported to Alice',
      'Alice admin reply on Bob thread must never appear in Alice export',
    ]) {
      expect(serialized).not.toContain(forbidden);
    }
  });

  it('normalizes legacy subitizing progress rows into canonical IDs and warm tiers in account exports', async () => {
    const { controlDb, tenantRouter } = await createExportHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Legacy Export Learner',
      email: 'legacy-export@studytree.example',
    });

    const tenantDb = await tenantRouter.getTenantDb(userId);
    const completedAt = new Date('2026-12-10T09:30:00.000Z');
    await tenantDb.run(sql`
      INSERT INTO lesson_progress (
        profile_id, lesson_id, status, sessions_completed, best_tier, last_tier, last_mode,
        last_completed_at, created_at, updated_at
      ) VALUES (
        'self', 'subitizing', 'completed', 2, 'developing', 'struggle', 'steady',
        ${completedAt.getTime()}, ${completedAt.getTime()}, ${completedAt.getTime()}
      )
    `);

    const payload = await buildUserDataExport({ controlDb, tenantRouter }, userId);
    expect(payload?.lessonProgress).toEqual([
      {
        profileId: 'self',
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 2,
        bestTier: 'growing',
        lastTier: 'tricky',
        lastMode: 'steady',
        lastCompletedAt: completedAt.toISOString(),
        updatedAt: completedAt.toISOString(),
      },
    ]);
  });

  it('returns complete empty-tenant export for brand-new users and throws AccountExportUnavailableError on tenant outage', async () => {
    const { controlDb, tenantRouter } = await createExportHarness();
    const freshUserId = createEntityId('user');
    await controlDb.insert(user).values({
      id: freshUserId,
      name: 'Taylor Fresh',
      email: 'taylor@studytree.example',
    });

    const freshExport = await buildUserDataExport({ controlDb, tenantRouter }, freshUserId);
    expect(freshExport).not.toBeNull();
    expect(freshExport?.account.email).toBe('taylor@studytree.example');
    expect(freshExport?.account.lastSignInAt).toBeNull();
    expect(freshExport?.learnerProfile).toBeNull();
    expect(freshExport?.lessonProgress).toEqual([]);
    expect(freshExport?.feedbackThreads).toEqual([]);
    expect(freshExport?.childProfiles).toEqual([]);
    expect(freshExport?.familySettings).toEqual({
      childExitLock: 'password',
      allowSiblingSwitch: false,
    });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failingRouter = {
      async getTenantDb(): Promise<never> {
        const err = new Error('Sensitive DB URL libsql://secret-token@host.turso.io');
        err.name = 'LibsqlError';
        throw err;
      },
    };

    await expect(
      buildUserDataExport({ controlDb, tenantRouter: failingRouter }, freshUserId),
    ).rejects.toBeInstanceOf(AccountExportUnavailableError);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warnSpy.mock.calls[0])).not.toContain('secret-token');

    const handler = _createAccountExportHandler({ controlDb, tenantRouter: failingRouter });
    const outageResponse = await handler({
      locals: makeAuthLocals(freshUserId, 'Taylor Fresh', 'taylor@studytree.example', ['learner']),
      url: new URL('https://studytree.example/account/export'),
    });
    expect(outageResponse.status).toBe(503);
    expect(outageResponse.headers.get('Cache-Control')).toBe('no-store');
    expect(outageResponse.headers.get('Pragma')).toBe('no-cache');
    expect(outageResponse.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await outageResponse.json()).toEqual({
      error: ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE,
    });

    const missing = await buildUserDataExport(
      { controlDb, tenantRouter: failingRouter },
      createEntityId('user'),
    );
    expect(missing).toBeNull();
  });

  it('GET /account/export redirects unauthenticated requests, returns 404 for deleted accounts, and enforces strict download/no-store headers', async () => {
    const { controlDb, tenantRouter } = await createExportHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Maya Chen',
      email: 'maya@studytree.example',
    });
    const { db: tenantDb } = await tenantRouter.provisionTenantForUser(userId);
    await upsertLearnerProfile(tenantDb, {
      userId,
      ageBand: '13_to_17',
      guardianConfirmed: false,
      learnLayout: 'browse',
    });

    const fixedExportedAt = new Date('2026-12-15T09:30:00.000Z');
    const handler = _createAccountExportHandler({
      controlDb,
      tenantRouter,
      now: () => fixedExportedAt,
    });

    const guestThrown = await catchRedirectOrError(() =>
      handler({
        locals: { roles: [] },
        url: new URL('https://studytree.example/account/export'),
      }),
    );
    expect(guestThrown.status).toBe(303);
    expect(guestThrown.location).toBe('/login?redirectTo=%2Faccount%2Fexport');

    const response = await handler({
      locals: makeAuthLocals(userId, 'Maya Chen', 'maya@studytree.example', ['learner']),
      url: new URL('https://studytree.example/account/export'),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(response.headers.get('Content-Disposition')).toBe(
      `attachment; filename="${_EXPORT_FILENAME}"`,
    );
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Pragma')).toBe('no-cache');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const bodyText = await response.text();
    const parsed = JSON.parse(bodyText) as {
      exportedAt: string;
      account: { id: string; email: string };
      learnerProfile: { ageBand: string; learnLayout: string } | null;
      lessonProgress: unknown[];
    };
    expect(parsed.exportedAt).toBe(fixedExportedAt.toISOString());
    expect(parsed.account.id).toBe(userId);
    expect(parsed.account.email).toBe('maya@studytree.example');
    expect(parsed.learnerProfile?.ageBand).toBe('13_to_17');
    expect(parsed.learnerProfile?.learnLayout).toBe('browse');
    expect(parsed.lessonProgress).toEqual([]);

    const missingUserThrown = await catchRedirectOrError(() =>
      handler({
        locals: makeAuthLocals(createEntityId('user'), 'Ghost', 'ghost@studytree.example', [
          'learner',
        ]),
        url: new URL('https://studytree.example/account/export'),
      }),
    );
    expect(missingUserThrown.status).toBe(404);
  });

  it('GET /account/export enforces 3/15m per-user rate limit with 429 JSON, Retry-After, and no-store headers', async () => {
    const { controlDb, tenantRouter } = await createExportHarness();
    const aliceId = createEntityId('user');
    const bobId = createEntityId('user');
    await controlDb.insert(user).values([
      { id: aliceId, name: 'Alice Export', email: 'alice-export@studytree.example' },
      { id: bobId, name: 'Bob Export', email: 'bob-export@studytree.example' },
    ]);
    await tenantRouter.provisionTenantForUser(aliceId);
    await tenantRouter.provisionTenantForUser(bobId);

    const getTenantSpy = vi.fn(tenantRouter.getTenantDb);
    const now = new Date('2026-12-14T21:00:00.000Z');
    const handler = _createAccountExportHandler({
      controlDb,
      rateLimitDb: controlDb,
      now: () => now,
      tenantRouter: { getTenantDb: getTenantSpy },
    });

    const aliceLocals = makeAuthLocals(aliceId, 'Alice Export', 'alice-export@studytree.example', [
      'learner',
    ]);
    for (let i = 0; i < 3; i += 1) {
      const ok = await handler({
        locals: aliceLocals,
        url: new URL('https://studytree.example/account/export'),
      });
      expect(ok.status).toBe(200);
    }
    expect(getTenantSpy).toHaveBeenCalledTimes(3);

    const limited = await handler({
      locals: aliceLocals,
      url: new URL('https://studytree.example/account/export'),
    });
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect(limited.headers.get('Cache-Control')).toBe('no-store');
    expect(limited.headers.get('Pragma')).toBe('no-cache');
    expect(limited.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await limited.json()).toEqual({
      error: 'Too many export requests. Please try again later.',
    });
    expect(getTenantSpy).toHaveBeenCalledTimes(3);

    const bobOk = await handler({
      locals: makeAuthLocals(bobId, 'Bob Export', 'bob-export@studytree.example', ['learner']),
      url: new URL('https://studytree.example/account/export'),
    });
    expect(bobOk.status).toBe(200);
    expect(getTenantSpy).toHaveBeenCalledTimes(4);
  });

  it('GET /account/export returns 503 JSON with Retry-After and no-store headers when rate-limit DB is degraded', async () => {
    const { controlDb, tenantRouter } = await createExportHarness();
    const emptyRateLimitClient = createClient({ url: ':memory:' });
    const missingTableRateLimitDb = createControlDb(emptyRateLimitClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const userId = createEntityId('user');
      await controlDb.insert(user).values({
        id: userId,
        name: 'Degraded Export',
        email: 'degraded-export@studytree.example',
      });
      const getTenantSpy = vi.fn(tenantRouter.getTenantDb);

      const handler = _createAccountExportHandler({
        controlDb,
        rateLimitDb: missingTableRateLimitDb,
        tenantRouter: { getTenantDb: getTenantSpy },
      });

      const response = await handler({
        locals: makeAuthLocals(userId, 'Degraded Export', 'degraded-export@studytree.example', [
          'learner',
        ]),
        url: new URL('https://studytree.example/account/export'),
      });

      expect(response.status).toBe(503);
      expect(Number(response.headers.get('Retry-After'))).toBeGreaterThan(0);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      expect(response.headers.get('Pragma')).toBe('no-cache');
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(await response.json()).toEqual({
        error: RATE_LIMIT_UNAVAILABLE_MESSAGE,
      });
      expect(getTenantSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      emptyRateLimitClient.close();
    }
  });
});
