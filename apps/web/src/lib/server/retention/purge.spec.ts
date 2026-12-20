import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient, type Client } from '@libsql/client/node';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEntityId, toTenantDbName } from '#lib/domain/ids/index.ts';
import { recordUserSignIn } from '#lib/server/auth/activity.ts';
import {
  CURRENT_TERMS_VERSION,
  upsertLearnerProfile,
  upsertUserProfileOnSignup,
} from '#lib/server/auth/profile.ts';
import {
  GDPR_REDACTED_ACTOR_LABEL,
  GDPR_REDACTED_EMAIL,
  GDPR_REDACTED_NAME,
  GDPR_REDACTED_REASON,
  eraseUserAccount,
  grantRole,
  promoteUserToAdminByEmail,
} from '#lib/server/auth/roles.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import {
  feedbackMessage,
  feedbackThread,
  parentalConsent,
  rateLimitBucket,
  roleAuditLog,
  session,
  user,
  userProfile,
  userRole,
  userTenant,
  verification,
} from '#lib/server/db/control/schema.ts';
import {
  PARENTAL_CONSENT_FOLLOWUP_DELAY_MS,
  PARENTAL_CONSENT_TTL_MS,
  confirmParentalConsentByToken,
  createOrRefreshPendingParentalConsent,
} from '#lib/server/family/store.ts';
import {
  createFeedbackThread,
  setFeedbackAutoPurgeEnabled,
  setThreadPreserved,
} from '#lib/server/feedback/store.ts';
import {
  createLocalTenantDriver,
  createTenantDb,
  createTenantDbRouter,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import { createChildProfile, upsertFamilySettings } from '#lib/server/family/store.ts';
import { recordLessonCompletion } from '#lib/server/progress/store.ts';
import {
  ABANDONED_UNVERIFIED_BATCH_LIMIT,
  ABANDONED_UNVERIFIED_MAX_AGE_DAYS,
  ABANDONED_UNVERIFIED_RETENTION_MS,
  AUDIT_PII_RETENTION_MS,
  DORMANT_PURGE_BATCH_LIMIT,
  FEEDBACK_PURGE_BATCH_LIMIT,
  FEEDBACK_RETENTION_MS,
  INACTIVE_ACCOUNT_RETENTION_MS,
  SESSION_RETENTION_GRACE_MS,
  VERIFICATION_RETENTION_GRACE_MS,
  purgeExpiredFeedbackThreads,
  runRetentionPurge,
} from '#lib/server/retention/purge.ts';
import { handleScheduledRetention } from '#lib/server/retention/scheduled.ts';
import {
  createLocalTenantDropHandler,
  createTenantDropRouter,
  createTursoTenantDropHandler,
} from '#lib/server/retention/tenant-drop.ts';
import { parseEraseUserArgs, runEraseUser } from '../../../../scripts/erase-user.ts';
import { parseRetentionArgs, runRetentionCli } from '../../../../scripts/run-retention.ts';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const MINUTE_MS = 60 * 1000;

interface RetentionHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: RetentionHarness[] = [];

async function createRetentionHarness(): Promise<RetentionHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: RetentionHarness = {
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

afterEach(() => {
  vi.restoreAllMocks();
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('retention purge boundaries and dormant account rules', () => {
  it('enforces exact retention boundaries for sessions, verifications, audit PII, and dormant accounts', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    const now = new Date('2029-01-15T03:00:00.000Z');
    const nowMs = now.getTime();

    expect(SESSION_RETENTION_GRACE_MS).toBe(7 * DAY_MS);
    expect(VERIFICATION_RETENTION_GRACE_MS).toBe(DAY_MS);
    expect(AUDIT_PII_RETENTION_MS).toBe(365 * DAY_MS);
    expect(INACTIVE_ACCOUNT_RETENTION_MS).toBe(730 * DAY_MS);

    const activeUserId = createEntityId('user');
    const nearDormantUserId = createEntityId('user');
    const dormantUserId = createEntityId('user');
    const oldCreatedRecentlyActiveId = createEntityId('user');
    const dormantSoleAdminId = createEntityId('user');

    await controlDb.insert(user).values([
      {
        id: activeUserId,
        name: 'Active User',
        email: 'active@studytree.example',
        emailVerified: true,
        createdAt: new Date(nowMs - 30 * DAY_MS),
      },
      {
        id: nearDormantUserId,
        name: 'Near Dormant',
        email: 'near-dormant@studytree.example',
        emailVerified: true,
        createdAt: new Date(nowMs - 729 * DAY_MS),
      },
      {
        id: dormantUserId,
        name: 'Dormant Learner',
        email: 'dormant@studytree.example',
        emailVerified: true,
        createdAt: new Date(nowMs - 800 * DAY_MS),
      },
      {
        id: oldCreatedRecentlyActiveId,
        name: 'Longtime Active',
        email: 'longtime@studytree.example',
        emailVerified: true,
        createdAt: new Date(nowMs - 900 * DAY_MS),
      },
      {
        id: dormantSoleAdminId,
        name: 'Dormant Sole Admin',
        email: 'sole-admin@studytree.example',
        emailVerified: true,
        createdAt: new Date(nowMs - 800 * DAY_MS),
      },
    ]);

    await promoteUserToAdminByEmail(controlDb, 'sole-admin@studytree.example');
    await controlDb
      .update(roleAuditLog)
      .set({ createdAt: new Date(nowMs - 10 * DAY_MS) })
      .where(eq(roleAuditLog.targetUserId, dormantSoleAdminId));
    await recordUserSignIn(controlDb, nearDormantUserId, new Date(nowMs - 729 * DAY_MS));
    await recordUserSignIn(controlDb, dormantUserId, new Date(nowMs - 731 * DAY_MS));
    await recordUserSignIn(controlDb, oldCreatedRecentlyActiveId, new Date(nowMs - 10 * DAY_MS));
    await recordUserSignIn(controlDb, dormantSoleAdminId, new Date(nowMs - 731 * DAY_MS));

    const { db: dormantTenantDb } = await tenantRouter.provisionTenantForUser(dormantUserId);
    await upsertLearnerProfile(dormantTenantDb, {
      userId: dormantUserId,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'default',
    });

    const { db: adminTenantDb } = await tenantRouter.provisionTenantForUser(dormantSoleAdminId);
    await upsertLearnerProfile(adminTenantDb, {
      userId: dormantSoleAdminId,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'compact',
    });

    const keptSessionId = createEntityId('session');
    const deletedSessionId = createEntityId('session');
    const activeSessionId = createEntityId('session');
    await controlDb.insert(session).values([
      {
        id: keptSessionId,
        userId: activeUserId,
        token: 'tok-kept-6d23h',
        expiresAt: new Date(nowMs - (6 * DAY_MS + 23 * HOUR_MS)),
      },
      {
        id: deletedSessionId,
        userId: activeUserId,
        token: 'tok-del-7d1m',
        expiresAt: new Date(nowMs - (7 * DAY_MS + MINUTE_MS)),
      },
      {
        id: activeSessionId,
        userId: activeUserId,
        token: 'tok-future',
        expiresAt: new Date(nowMs + DAY_MS),
      },
    ]);

    const keptVerificationId = createEntityId('verification');
    const deletedVerificationId = createEntityId('verification');
    await controlDb.insert(verification).values([
      {
        id: keptVerificationId,
        identifier: 'active@studytree.example',
        value: 'v-23h',
        expiresAt: new Date(nowMs - 23 * HOUR_MS),
      },
      {
        id: deletedVerificationId,
        identifier: 'active@studytree.example',
        value: 'v-25h',
        expiresAt: new Date(nowMs - 25 * HOUR_MS),
      },
    ]);

    const recentAuditId = createEntityId('roleAudit');
    const agedAuditId = createEntityId('roleAudit');
    await controlDb.insert(roleAuditLog).values([
      {
        id: recentAuditId,
        targetUserId: activeUserId,
        targetEmail: 'active@studytree.example',
        targetName: 'Active User',
        action: 'granted',
        role: 'parent',
        actorUserId: dormantSoleAdminId,
        actorLabel: 'sole-admin@studytree.example',
        reason: 'Recent audit within 364 days',
        piiScrubbed: false,
        actorPiiScrubbed: false,
        createdAt: new Date(nowMs - 364 * DAY_MS),
      },
      {
        id: agedAuditId,
        targetUserId: activeUserId,
        targetEmail: 'active@studytree.example',
        targetName: 'Active User',
        action: 'granted',
        role: 'reviewer',
        actorUserId: dormantSoleAdminId,
        actorLabel: 'sole-admin@studytree.example',
        reason: 'Aged audit past 366 days',
        piiScrubbed: false,
        actorPiiScrubbed: false,
        createdAt: new Date(nowMs - 366 * DAY_MS),
      },
    ]);

    await controlDb.insert(rateLimitBucket).values([
      {
        bucketKey: 'rl:login_ip:expired0001',
        count: 5,
        windowEndAt: new Date(nowMs - MINUTE_MS),
      },
      {
        bucketKey: 'rl:login_ip:boundary0002',
        count: 2,
        windowEndAt: new Date(nowMs),
      },
      {
        bucketKey: 'rl:login_ip:active0003',
        count: 1,
        windowEndAt: new Date(nowMs + 10 * MINUTE_MS),
      },
    ]);

    const summary = await runRetentionPurge({ controlDb, tenantRouter }, now);

    expect(summary).toEqual({
      sessionsDeleted: 1,
      verificationsDeleted: 1,
      rateLimitBucketsDeleted: 1,
      auditTargetsScrubbed: 1,
      auditActorsScrubbed: 1,
      abandonedUnverifiedPurged: 0,
      dormantAccountsDeleted: 1,
      dormantAdminsSkipped: 1,
      erasureErrors: 0,
      expiredParentalConsentsDeleted: 0,
      parentalConsentFollowUpsSent: 0,
      feedbackThreadsDeleted: 0,
      feedbackMessagesDeleted: 0,
    });

    const remainingBuckets = await controlDb.select().from(rateLimitBucket);
    expect(remainingBuckets.map((r) => r.bucketKey).sort()).toEqual([
      'rl:login_ip:active0003',
      'rl:login_ip:boundary0002',
    ]);

    const remainingSessions = await controlDb.select().from(session);
    expect(remainingSessions.map((r) => r.id).sort()).toEqual(
      [keptSessionId, activeSessionId].sort(),
    );

    const remainingVerifications = await controlDb.select().from(verification);
    expect(remainingVerifications.map((r) => r.id)).toEqual([keptVerificationId]);

    const [recentAudit] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, recentAuditId));
    expect(recentAudit.piiScrubbed).toBe(false);
    expect(recentAudit.actorPiiScrubbed).toBe(false);
    expect(recentAudit.targetEmail).toBe('active@studytree.example');
    expect(recentAudit.actorLabel).toBe('sole-admin@studytree.example');

    const [agedAudit] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, agedAuditId));
    expect(agedAudit.piiScrubbed).toBe(true);
    expect(agedAudit.actorPiiScrubbed).toBe(true);
    expect(agedAudit.targetUserId).toBeNull();
    expect(agedAudit.actorUserId).toBeNull();
    expect(agedAudit.targetEmail).toBe(GDPR_REDACTED_EMAIL);
    expect(agedAudit.targetName).toBe(GDPR_REDACTED_NAME);
    expect(agedAudit.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);
    expect(agedAudit.reason).toBe(GDPR_REDACTED_REASON);

    const remainingUsers = await controlDb.select({ id: user.id }).from(user);
    expect(remainingUsers.map((r) => r.id).sort()).toEqual(
      [activeUserId, nearDormantUserId, oldCreatedRecentlyActiveId, dormantSoleAdminId].sort(),
    );

    const [soleAdminTenant] = await controlDb
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, dormantSoleAdminId));
    expect(soleAdminTenant?.status).toBe('active');
    const soleAdminDb = await tenantRouter.getTenantDb(dormantSoleAdminId);
    expect(await controlDb.select().from(user).where(eq(user.id, dormantUserId))).toHaveLength(0);
    expect(soleAdminDb).toBeDefined();
  });

  it('scrubs remaining cross-user target or actor audit PII independently after 365 days', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    const adminAId = createEntityId('user');
    const adminKeepId = createEntityId('user');
    const userBId = createEntityId('user');
    const userCId = createEntityId('user');
    const t0 = new Date('2026-01-01T00:00:00.000Z');

    await controlDb.insert(user).values([
      { id: adminAId, name: 'Admin A', email: 'admin-a@studytree.example', createdAt: t0 },
      { id: adminKeepId, name: 'Admin Keep', email: 'admin-keep@studytree.example', createdAt: t0 },
      { id: userBId, name: 'User B', email: 'user-b@studytree.example', createdAt: t0 },
      { id: userCId, name: 'User C', email: 'user-c@studytree.example', createdAt: t0 },
    ]);

    await promoteUserToAdminByEmail(controlDb, 'admin-a@studytree.example');
    await promoteUserToAdminByEmail(controlDb, 'admin-keep@studytree.example');

    await grantRole(controlDb, {
      targetUserId: userBId,
      role: 'reviewer',
      actorUserId: adminAId,
      actorLabel: 'admin-a@studytree.example',
      reason: 'User B review access',
    });

    await grantRole(controlDb, {
      targetUserId: userCId,
      role: 'moderator',
      actorUserId: adminKeepId,
      actorLabel: 'admin-keep@studytree.example',
      reason: 'User C moderation access',
    });

    const [rowAB] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.targetUserId, userBId));
    const [rowKeepC] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.targetUserId, userCId));

    await controlDb
      .update(roleAuditLog)
      .set({ createdAt: t0 })
      .where(eq(roleAuditLog.id, rowAB.id));
    await controlDb
      .update(roleAuditLog)
      .set({ createdAt: t0 })
      .where(eq(roleAuditLog.id, rowKeepC.id));

    const eraseA = await eraseUserAccount(controlDb, tenantRouter, adminAId);
    expect(eraseA.ok).toBe(true);

    const [afterEraseA] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, rowAB.id));
    expect(afterEraseA.actorPiiScrubbed).toBe(true);
    expect(afterEraseA.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);
    expect(afterEraseA.piiScrubbed).toBe(false);
    expect(afterEraseA.targetEmail).toBe('user-b@studytree.example');
    expect(afterEraseA.targetName).toBe('User B');

    const eraseC = await eraseUserAccount(controlDb, tenantRouter, userCId);
    expect(eraseC.ok).toBe(true);

    const [afterEraseC] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, rowKeepC.id));
    expect(afterEraseC.piiScrubbed).toBe(true);
    expect(afterEraseC.targetEmail).toBe(GDPR_REDACTED_EMAIL);
    expect(afterEraseC.targetName).toBe(GDPR_REDACTED_NAME);
    expect(afterEraseC.actorPiiScrubbed).toBe(false);
    expect(afterEraseC.actorLabel).toBe('admin-keep@studytree.example');

    const after366Days = new Date(t0.getTime() + 366 * DAY_MS);
    await recordUserSignIn(controlDb, userBId, after366Days);
    await recordUserSignIn(controlDb, adminKeepId, after366Days);

    const summary = await runRetentionPurge({ controlDb, tenantRouter }, after366Days);
    expect(summary.auditTargetsScrubbed).toBe(1);
    expect(summary.auditActorsScrubbed).toBe(1);

    const [finalAB] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, rowAB.id));
    expect(finalAB.piiScrubbed).toBe(true);
    expect(finalAB.actorPiiScrubbed).toBe(true);
    expect(finalAB.targetEmail).toBe(GDPR_REDACTED_EMAIL);
    expect(finalAB.targetName).toBe(GDPR_REDACTED_NAME);
    expect(finalAB.reason).toBe(GDPR_REDACTED_REASON);

    const [finalKeepC] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, rowKeepC.id));
    expect(finalKeepC.piiScrubbed).toBe(true);
    expect(finalKeepC.actorPiiScrubbed).toBe(true);
    expect(finalKeepC.actorUserId).toBeNull();
    expect(finalKeepC.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);
  });
});

describe('tenant drop safety, scheduled worker env resilience, and operator CLIs', () => {
  it('blocks local tenant drop on remote URLs and rolls back user_tenant status on handler failure', async () => {
    const { controlDb } = await createRetentionHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Remote Tenant User',
      email: 'remote@studytree.example',
    });
    const dbName = 'st-ten-01j9x7k0000000000000000001';
    await controlDb.insert(userTenant).values({
      userId,
      tenantId: createEntityId('tenant'),
      dbName,
      dbUrl: 'libsql://st-ten-01j9x7k0000000000000000001-org.turso.io',
      status: 'active',
    });

    const localDropRouter = createTenantDropRouter(controlDb, createLocalTenantDropHandler());
    await expect(localDropRouter.dropTenantForUser(userId)).rejects.toThrow(/TENANT_DB_DRIVER/);

    const [afterFailedDrop] = await controlDb
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, userId));
    expect(afterFailedDrop.status).toBe('active');
    expect(afterFailedDrop.deletedAt).toBeNull();

    const secretToken = 'turso-secret-token-never-log';
    const tursoHandler = createTursoTenantDropHandler({
      org: 'studytree-org',
      apiToken: secretToken,
      fetchImpl: vi.fn<typeof fetch>(
        async () => new Response(`fail ${secretToken}`, { status: 500 }),
      ),
    });
    const tursoRouter = createTenantDropRouter(controlDb, tursoHandler);
    let errMsg = '';
    try {
      await tursoRouter.dropTenantForUser(userId);
    } catch (err) {
      errMsg = err instanceof Error ? err.message : String(err);
    }
    expect(errMsg).toContain('500');
    expect(errMsg).not.toContain(secretToken);

    const [afterTursoFail] = await controlDb
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, userId));
    expect(afterTursoFail.status).toBe('active');
  });

  it('drops all 4 tenant tables cleanly when local tenant drop purges a populated tenant database', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'studytree-tenant-drop-'));
    const tenantId = createEntityId('tenant');
    const dbName = toTenantDbName(tenantId);
    const dbPath = join(tempDir, `${dbName}.db`);
    const fileUrl = pathToFileURL(dbPath).href;
    const ownerUserId = createEntityId('user');
    let heldClient: Client | null = null;

    try {
      const seedClient = createClient({ url: fileUrl });
      await ensureTenantSchema(seedClient);
      const tenantDb = createTenantDb(seedClient);

      await upsertLearnerProfile(tenantDb, {
        userId: ownerUserId,
        ageBand: '18_plus',
        guardianConfirmed: false,
        learnLayout: 'default',
      });
      await upsertFamilySettings(tenantDb, ownerUserId, {
        childExitLock: 'password',
        allowSiblingSwitch: false,
      });
      const childRes = await createChildProfile(tenantDb, {
        nickname: 'Sam',
        avatarIcon: 'sprout',
        avatarColor: 'sage',
      });
      expect(childRes.ok).toBe(true);
      if (childRes.ok) {
        await recordLessonCompletion(
          tenantDb,
          {
            lessonId: 'math-s1-01-subitizing',
            completionTier: 'strong',
            practiceMode: 'flash',
          },
          { profileId: childRes.child.id },
        );
      }
      seedClient.close();

      // Hold a secondary handle on Windows so the fallback table-purge path executes;
      // on POSIX, local drop unlinks the file directly.
      if (process.platform === 'win32') {
        heldClient = createClient({ url: fileUrl });
        await heldClient.execute('SELECT count(*) FROM child_profile');
      }

      const localHandler = createLocalTenantDropHandler({ baseDir: tempDir });
      await localHandler.drop(dbName, fileUrl);

      if (existsSync(dbPath)) {
        const inspectClient = heldClient ?? createClient({ url: fileUrl });
        const tables = await inspectClient.execute(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('learner_profile', 'lesson_progress', 'child_profile', 'family_settings')",
        );
        expect(tables.rows).toHaveLength(0);
        if (!heldClient) {
          inspectClient.close();
        }
      } else {
        expect(existsSync(dbPath)).toBe(false);
      }
    } finally {
      heldClient?.close();
      await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  it('handleScheduledRetention handles missing or unsupported DATABASE_URL safely without crashing or leaking secrets', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const missingResult = await handleScheduledRetention({}, {});
    expect(missingResult).toEqual({
      sessionsDeleted: 0,
      verificationsDeleted: 0,
      rateLimitBucketsDeleted: 0,
      auditTargetsScrubbed: 0,
      auditActorsScrubbed: 0,
      abandonedUnverifiedPurged: 0,
      dormantAccountsDeleted: 0,
      dormantAdminsSkipped: 0,
      erasureErrors: 0,
      expiredParentalConsentsDeleted: 0,
      parentalConsentFollowUpsSent: 0,
      feedbackThreadsDeleted: 0,
      feedbackMessagesDeleted: 0,
    });

    const localUrlResult = await handleScheduledRetention(
      {},
      {
        DATABASE_URL: 'file:local.db',
        DATABASE_AUTH_TOKEN: 'super-secret-db-token',
        TURSO_API_TOKEN: 'super-secret-turso-token',
      },
    );
    expect(localUrlResult).toEqual({
      sessionsDeleted: 0,
      verificationsDeleted: 0,
      rateLimitBucketsDeleted: 0,
      auditTargetsScrubbed: 0,
      auditActorsScrubbed: 0,
      abandonedUnverifiedPurged: 0,
      dormantAccountsDeleted: 0,
      dormantAdminsSkipped: 0,
      erasureErrors: 0,
      expiredParentalConsentsDeleted: 0,
      parentalConsentFollowUpsSent: 0,
      feedbackThreadsDeleted: 0,
      feedbackMessagesDeleted: 0,
    });

    const logged = JSON.stringify(warnSpy.mock.calls);
    expect(logged).not.toContain('super-secret-db-token');
    expect(logged).not.toContain('super-secret-turso-token');

    const { controlDb, tenantRouter } = await createRetentionHarness();
    const skipNow = new Date('2029-06-01T03:00:00.000Z');
    const skipDormantId = createEntityId('user');
    await controlDb.insert(user).values({
      id: skipDormantId,
      name: 'Skipped Dormant',
      email: 'skip-dormant@studytree.example',
      emailVerified: true,
      createdAt: new Date(skipNow.getTime() - 800 * DAY_MS),
    });
    await controlDb.insert(session).values({
      id: createEntityId('session'),
      userId: skipDormantId,
      token: 'expired-while-skipping-dormant',
      expiresAt: new Date(skipNow.getTime() - 10 * DAY_MS),
    });
    const skippedSummary = await runRetentionPurge({ controlDb, tenantRouter }, skipNow, {
      skipDormantAccounts: true,
    });
    expect(skippedSummary.sessionsDeleted).toBe(1);
    expect(skippedSummary.dormantAccountsDeleted).toBe(0);
    expect(await controlDb.select().from(user).where(eq(user.id, skipDormantId))).toHaveLength(1);
  });

  it('enforces --confirm and non-PII error/log output in erase-user and run-retention CLIs', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();

    expect(parseEraseUserArgs(['--email', 'alice@example.com']).ok).toBe(false);
    expect(parseEraseUserArgs(['--email', 'a@b.com', '--user-id', 'usr_1', '--confirm']).ok).toBe(
      false,
    );
    const badArg = parseEraseUserArgs(['alice@secret.example', '--confirm']);
    expect(badArg.ok).toBe(false);
    if (!badArg.ok) {
      expect(badArg.error).not.toContain('alice@secret.example');
    }

    const parsedEmail = parseEraseUserArgs(['--email', '  Alice@Example.COM  ', '--confirm']);
    expect(parsedEmail).toEqual({
      ok: true,
      target: { kind: 'email', email: 'alice@example.com' },
    });

    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Alice CLI',
      email: 'Alice@Example.COM',
    });
    await tenantRouter.provisionTenantForUser(userId);

    const eraseResult = await runEraseUser({
      db: controlDb,
      tenantRouter,
      target: { kind: 'email', email: 'alice@example.com' },
    });
    expect(eraseResult.ok).toBe(true);
    if (eraseResult.ok) {
      expect(eraseResult.exitCode).toBe(0);
      expect(eraseResult.tenantDropped).toBe(true);
      expect(eraseResult.message).toContain(userId);
      expect(eraseResult.message).not.toContain('Alice');
      expect(eraseResult.message).not.toContain('example.com');
    }

    const badRetentionArg = parseRetentionArgs(['secret-token-value']);
    expect(badRetentionArg.ok).toBe(false);
    if (!badRetentionArg.ok) {
      expect(badRetentionArg.error).not.toContain('secret-token-value');
    }
    expect(parseRetentionArgs(['--now', 'not-a-date']).ok).toBe(false);

    const validRetentionArg = parseRetentionArgs(['--now', '2029-01-01T00:00:00.000Z']);
    expect(validRetentionArg.ok).toBe(true);

    const retentionResult = await runRetentionCli({
      db: controlDb,
      tenantRouter,
      now: new Date('2029-01-01T00:00:00.000Z'),
    });
    expect(retentionResult.ok).toBe(true);
    expect(retentionResult.exitCode).toBe(0);
    expect(retentionResult.message).toContain('sessionsDeleted=0');
    expect(retentionResult.message).toContain('rateLimitBucketsDeleted=0');
    expect(retentionResult.message).toContain('dormantAdminsSkipped=0');
    expect(retentionResult.message).toContain('expiredParentalConsentsDeleted=0');
    expect(retentionResult.message).toContain('parentalConsentFollowUpsSent=0');
    expect(retentionResult.message).toContain('feedbackThreadsDeleted=0');
    expect(retentionResult.message).toContain('feedbackMessagesDeleted=0');
  });

  it('purges pending consents older than 72h, preserves fresh pending consents, and sends 12h delayed follow-ups exactly once', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    const runAt = new Date('2027-03-10T04:00:00.000Z');
    const runAtMs = runAt.getTime();

    const expiredPendingId = createEntityId('user');
    const freshPendingId = createEntityId('user');
    const dueActiveId = createEntityId('user');
    const futureActiveId = createEntityId('user');

    await controlDb.insert(user).values([
      {
        id: expiredPendingId,
        name: 'Expired Parent',
        email: 'expired-parent@studytree.example',
        createdAt: new Date(runAtMs - 10 * DAY_MS),
      },
      {
        id: freshPendingId,
        name: 'Fresh Parent',
        email: 'fresh-parent@studytree.example',
        createdAt: new Date(runAtMs - 10 * DAY_MS),
      },
      {
        id: dueActiveId,
        name: 'Due Followup Parent',
        email: 'due-parent@studytree.example',
        createdAt: new Date(runAtMs - 10 * DAY_MS),
      },
      {
        id: futureActiveId,
        name: 'Future Followup Parent',
        email: 'future-parent@studytree.example',
        createdAt: new Date(runAtMs - 10 * DAY_MS),
      },
    ]);

    await createOrRefreshPendingParentalConsent(
      controlDb,
      expiredPendingId,
      new Date(runAtMs - PARENTAL_CONSENT_TTL_MS - MINUTE_MS),
    );
    await createOrRefreshPendingParentalConsent(
      controlDb,
      freshPendingId,
      new Date(runAtMs - HOUR_MS),
    );

    const duePending = await createOrRefreshPendingParentalConsent(
      controlDb,
      dueActiveId,
      new Date(runAtMs - PARENTAL_CONSENT_FOLLOWUP_DELAY_MS - 2 * HOUR_MS),
    );
    expect(duePending.ok).toBe(true);
    if (duePending.ok) {
      await confirmParentalConsentByToken(
        controlDb,
        dueActiveId,
        duePending.rawToken,
        new Date(runAtMs - PARENTAL_CONSENT_FOLLOWUP_DELAY_MS - MINUTE_MS),
      );
    }

    const futurePending = await createOrRefreshPendingParentalConsent(
      controlDb,
      futureActiveId,
      new Date(runAtMs - 2 * HOUR_MS),
    );
    expect(futurePending.ok).toBe(true);
    if (futurePending.ok) {
      await confirmParentalConsentByToken(
        controlDb,
        futureActiveId,
        futurePending.rawToken,
        new Date(runAtMs - HOUR_MS),
      );
    }

    const sentFollowUps: Array<{ userId: string; email: string; familyUrl: string }> = [];
    const firstSummary = await runRetentionPurge(
      {
        controlDb,
        tenantRouter,
        appOrigin: 'https://studytree.org',
        sendParentalConsentFollowUp: async (payload) => {
          sentFollowUps.push({
            userId: payload.userId,
            email: payload.email,
            familyUrl: payload.familyUrl,
          });
        },
      },
      runAt,
    );

    expect(firstSummary.expiredParentalConsentsDeleted).toBe(1);
    expect(firstSummary.parentalConsentFollowUpsSent).toBe(1);
    expect(sentFollowUps).toEqual([
      {
        userId: dueActiveId,
        email: 'due-parent@studytree.example',
        familyUrl: 'https://studytree.org/family',
      },
    ]);

    const remainingConsents = await controlDb.select().from(parentalConsent);
    expect(remainingConsents.map((row) => row.userId).sort()).toEqual(
      [freshPendingId, dueActiveId, futureActiveId].sort(),
    );
    const dueRow = remainingConsents.find((row) => row.userId === dueActiveId);
    expect(dueRow?.followUpSentAt?.getTime()).toBe(runAtMs);

    const secondSummary = await runRetentionPurge(
      {
        controlDb,
        tenantRouter,
        appOrigin: 'https://studytree.org',
        sendParentalConsentFollowUp: async (payload) => {
          sentFollowUps.push({
            userId: payload.userId,
            email: payload.email,
            familyUrl: payload.familyUrl,
          });
        },
      },
      new Date(runAtMs + HOUR_MS),
    );
    expect(secondSummary.expiredParentalConsentsDeleted).toBe(0);
    expect(secondSummary.parentalConsentFollowUpsSent).toBe(0);
    expect(sentFollowUps).toHaveLength(1);
  });

  it('enforces unconditional 365-day feedback retention on unpreserved threads, protects preserved threads, and respects the 100-thread batch bound', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    expect(FEEDBACK_RETENTION_MS).toBe(365 * DAY_MS);
    expect(FEEDBACK_PURGE_BATCH_LIMIT).toBe(100);

    const runAt = new Date('2029-06-01T03:00:00.000Z');
    const runAtMs = runAt.getTime();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Feedback Retention User',
      email: 'fb-retention@studytree.example',
      createdAt: new Date(runAtMs - 400 * DAY_MS),
    });
    await recordUserSignIn(controlDb, userId, new Date(runAtMs - 10 * DAY_MS));

    const freshThread = await createFeedbackThread(controlDb, {
      userId,
      topic: 'feedback',
      body: 'Recent note within 364 days',
      now: new Date(runAtMs - 364 * DAY_MS),
    });
    const expiredUnpreserved = await createFeedbackThread(controlDb, {
      userId,
      topic: 'bug',
      body: 'Expired unpreserved note past 366 days',
      now: new Date(runAtMs - 366 * DAY_MS),
    });
    const expiredPreserved = await createFeedbackThread(controlDb, {
      userId,
      topic: 'curriculum',
      body: 'Expired preserved note past 366 days',
      now: new Date(runAtMs - 366 * DAY_MS),
    });
    expect(freshThread.ok && expiredUnpreserved.ok && expiredPreserved.ok).toBe(true);
    if (!freshThread.ok || !expiredUnpreserved.ok || !expiredPreserved.ok) {
      return;
    }

    await setThreadPreserved(controlDb, expiredPreserved.thread.id, true);

    // Even if a legacy control_setting row disables feedback_auto_purge_enabled,
    // 365-day purging runs unconditionally on unpreserved threads while honoring preserved flags.
    await setFeedbackAutoPurgeEnabled(controlDb, false, userId, runAt);
    const activeSummary = await runRetentionPurge({ controlDb, tenantRouter }, runAt);
    expect(activeSummary.feedbackThreadsDeleted).toBe(1);
    expect(activeSummary.feedbackMessagesDeleted).toBe(1);

    const remainingThreads = await controlDb.select().from(feedbackThread);
    expect(remainingThreads.map((row) => row.id).sort()).toEqual(
      [freshThread.thread.id, expiredPreserved.thread.id].sort(),
    );
    expect(
      await controlDb
        .select()
        .from(feedbackMessage)
        .where(eq(feedbackMessage.threadId, expiredUnpreserved.thread.id)),
    ).toHaveLength(0);

    const batchRows: Array<typeof feedbackThread.$inferInsert> = [];
    const batchMsgs: Array<typeof feedbackMessage.$inferInsert> = [];
    const expiredAt = new Date(runAtMs - 370 * DAY_MS);
    for (let i = 0; i < 105; i += 1) {
      const tid = createEntityId('feedbackThread');
      batchRows.push({
        id: tid,
        userId,
        topic: 'hello',
        status: 'closed',
        notifyByEmail: false,
        preserved: false,
        messageCount: 1,
        lastMessageAt: new Date(expiredAt.getTime() + i * 1000),
        lastSenderRole: 'user',
        createdAt: expiredAt,
        updatedAt: expiredAt,
      });
      batchMsgs.push({
        id: createEntityId('feedbackMessage'),
        threadId: tid,
        senderRole: 'user',
        senderUserId: userId,
        body: `Batch note #${i}`,
        createdAt: expiredAt,
      });
    }
    await controlDb.insert(feedbackThread).values(batchRows);
    await controlDb.insert(feedbackMessage).values(batchMsgs);

    const firstBatch = await purgeExpiredFeedbackThreads(controlDb, runAt);
    expect(firstBatch).toEqual({
      threadsDeleted: FEEDBACK_PURGE_BATCH_LIMIT,
      messagesDeleted: FEEDBACK_PURGE_BATCH_LIMIT,
    });

    const secondBatch = await purgeExpiredFeedbackThreads(controlDb, runAt);
    expect(secondBatch).toEqual({
      threadsDeleted: 5,
      messagesDeleted: 5,
    });
  });

  it('runs parental consent follow-ups before dormant purges with atomic claim-first and rollback on send failure', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    const runAt = new Date('2029-07-01T03:00:00.000Z');
    const runAtMs = runAt.getTime();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const parentId = createEntityId('user');
    const dormantId = createEntityId('user');
    await controlDb.insert(user).values([
      {
        id: parentId,
        name: 'Active Parent',
        email: 'claim-parent@studytree.example',
        createdAt: new Date(runAtMs - 10 * DAY_MS),
      },
      {
        id: dormantId,
        name: 'Dormant User',
        email: 'order-dormant@studytree.example',
        createdAt: new Date(runAtMs - 800 * DAY_MS),
      },
    ]);
    await tenantRouter.provisionTenantForUser(dormantId);

    const pending = await createOrRefreshPendingParentalConsent(
      controlDb,
      parentId,
      new Date(runAtMs - PARENTAL_CONSENT_FOLLOWUP_DELAY_MS - 2 * HOUR_MS),
    );
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(
      controlDb,
      parentId,
      pending.rawToken,
      new Date(runAtMs - PARENTAL_CONSENT_FOLLOWUP_DELAY_MS - MINUTE_MS),
    );

    const events: string[] = [];
    let failFirstSend = true;
    let claimedBeforeSend = false;

    const trackingRouter = {
      async dropTenantForUser(userId: string): Promise<boolean> {
        events.push(`drop:${userId}`);
        return tenantRouter.dropTenantForUser(userId);
      },
    };

    const firstSummary = await runRetentionPurge(
      {
        controlDb,
        tenantRouter: trackingRouter,
        sendParentalConsentFollowUp: async (payload) => {
          events.push(`followup:${payload.userId}`);
          const [rowDuringSend] = await controlDb
            .select({ followUpSentAt: parentalConsent.followUpSentAt })
            .from(parentalConsent)
            .where(eq(parentalConsent.userId, payload.userId));
          claimedBeforeSend = rowDuringSend?.followUpSentAt?.getTime() === runAtMs;

          if (failFirstSend) {
            failFirstSend = false;
            throw new Error('Transient Plunk outage');
          }
        },
      },
      runAt,
    );

    expect(claimedBeforeSend).toBe(true);
    expect(events).toEqual([`followup:${parentId}`, `drop:${dormantId}`]);
    expect(firstSummary.parentalConsentFollowUpsSent).toBe(0);
    expect(firstSummary.dormantAccountsDeleted).toBe(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    // Failed send rolled back followUpSentAt to null so a retry delivers the notice.
    const [afterFailure] = await controlDb
      .select({ followUpSentAt: parentalConsent.followUpSentAt })
      .from(parentalConsent)
      .where(eq(parentalConsent.userId, parentId));
    expect(afterFailure?.followUpSentAt).toBeNull();

    const retrySummary = await runRetentionPurge(
      {
        controlDb,
        tenantRouter: trackingRouter,
        sendParentalConsentFollowUp: async () => undefined,
      },
      new Date(runAtMs + MINUTE_MS),
    );
    expect(retrySummary.parentalConsentFollowUpsSent).toBe(1);

    const [afterRetry] = await controlDb
      .select({ followUpSentAt: parentalConsent.followUpSentAt })
      .from(parentalConsent)
      .where(eq(parentalConsent.userId, parentId));
    expect(afterRetry?.followUpSentAt?.getTime()).toBe(runAtMs + MINUTE_MS);
  });

  it('isolates per-account dormant erasure errors and enforces DORMANT_PURGE_BATCH_LIMIT = 25', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    expect(DORMANT_PURGE_BATCH_LIMIT).toBe(25);

    const runAt = new Date('2029-08-01T03:00:00.000Z');
    const runAtMs = runAt.getTime();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const dormantIds: string[] = [];
    for (let i = 0; i < 30; i += 1) {
      const uid = createEntityId('user');
      dormantIds.push(uid);
      await controlDb.insert(user).values({
        id: uid,
        name: `Dormant ${i}`,
        email: `dormant-${i}@studytree.example`,
        emailVerified: true,
        createdAt: new Date(runAtMs - (800 + (30 - i)) * DAY_MS),
      });
    }

    const failingUserId = dormantIds[0]!;
    let shouldFailFirstUser = true;
    const flakyRouter = {
      async dropTenantForUser(userId: string): Promise<boolean> {
        if (userId === failingUserId && shouldFailFirstUser) {
          shouldFailFirstUser = false;
          throw new Error('Turso API 503 for dormant-0@studytree.example');
        }
        return tenantRouter.dropTenantForUser(userId);
      },
    };

    const firstRun = await runRetentionPurge({ controlDb, tenantRouter: flakyRouter }, runAt);
    expect(firstRun.erasureErrors).toBe(1);
    expect(firstRun.dormantAccountsDeleted).toBe(DORMANT_PURGE_BATCH_LIMIT - 1);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('dormant-0@studytree.example');

    // Remaining 6 dormant accounts (the failed first user + 5 beyond the 25-user batch cap) clear on run 2.
    const secondRun = await runRetentionPurge({ controlDb, tenantRouter: flakyRouter }, runAt);
    expect(secondRun.erasureErrors).toBe(0);
    expect(secondRun.dormantAccountsDeleted).toBe(6);
    expect(await controlDb.select({ id: user.id }).from(user)).toHaveLength(0);
  });
});

describe('14-day abandoned-unverified account silent purge', () => {
  it('silently purges an abandoned unverified account including its user_profile row with zero emails sent', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    expect(ABANDONED_UNVERIFIED_MAX_AGE_DAYS).toBe(14);
    expect(ABANDONED_UNVERIFIED_RETENTION_MS).toBe(14 * DAY_MS);
    expect(ABANDONED_UNVERIFIED_BATCH_LIMIT).toBe(25);

    const runAt = new Date('2029-09-01T03:00:00.000Z');
    const runAtMs = runAt.getTime();
    const createdAt = new Date(runAtMs - (14 * DAY_MS + MINUTE_MS));

    const abandonedId = createEntityId('user');
    const followUpParentId = createEntityId('user');
    const dormantVerifiedId = createEntityId('user');

    await controlDb.insert(user).values([
      {
        id: abandonedId,
        name: 'Abandoned Unverified',
        email: 'abandoned@studytree.example',
        emailVerified: false,
        createdAt,
      },
      {
        id: followUpParentId,
        name: 'Follow-Up Parent',
        email: 'followup-order@studytree.example',
        emailVerified: true,
        createdAt: new Date(runAtMs - 10 * DAY_MS),
      },
      {
        id: dormantVerifiedId,
        name: 'Dormant Verified',
        email: 'dormant-order@studytree.example',
        emailVerified: true,
        createdAt: new Date(runAtMs - 800 * DAY_MS),
      },
    ]);

    await upsertUserProfileOnSignup(controlDb, {
      userId: abandonedId,
      ageBand: '18_plus',
      termsAcceptedAt: createdAt,
      termsVersion: CURRENT_TERMS_VERSION,
      now: createdAt,
    });
    await controlDb.insert(userRole).values({
      userId: abandonedId,
      role: 'learner',
    });
    await controlDb.insert(session).values({
      id: createEntityId('session'),
      userId: abandonedId,
      token: 'expired-abandoned-session',
      expiresAt: new Date(runAtMs),
    });

    const pending = await createOrRefreshPendingParentalConsent(
      controlDb,
      followUpParentId,
      new Date(runAtMs - PARENTAL_CONSENT_FOLLOWUP_DELAY_MS - 2 * HOUR_MS),
    );
    expect(pending.ok).toBe(true);
    if (!pending.ok) return;
    await confirmParentalConsentByToken(
      controlDb,
      followUpParentId,
      pending.rawToken,
      new Date(runAtMs - PARENTAL_CONSENT_FOLLOWUP_DELAY_MS - MINUTE_MS),
    );

    await tenantRouter.provisionTenantForUser(dormantVerifiedId);

    const events: string[] = [];
    const sentEmails: string[] = [];
    const trackingRouter = {
      async dropTenantForUser(userId: string): Promise<boolean> {
        events.push(`erase:${userId}`);
        return tenantRouter.dropTenantForUser(userId);
      },
    };

    const summary = await runRetentionPurge(
      {
        controlDb,
        tenantRouter: trackingRouter,
        sendParentalConsentFollowUp: async (payload) => {
          events.push(`followup:${payload.userId}`);
          sentEmails.push(payload.email);
        },
      },
      runAt,
    );

    expect(summary.parentalConsentFollowUpsSent).toBe(1);
    expect(summary.abandonedUnverifiedPurged).toBe(1);
    expect(summary.dormantAccountsDeleted).toBe(1);
    expect(summary.erasureErrors).toBe(0);
    expect(events).toEqual([
      `followup:${followUpParentId}`,
      `erase:${abandonedId}`,
      `erase:${dormantVerifiedId}`,
    ]);
    expect(sentEmails).toEqual(['followup-order@studytree.example']);
    expect(sentEmails).not.toContain('abandoned@studytree.example');

    expect(await controlDb.select().from(user).where(eq(user.id, abandonedId))).toHaveLength(0);
    expect(
      await controlDb.select().from(userProfile).where(eq(userProfile.userId, abandonedId)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userRole).where(eq(userRole.userId, abandonedId)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(session).where(eq(session.userId, abandonedId)),
    ).toHaveLength(0);
  });

  it('individually protects accounts failing any of the six abandoned-unverified predicates', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    const runAt = new Date('2029-10-01T03:00:00.000Z');
    const runAtMs = runAt.getTime();
    const staleDate = new Date(runAtMs - 20 * DAY_MS);

    const eligibleId = createEntityId('user');
    const verifiedId = createEntityId('user');
    const hasTenantId = createEntityId('user');
    const hasFeedbackId = createEntityId('user');
    const hasConsentId = createEntityId('user');
    const adminId = createEntityId('user');
    const reviewerId = createEntityId('user');
    const moderatorId = createEntityId('user');
    const recentCreatedId = createEntityId('user');
    const exactBoundaryId = createEntityId('user');
    const recentSignInId = createEntityId('user');
    const activeSessionId = createEntityId('user');

    await controlDb.insert(user).values([
      {
        id: eligibleId,
        name: 'Eligible Abandoned',
        email: 'eligible@studytree.example',
        emailVerified: false,
        createdAt: staleDate,
      },
      {
        id: verifiedId,
        name: 'Verified User',
        email: 'verified@studytree.example',
        emailVerified: true,
        createdAt: staleDate,
      },
      {
        id: hasTenantId,
        name: 'Tenant User',
        email: 'tenant@studytree.example',
        emailVerified: false,
        createdAt: staleDate,
      },
      {
        id: hasFeedbackId,
        name: 'Feedback User',
        email: 'feedback@studytree.example',
        emailVerified: false,
        createdAt: staleDate,
      },
      {
        id: hasConsentId,
        name: 'Consent User',
        email: 'consent@studytree.example',
        emailVerified: false,
        createdAt: staleDate,
      },
      {
        id: adminId,
        name: 'Admin User',
        email: 'admin-unverified@studytree.example',
        emailVerified: false,
        createdAt: staleDate,
      },
      {
        id: reviewerId,
        name: 'Reviewer User',
        email: 'reviewer-unverified@studytree.example',
        emailVerified: false,
        createdAt: staleDate,
      },
      {
        id: moderatorId,
        name: 'Moderator User',
        email: 'moderator-unverified@studytree.example',
        emailVerified: false,
        createdAt: staleDate,
      },
      {
        id: recentCreatedId,
        name: 'Recent Created',
        email: 'recent-created@studytree.example',
        emailVerified: false,
        createdAt: new Date(runAtMs - (14 * DAY_MS - MINUTE_MS)),
      },
      {
        id: exactBoundaryId,
        name: 'Exact 14d Boundary',
        email: 'exact-boundary@studytree.example',
        emailVerified: false,
        createdAt: new Date(runAtMs - 14 * DAY_MS),
      },
      {
        id: recentSignInId,
        name: 'Recent Sign-In',
        email: 'recent-signin@studytree.example',
        emailVerified: false,
        createdAt: new Date(runAtMs - 30 * DAY_MS),
      },
      {
        id: activeSessionId,
        name: 'Active Session',
        email: 'active-session@studytree.example',
        emailVerified: false,
        createdAt: new Date(runAtMs - 30 * DAY_MS),
      },
    ]);

    const allIds = [
      eligibleId,
      verifiedId,
      hasTenantId,
      hasFeedbackId,
      hasConsentId,
      adminId,
      reviewerId,
      moderatorId,
      recentCreatedId,
      exactBoundaryId,
      recentSignInId,
      activeSessionId,
    ];
    for (const uid of allIds) {
      await upsertUserProfileOnSignup(controlDb, {
        userId: uid,
        ageBand: '18_plus',
        termsAcceptedAt: staleDate,
        termsVersion: CURRENT_TERMS_VERSION,
        now: staleDate,
      });
    }

    await tenantRouter.provisionTenantForUser(hasTenantId);
    const fbResult = await createFeedbackThread(controlDb, {
      userId: hasFeedbackId,
      topic: 'feedback',
      body: 'Adult feedback from unverified account',
      now: staleDate,
    });
    expect(fbResult.ok).toBe(true);

    await createOrRefreshPendingParentalConsent(
      controlDb,
      hasConsentId,
      new Date(runAtMs - HOUR_MS),
    );

    await controlDb.insert(userRole).values([
      { userId: adminId, role: 'admin' },
      { userId: reviewerId, role: 'reviewer' },
      { userId: moderatorId, role: 'moderator' },
    ]);

    await recordUserSignIn(controlDb, recentSignInId, new Date(runAtMs - 10 * DAY_MS));

    await controlDb.insert(session).values({
      id: createEntityId('session'),
      userId: activeSessionId,
      token: 'unexpired-session-protects-account',
      expiresAt: new Date(runAtMs + MINUTE_MS),
    });

    const summary = await runRetentionPurge({ controlDb, tenantRouter }, runAt);

    expect(summary.abandonedUnverifiedPurged).toBe(1);
    expect(summary.dormantAccountsDeleted).toBe(0);
    expect(summary.erasureErrors).toBe(0);

    const expectedProtectedIds = [
      verifiedId,
      hasTenantId,
      hasFeedbackId,
      hasConsentId,
      adminId,
      reviewerId,
      moderatorId,
      recentCreatedId,
      exactBoundaryId,
      recentSignInId,
      activeSessionId,
    ].sort();

    const remainingUsers = await controlDb.select({ id: user.id }).from(user);
    expect(remainingUsers.map((row) => row.id).sort()).toEqual(expectedProtectedIds);

    const remainingProfiles = await controlDb
      .select({ userId: userProfile.userId })
      .from(userProfile);
    expect(remainingProfiles.map((row) => row.userId).sort()).toEqual(expectedProtectedIds);
  });

  it('enforces ABANDONED_UNVERIFIED_BATCH_LIMIT = 25 and isolates per-account erasure errors', async () => {
    const { controlDb, tenantRouter } = await createRetentionHarness();
    const runAt = new Date('2029-11-01T03:00:00.000Z');
    const runAtMs = runAt.getTime();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const abandonedIds: string[] = [];
    for (let i = 0; i < 30; i += 1) {
      const uid = createEntityId('user');
      abandonedIds.push(uid);
      await controlDb.insert(user).values({
        id: uid,
        name: `Abandoned ${i}`,
        email: `abandoned-${i}@studytree.example`,
        emailVerified: false,
        createdAt: new Date(runAtMs - (20 + (30 - i)) * DAY_MS),
      });
    }

    const failingUserId = abandonedIds[0]!;
    let shouldFailFirst = true;
    const flakyRouter = {
      async dropTenantForUser(userId: string): Promise<boolean> {
        if (userId === failingUserId && shouldFailFirst) {
          shouldFailFirst = false;
          throw new Error('Transient DB error for abandoned-0@studytree.example');
        }
        return tenantRouter.dropTenantForUser(userId);
      },
    };

    const firstRun = await runRetentionPurge({ controlDb, tenantRouter: flakyRouter }, runAt);
    expect(firstRun.erasureErrors).toBe(1);
    expect(firstRun.abandonedUnverifiedPurged).toBe(ABANDONED_UNVERIFIED_BATCH_LIMIT - 1);
    expect(firstRun.dormantAccountsDeleted).toBe(0);
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('abandoned-0@studytree.example');

    const secondRun = await runRetentionPurge({ controlDb, tenantRouter: flakyRouter }, runAt);
    expect(secondRun.erasureErrors).toBe(0);
    expect(secondRun.abandonedUnverifiedPurged).toBe(6);
    expect(await controlDb.select({ id: user.id }).from(user)).toHaveLength(0);
  });
});
