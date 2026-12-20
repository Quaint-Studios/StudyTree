import { createClient, type Client } from '@libsql/client/node';
import { and, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_FAMILY_SETTINGS,
  MAX_CHILD_PROFILES,
  PARENTAL_CONSENT_NOTICE_VERSION,
} from '#lib/domain/family/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { account, parentalConsent, user, userRole } from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDriver,
  createTenantDbRouter,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import { listAllLessonProgress, recordLessonCompletion } from '#lib/server/progress/store.ts';
import { resolveSessionFamilyState, verifyParentPassword } from './guard.ts';
import {
  MATH_EXIT_CHALLENGE_TTL_MS,
  createMathExitChallenge,
  resolveActiveLearnerContext,
  signActiveProfileCookie,
  verifyActiveProfileCookie,
  verifyMathExitChallenge,
} from './session.ts';
import {
  PARENTAL_CONSENT_FOLLOWUP_DELAY_MS,
  PARENTAL_CONSENT_TTL_MS,
  cancelPendingParentalConsent,
  confirmParentalConsentByToken,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
  deleteChildProfile,
  getChildProfile,
  getFamilySettings,
  getParentalConsent,
  listChildProfiles,
  revokeParentalConsentAndDeleteChildren,
  upsertFamilySettings,
} from './store.ts';

interface FamilyHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: FamilyHarness[] = [];
const TEST_SECRET = 'test-family-session-secret-0123456789abcdef';

async function createFamilyHarness(): Promise<FamilyHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: FamilyHarness = {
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

async function seedParentUser(controlDb: ControlDb): Promise<string> {
  const userId = createEntityId('user');
  await controlDb.insert(user).values({
    id: userId,
    name: 'Morgan Parent',
    email: `${userId}@studytree.example`,
    emailVerified: true,
  });
  await controlDb.insert(userRole).values([
    { userId, role: 'learner' },
    { userId, role: 'parent' },
  ]);
  return userId;
}

afterEach(() => {
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('parental consent lifecycle and zero child PII in Control DB', () => {
  it('enforces createOrRefresh -> confirm -> replay rejection -> revoke while storing only hashed tokens', async () => {
    const { client, controlDb, tenantRouter } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);
    const t0 = new Date('2026-12-14T08:00:00.000Z');

    const initial = await getParentalConsent(controlDb, userId);
    expect(initial.status).toBe('none');

    const pending = await createOrRefreshPendingParentalConsent(controlDb, userId, t0);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;

    expect(pending.consent.status).toBe('pending');
    expect(pending.consent.noticeVersion).toBe(PARENTAL_CONSENT_NOTICE_VERSION);
    expect(pending.consent.expiresAt).toBe(
      new Date(t0.getTime() + PARENTAL_CONSENT_TTL_MS).toISOString(),
    );
    expect(pending.rawToken).toMatch(/^[0-9a-f]{64}$/);

    const [rawRow] = await controlDb
      .select()
      .from(parentalConsent)
      .where(eq(parentalConsent.userId, userId));
    expect(rawRow?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rawRow?.tokenHash).not.toBe(pending.rawToken);

    const tableInfo = await client.execute('PRAGMA table_info(parental_consent)');
    const columnNames = tableInfo.rows.map((row) => String((row as Record<string, unknown>).name));
    expect(columnNames).toEqual([
      'user_id',
      'status',
      'notice_version',
      'token_hash',
      'requested_at',
      'expires_at',
      'confirmed_at',
      'follow_up_due_at',
      'follow_up_sent_at',
      'updated_at',
    ]);

    const wrongToken = await confirmParentalConsentByToken(
      controlDb,
      userId,
      '0'.repeat(64),
      new Date(t0.getTime() + 60_000),
    );
    expect(wrongToken).toMatchObject({ ok: false, code: 'INVALID_TOKEN' });

    const expiredAttempt = await confirmParentalConsentByToken(
      controlDb,
      userId,
      pending.rawToken,
      new Date(t0.getTime() + PARENTAL_CONSENT_TTL_MS),
    );
    expect(expiredAttempt).toMatchObject({ ok: false, code: 'EXPIRED' });

    const confirmAt = new Date(t0.getTime() + 5 * 60_000);
    const confirmed = await confirmParentalConsentByToken(
      controlDb,
      userId,
      pending.rawToken,
      confirmAt,
    );
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;

    expect(confirmed.consent.status).toBe('active');
    expect(confirmed.consent.confirmedAt).toBe(confirmAt.toISOString());
    expect(confirmed.consent.expiresAt).toBeNull();
    expect(confirmed.consent.followUpSentAt).toBeNull();

    const [activeRow] = await controlDb
      .select()
      .from(parentalConsent)
      .where(eq(parentalConsent.userId, userId));
    expect(activeRow?.tokenHash).toBeNull();
    expect(activeRow?.followUpDueAt?.getTime()).toBe(
      confirmAt.getTime() + PARENTAL_CONSENT_FOLLOWUP_DELAY_MS,
    );

    const replay = await confirmParentalConsentByToken(
      controlDb,
      userId,
      pending.rawToken,
      new Date(confirmAt.getTime() + 1000),
    );
    expect(replay).toMatchObject({ ok: false, code: 'ALREADY_ACTIVE' });

    const refreshActive = await createOrRefreshPendingParentalConsent(
      controlDb,
      userId,
      new Date(confirmAt.getTime() + 2000),
    );
    expect(refreshActive).toMatchObject({ ok: false, code: 'ALREADY_ACTIVE' });

    expect(await cancelPendingParentalConsent(controlDb, userId)).toBe(false);

    const tenantDb = await tenantRouter.getTenantDb(userId);
    const mia = await createChildProfile(
      tenantDb,
      { nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' },
      confirmAt,
    );
    const leo = await createChildProfile(
      tenantDb,
      { nickname: 'Leo', avatarIcon: 'sun', avatarColor: 'amber' },
      confirmAt,
    );
    expect(mia.ok && leo.ok).toBe(true);
    if (!mia.ok || !leo.ok) return;

    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'strong', practiceMode: 'flash' },
      { profileId: DEFAULT_PROGRESS_PROFILE_ID, now: confirmAt },
    );
    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'growing', practiceMode: 'steady' },
      { profileId: mia.child.id, now: confirmAt },
    );
    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'graduate', practiceMode: 'flash' },
      { profileId: leo.child.id, now: confirmAt },
    );

    const revoked = await revokeParentalConsentAndDeleteChildren(controlDb, tenantDb, userId);
    expect(revoked).toEqual({
      consentRevoked: true,
      childrenDeleted: 2,
      progressDeleted: 2,
    });

    expect((await getParentalConsent(controlDb, userId)).status).toBe('none');
    expect(await listChildProfiles(tenantDb)).toEqual([]);

    const remainingProgress = await listAllLessonProgress(tenantDb);
    expect(remainingProgress).toHaveLength(1);
    expect(remainingProgress[0]?.profileId).toBe(DEFAULT_PROGRESS_PROFILE_ID);

    const [stillExistsUser] = await controlDb.select().from(user).where(eq(user.id, userId));
    expect(stillExistsUser?.id).toBe(userId);
  });

  it('allows canceling a pending consent request cleanly', async () => {
    const { controlDb } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);

    await createOrRefreshPendingParentalConsent(
      controlDb,
      userId,
      new Date('2026-12-14T08:00:00.000Z'),
    );
    expect(await cancelPendingParentalConsent(controlDb, userId)).toBe(true);
    expect((await getParentalConsent(controlDb, userId)).status).toBe('none');
    expect(await cancelPendingParentalConsent(controlDb, userId)).toBe(false);
  });
});

describe('child profile cap, isolation, and family settings', () => {
  it('enforces the 6-child cap and isolates deleteChildProfile from siblings and self progress', async () => {
    const { controlDb, tenantRouter } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);
    const tenantDb = await tenantRouter.getTenantDb(userId);
    const baseTime = new Date('2026-12-14T10:00:00.000Z');

    const createdIds: string[] = [];
    for (let i = 1; i <= MAX_CHILD_PROFILES; i += 1) {
      const res = await createChildProfile(
        tenantDb,
        {
          nickname: `Child ${i}`,
          avatarIcon: 'sprout',
          avatarColor: 'sage',
        },
        new Date(baseTime.getTime() + i * 1000),
      );
      expect(res.ok).toBe(true);
      if (res.ok) {
        createdIds.push(res.child.id);
      }
    }

    const seventh = await createChildProfile(
      tenantDb,
      {
        nickname: 'Child 7',
        avatarIcon: 'star',
        avatarColor: 'sky',
      },
      new Date(baseTime.getTime() + 10_000),
    );
    expect(seventh).toMatchObject({ ok: false, code: 'MAX_CHILDREN_REACHED' });

    const [childA, childB] = createdIds;
    expect(childA).toBeDefined();
    expect(childB).toBeDefined();
    if (!childA || !childB) return;

    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'strong', practiceMode: 'flash' },
      { profileId: DEFAULT_PROGRESS_PROFILE_ID, now: baseTime },
    );
    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'growing', practiceMode: 'steady' },
      { profileId: childA, now: baseTime },
    );
    await recordLessonCompletion(
      tenantDb,
      { lessonId: 'math-s1-01-subitizing', completionTier: 'graduate', practiceMode: 'flash' },
      { profileId: childB, now: baseTime },
    );

    expect(await deleteChildProfile(tenantDb, 'not-a-valid-id')).toBe(false);
    expect(await deleteChildProfile(tenantDb, childA)).toBe(true);
    expect(await getChildProfile(tenantDb, childA)).toBeNull();
    expect((await getChildProfile(tenantDb, childB))?.nickname).toBe('Child 2');

    const remainingProgress = await listAllLessonProgress(tenantDb);
    expect(remainingProgress.map((entry) => entry.profileId).sort()).toEqual(
      [DEFAULT_PROGRESS_PROFILE_ID, childB].sort(),
    );

    expect(await getFamilySettings(tenantDb, userId)).toEqual(DEFAULT_FAMILY_SETTINGS);
    const updated = await upsertFamilySettings(
      tenantDb,
      userId,
      { childExitLock: 'math_check', allowSiblingSwitch: true },
      baseTime,
    );
    expect(updated).toEqual({ childExitLock: 'math_check', allowSiblingSwitch: true });
    expect(await getFamilySettings(tenantDb, userId)).toEqual({
      childExitLock: 'math_check',
      allowSiblingSwitch: true,
    });
  });
});

describe('per-session active profile cookie and multi-device independence', () => {
  it('rejects forged signatures, tampered profile IDs, and cross-session replays', async () => {
    const childId = 'chd_0123456789abcdef0123456789abcdef';
    const cookie = await signActiveProfileCookie('sess_device_a', childId, TEST_SECRET);

    expect(await verifyActiveProfileCookie(cookie, 'sess_device_a', TEST_SECRET)).toBe(childId);

    const parts = cookie.split('.');
    const forgedSig = `${parts[0]}.${parts[1]}.${'f'.repeat(64)}`;
    expect(await verifyActiveProfileCookie(forgedSig, 'sess_device_a', TEST_SECRET)).toBeNull();

    const tamperedProfile = `${parts[0]}.chd_fedcba9876543210fedcba9876543210.${parts[2]}`;
    expect(
      await verifyActiveProfileCookie(tamperedProfile, 'sess_device_a', TEST_SECRET),
    ).toBeNull();

    expect(await verifyActiveProfileCookie(cookie, 'sess_device_b', TEST_SECRET)).toBeNull();
    expect(await verifyActiveProfileCookie(cookie, 'sess_device_a', 'wrong-secret')).toBeNull();
    expect(
      await verifyActiveProfileCookie('v2.chd_1234.abcd', 'sess_device_a', TEST_SECRET),
    ).toBeNull();
    expect(await verifyActiveProfileCookie('', 'sess_device_a', TEST_SECRET)).toBeNull();
  });

  it('supports simultaneous independent child sessions across devices and auto-clears on deletion or revocation', async () => {
    const { controlDb, tenantRouter } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);
    const now = new Date('2026-12-14T11:00:00.000Z');

    const pending = await createOrRefreshPendingParentalConsent(controlDb, userId, now);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(controlDb, userId, pending.rawToken, now);

    const tenantDb = await tenantRouter.getTenantDb(userId);
    const mia = await createChildProfile(
      tenantDb,
      { nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' },
      now,
    );
    const leo = await createChildProfile(
      tenantDb,
      { nickname: 'Leo', avatarIcon: 'star', avatarColor: 'sky' },
      now,
    );
    expect(mia.ok && leo.ok).toBe(true);
    if (!mia.ok || !leo.ok) return;

    const cookieA = await signActiveProfileCookie('sess_tablet_a', mia.child.id, TEST_SECRET);
    const cookieB = await signActiveProfileCookie('sess_laptop_b', leo.child.id, TEST_SECRET);

    const resolvedA = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_tablet_a', cookieValue: cookieA },
    );
    const resolvedB = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_laptop_b', cookieValue: cookieB },
    );
    const resolvedParent = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_phone_c', cookieValue: undefined },
    );

    expect(resolvedA).toEqual({
      context: { mode: 'child', profileId: mia.child.id, child: mia.child },
      shouldClearCookie: false,
    });
    expect(resolvedB).toEqual({
      context: { mode: 'child', profileId: leo.child.id, child: leo.child },
      shouldClearCookie: false,
    });
    expect(resolvedParent).toEqual({
      context: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      shouldClearCookie: false,
    });

    const crossReplay = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_laptop_b', cookieValue: cookieA },
    );
    expect(crossReplay).toEqual({
      context: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      shouldClearCookie: true,
    });

    await deleteChildProfile(tenantDb, mia.child.id);
    const afterDeleteMia = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_tablet_a', cookieValue: cookieA },
    );
    expect(afterDeleteMia).toEqual({
      context: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      shouldClearCookie: true,
    });

    const stillActiveLeo = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_laptop_b', cookieValue: cookieB },
    );
    expect(stillActiveLeo.context.mode).toBe('child');
    expect(stillActiveLeo.context.profileId).toBe(leo.child.id);

    await revokeParentalConsentAndDeleteChildren(controlDb, tenantDb, userId);
    const afterRevoke = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_laptop_b', cookieValue: cookieB },
    );
    expect(afterRevoke).toEqual({
      context: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      shouldClearCookie: true,
    });
  });

  it('clears st_active_profile and returns self context when the parent role is revoked', async () => {
    const { controlDb, tenantRouter } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);
    const now = new Date('2026-12-14T11:30:00.000Z');

    const pending = await createOrRefreshPendingParentalConsent(controlDb, userId, now);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(controlDb, userId, pending.rawToken, now);

    const tenantDb = await tenantRouter.getTenantDb(userId);
    const mia = await createChildProfile(
      tenantDb,
      { nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' },
      now,
    );
    expect(mia.ok).toBe(true);
    if (!mia.ok) return;

    const cookie = await signActiveProfileCookie('sess_revoked', mia.child.id, TEST_SECRET);

    const explicitNonParent = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_revoked', cookieValue: cookie, roles: ['learner'] },
    );
    expect(explicitNonParent).toEqual({
      context: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      shouldClearCookie: true,
    });

    await controlDb
      .delete(userRole)
      .where(and(eq(userRole.userId, userId), eq(userRole.role, 'parent')));

    const dbRevokedParent = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_revoked', cookieValue: cookie },
    );
    expect(dbRevokedParent).toEqual({
      context: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      shouldClearCookie: true,
    });
  });

  it('never provisions a tenant DB when resolving active child cookie or self family settings on a zero-tenant account', async () => {
    const { controlDb, tenantRouter } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);
    const now = new Date('2026-12-20T11:30:00.000Z');

    const pending = await createOrRefreshPendingParentalConsent(controlDb, userId, now);
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(controlDb, userId, pending.rawToken, now);

    const provisionSpy = vi.spyOn(tenantRouter, 'getOrProvisionTenantDb');
    const provisionForUserSpy = vi.spyOn(tenantRouter, 'provisionTenantForUser');

    const staleCookie = await signActiveProfileCookie(
      'sess_zero_tenant',
      'chd_0123456789abcdef0123456789abcdef',
      TEST_SECRET,
    );
    const resolved = await resolveActiveLearnerContext(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      { userId, sessionId: 'sess_zero_tenant', cookieValue: staleCookie, roles: ['parent'] },
    );
    expect(resolved).toEqual({
      context: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      shouldClearCookie: true,
    });

    const state = await resolveSessionFamilyState(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      {
        locals: {
          user: {
            id: userId,
            name: 'Morgan Parent',
            email: `${userId}@studytree.example`,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
          },
          session: {
            id: 'sess_zero_tenant',
            userId,
            token: 'tok',
            expiresAt: new Date(now.getTime() + 60_000),
            createdAt: now,
            updatedAt: now,
          },
          roles: ['learner', 'parent'],
        },
        cookies: { get: () => undefined },
        loadSettingsWhenSelf: true,
      },
    );
    expect(state).toEqual({
      activeLearner: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
      familySettings: DEFAULT_FAMILY_SETTINGS,
      isChildModeLocked: false,
      shouldClearCookie: false,
    });
    expect(provisionSpy).not.toHaveBeenCalled();
    expect(provisionForUserSpy).not.toHaveBeenCalled();
    expect(await tenantRouter.getExistingTenantDb(userId)).toBeNull();
  });

  it('uses event.locals memoized family helpers when default deps are active and bypasses them when custom deps are injected', async () => {
    const { controlDb, tenantRouter } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);
    const now = new Date('2026-12-20T12:00:00.000Z');
    const localSettingsSpy = vi.fn(async () => ({
      childExitLock: 'math_check' as const,
      allowSiblingSwitch: true,
    }));

    const fromLocals = await resolveSessionFamilyState(
      {},
      {
        locals: {
          user: {
            id: userId,
            name: 'Morgan Parent',
            email: `${userId}@studytree.example`,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
          },
          roles: ['learner', 'parent'],
          getFamilySettings: localSettingsSpy,
        },
        cookies: { get: () => undefined },
        loadSettingsWhenSelf: true,
      },
    );
    expect(fromLocals.familySettings).toEqual({
      childExitLock: 'math_check',
      allowSiblingSwitch: true,
    });
    expect(localSettingsSpy).toHaveBeenCalledTimes(1);

    const bypassed = await resolveSessionFamilyState(
      { controlDb, tenantRouter, secret: TEST_SECRET },
      {
        locals: {
          user: {
            id: userId,
            name: 'Morgan Parent',
            email: `${userId}@studytree.example`,
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
          },
          roles: ['learner', 'parent'],
          getFamilySettings: localSettingsSpy,
        },
        cookies: { get: () => undefined },
        loadSettingsWhenSelf: true,
      },
    );
    expect(bypassed.familySettings).toEqual(DEFAULT_FAMILY_SETTINGS);
    expect(localSettingsSpy).toHaveBeenCalledTimes(1);
  });

  it('logs a sanitized warning and returns false when verifyParentPassword hits an unexpected scrypt error', async () => {
    const { controlDb } = await createFamilyHarness();
    const userId = await seedParentUser(controlDb);
    await controlDb.insert(account).values({
      id: createEntityId('account'),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: 'corrupted-hash-value',
    });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const ok = await verifyParentPassword(controlDb, userId, 'SecretPass!123', async () => {
        const err = new Error('scrypt failed for parent@example.com');
        (err as Error & { code?: string }).code = 'ERR_CRYPTO_SCRYPT';
        throw err;
      });
      expect(ok).toBe(false);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('parent@example.com');
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('SecretPass!123');
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('server-signed math_check exit challenges', () => {
  it('generates bounded factors and rejects wrong answers, expiry, tampering, and cross-session replay', async () => {
    const t0 = new Date('2026-12-14T12:00:00.000Z');
    const challenge = await createMathExitChallenge('sess_a', t0, TEST_SECRET);

    expect(challenge.a).toBeGreaterThanOrEqual(6);
    expect(challenge.a).toBeLessThanOrEqual(9);
    expect(challenge.b).toBeGreaterThanOrEqual(3);
    expect(challenge.b).toBeLessThanOrEqual(8);

    const correctAnswer = challenge.a * challenge.b;
    expect(
      await verifyMathExitChallenge(
        challenge.challengeToken,
        correctAnswer,
        'sess_a',
        new Date(t0.getTime() + 30_000),
        TEST_SECRET,
      ),
    ).toBe(true);
    expect(
      await verifyMathExitChallenge(
        challenge.challengeToken,
        ` ${correctAnswer} `,
        'sess_a',
        new Date(t0.getTime() + 30_000),
        TEST_SECRET,
      ),
    ).toBe(true);

    expect(
      await verifyMathExitChallenge(
        challenge.challengeToken,
        correctAnswer + 1,
        'sess_a',
        new Date(t0.getTime() + 30_000),
        TEST_SECRET,
      ),
    ).toBe(false);

    expect(
      await verifyMathExitChallenge(
        challenge.challengeToken,
        'not-a-number',
        'sess_a',
        new Date(t0.getTime() + 30_000),
        TEST_SECRET,
      ),
    ).toBe(false);

    expect(
      await verifyMathExitChallenge(
        challenge.challengeToken,
        correctAnswer,
        'sess_b',
        new Date(t0.getTime() + 30_000),
        TEST_SECRET,
      ),
    ).toBe(false);

    expect(
      await verifyMathExitChallenge(
        challenge.challengeToken,
        correctAnswer,
        'sess_a',
        new Date(t0.getTime() + MATH_EXIT_CHALLENGE_TTL_MS),
        TEST_SECRET,
      ),
    ).toBe(false);

    const tampered = challenge.challengeToken.replace(/\.([0-9a-f]{64})$/, `.${'0'.repeat(64)}`);
    expect(
      await verifyMathExitChallenge(
        tampered,
        correctAnswer,
        'sess_a',
        new Date(t0.getTime() + 30_000),
        TEST_SECRET,
      ),
    ).toBe(false);
  });
});
