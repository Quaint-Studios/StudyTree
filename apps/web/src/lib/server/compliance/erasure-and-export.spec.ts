import { createClient, type Client } from '@libsql/client/node';
import type { Session, User } from 'better-auth';
import { and, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { recordUserSignIn } from '#lib/server/auth/activity.ts';
import {
  ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE,
  AccountExportUnavailableError,
  buildUserDataExport,
} from '#lib/server/auth/export.ts';
import {
  CURRENT_TERMS_VERSION,
  getLearnerProfile,
  getUserProfile,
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
  account,
  controlSetting,
  feedbackMessage,
  feedbackThread,
  parentalConsent,
  roleAuditLog,
  session,
  user,
  userActivity,
  userProfile,
  userRole,
  userTenant,
  verification,
} from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDriver,
  createTenantDbRouter,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import {
  confirmParentalConsentByToken,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
  getFamilySettings,
  listChildProfiles,
  upsertFamilySettings,
} from '#lib/server/family/store.ts';
import {
  addAdminReply,
  createFeedbackThread,
  setFeedbackAutoPurgeEnabled,
  setThreadPreserved,
} from '#lib/server/feedback/store.ts';
import { listAllLessonProgress, recordLessonCompletion } from '#lib/server/progress/store.ts';
import {
  cleanupOrphanedControlRows,
  parseCleanupOrphansArgs,
  planOrphanedControlRowCleanup,
  runCleanupOrphanedControlRows,
} from '../../../../scripts/cleanup-orphaned-control-rows.ts';
import { _createAccountExportHandler } from '../../../routes/account/export/+server.ts';

interface ComplianceHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: ComplianceHarness[] = [];

async function createNoForeignKeysHarness(): Promise<ComplianceHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  await client.execute('PRAGMA foreign_keys = OFF');
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: ComplianceHarness = {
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

async function readForeignKeysPragma(client: Client): Promise<number> {
  const result = await client.execute('PRAGMA foreign_keys');
  const first = result.rows[0] as Record<string, unknown> | undefined;
  return Number(first?.foreign_keys ?? -1);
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
    image: null,
    createdAt: now,
    updatedAt: now,
  };
  const s: Session = {
    id: createEntityId('session'),
    userId: id,
    token: 'csprng-secret-session-token',
    expiresAt: new Date(now.getTime() + 3_600_000),
    createdAt: now,
    updatedAt: now,
    ipAddress: null,
    userAgent: null,
  };
  return { user: u, session: s, roles };
}

afterEach(() => {
  vi.restoreAllMocks();
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('Control DB right-to-erasure under PRAGMA foreign_keys = OFF', () => {
  it('explicitly deletes all user-scoped rows, clears granted_by, and preserves another user without FK cascades', async () => {
    const { client, controlDb, tenantRouter } = await createNoForeignKeysHarness();
    expect(await readForeignKeysPragma(client)).toBe(0);

    const userA = {
      id: createEntityId('user'),
      name: 'Alice Erased',
      email: 'alice.erased@studytree.example',
    };
    const userB = {
      id: createEntityId('user'),
      name: 'Bob Preserved',
      email: 'bob.preserved@studytree.example',
    };

    await controlDb.insert(user).values([
      { id: userA.id, name: userA.name, email: userA.email, emailVerified: true },
      { id: userB.id, name: userB.name, email: userB.email, emailVerified: true },
    ]);

    await controlDb.insert(account).values([
      {
        id: createEntityId('account'),
        userId: userA.id,
        accountId: userA.id,
        providerId: 'credential',
        password: 'scrypt$alice-salt$alice-hash',
      },
      {
        id: createEntityId('account'),
        userId: userB.id,
        accountId: userB.id,
        providerId: 'credential',
        password: 'scrypt$bob-salt$bob-hash',
      },
    ]);

    await controlDb.insert(session).values([
      {
        id: createEntityId('session'),
        userId: userA.id,
        token: 'tok-session-alice',
        expiresAt: new Date(Date.now() + 3_600_000),
      },
      {
        id: createEntityId('session'),
        userId: userB.id,
        token: 'tok-session-bob',
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    ]);

    await promoteUserToAdminByEmail(controlDb, userA.email, { reason: 'Bootstrap Alice' });
    await promoteUserToAdminByEmail(controlDb, userB.email, { reason: 'Bootstrap Bob' });

    const selfGrant = await grantRole(controlDb, {
      targetUserId: userA.id,
      role: 'parent',
      actorUserId: userA.id,
      actorLabel: userA.email,
      reason: 'Alice enabled family mode',
    });
    expect(selfGrant.ok).toBe(true);

    const crossGrant = await grantRole(controlDb, {
      targetUserId: userB.id,
      role: 'reviewer',
      actorUserId: userA.id,
      actorLabel: userA.email,
      reason: 'Bob reviews curriculum',
    });
    expect(crossGrant.ok).toBe(true);

    const [bobReviewerBefore] = await controlDb
      .select()
      .from(userRole)
      .where(and(eq(userRole.userId, userB.id), eq(userRole.role, 'reviewer')));
    expect(bobReviewerBefore?.grantedBy).toBe(userA.id);

    await recordUserSignIn(controlDb, userA.id, new Date('2026-12-10T10:00:00.000Z'));
    await recordUserSignIn(controlDb, userB.id, new Date('2026-12-11T10:00:00.000Z'));

    await upsertUserProfileOnSignup(controlDb, {
      userId: userA.id,
      ageBand: '18_plus',
      learnLayout: 'compact',
      termsAcceptedAt: new Date('2026-12-10T09:55:00.000Z'),
      termsVersion: CURRENT_TERMS_VERSION,
    });
    await upsertUserProfileOnSignup(controlDb, {
      userId: userB.id,
      ageBand: '18_plus',
      learnLayout: 'browse',
      termsAcceptedAt: new Date('2026-12-11T09:55:00.000Z'),
      termsVersion: CURRENT_TERMS_VERSION,
    });

    const consentA = await createOrRefreshPendingParentalConsent(
      controlDb,
      userA.id,
      new Date('2026-12-10T10:05:00.000Z'),
    );
    expect(consentA.ok).toBe(true);
    if (consentA.ok) {
      await confirmParentalConsentByToken(
        controlDb,
        userA.id,
        consentA.rawToken,
        new Date('2026-12-10T10:10:00.000Z'),
      );
    }
    const consentB = await createOrRefreshPendingParentalConsent(
      controlDb,
      userB.id,
      new Date('2026-12-11T10:05:00.000Z'),
    );
    expect(consentB.ok).toBe(true);

    const expiresAt = new Date(Date.now() + 3_600_000);
    await controlDb.insert(verification).values([
      {
        id: createEntityId('verification'),
        identifier: `  ${userA.email.toUpperCase()}  `,
        value: 'email-token-alice',
        expiresAt,
      },
      {
        id: createEntityId('verification'),
        identifier: 'reset-password:tok_alice_reset',
        value: userA.id,
        expiresAt,
      },
      {
        id: createEntityId('verification'),
        identifier: 'oauth-state:alice-by-id',
        value: JSON.stringify({ userId: userA.id, oauthState: 'alice-by-id' }),
        expiresAt,
      },
      {
        id: createEntityId('verification'),
        identifier: 'oauth-state:alice-by-email',
        value: JSON.stringify({ email: `  ${userA.email.toUpperCase()}  ` }),
        expiresAt,
      },
      {
        id: createEntityId('verification'),
        identifier: userB.email,
        value: 'email-token-bob',
        expiresAt,
      },
      {
        id: createEntityId('verification'),
        identifier: 'reset-password:tok_bob_reset',
        value: userB.id,
        expiresAt,
      },
      {
        id: createEntityId('verification'),
        identifier: 'oauth-state:bob-by-id',
        value: JSON.stringify({ userId: userB.id, email: userB.email }),
        expiresAt,
      },
      {
        id: createEntityId('verification'),
        identifier: 'custom-non-json:bob',
        value: '{not-valid-json-token',
        expiresAt,
      },
    ]);

    const { db: tenantDbA } = await tenantRouter.provisionTenantForUser(userA.id);
    await upsertLearnerProfile(tenantDbA, {
      userId: userA.id,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'compact',
    });
    await upsertFamilySettings(
      tenantDbA,
      userA.id,
      { childExitLock: 'math_check', allowSiblingSwitch: true },
      new Date('2026-12-10T10:15:00.000Z'),
    );
    const childA = await createChildProfile(
      tenantDbA,
      { nickname: 'Sprout', avatarIcon: 'sprout', avatarColor: 'sage' },
      new Date('2026-12-10T10:16:00.000Z'),
    );
    expect(childA.ok).toBe(true);
    await recordLessonCompletion(tenantDbA, {
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
    });

    const { db: tenantDbB } = await tenantRouter.provisionTenantForUser(userB.id);
    await upsertLearnerProfile(tenantDbB, {
      userId: userB.id,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'browse',
    });
    await upsertFamilySettings(
      tenantDbB,
      userB.id,
      { childExitLock: 'password', allowSiblingSwitch: false },
      new Date('2026-12-11T10:15:00.000Z'),
    );
    const childB = await createChildProfile(
      tenantDbB,
      { nickname: 'Leaf', avatarIcon: 'leaf', avatarColor: 'amber' },
      new Date('2026-12-11T10:16:00.000Z'),
    );
    expect(childB.ok).toBe(true);
    await recordLessonCompletion(tenantDbB, {
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'growing',
      practiceMode: 'steady',
    });

    await setFeedbackAutoPurgeEnabled(
      controlDb,
      false,
      userA.id,
      new Date('2026-12-10T10:20:00.000Z'),
    );

    const threadAUnpreserved = await createFeedbackThread(controlDb, {
      userId: userA.id,
      topic: 'feedback',
      body: 'Alice unpreserved thread',
      now: new Date('2026-12-10T10:25:00.000Z'),
    });
    expect(threadAUnpreserved.ok).toBe(true);
    const threadAPreserved = await createFeedbackThread(controlDb, {
      userId: userA.id,
      topic: 'bug',
      body: 'Alice preserved thread must still be erased on account deletion',
      now: new Date('2026-12-10T10:26:00.000Z'),
    });
    expect(threadAPreserved.ok).toBe(true);
    if (threadAPreserved.ok) {
      await setThreadPreserved(controlDb, threadAPreserved.thread.id, true);
      await addAdminReply(controlDb, {
        threadId: threadAPreserved.thread.id,
        adminUserId: userB.id,
        body: 'Bob admin reply inside Alice preserved thread',
        now: new Date('2026-12-10T10:27:00.000Z'),
      });
    }

    const threadB = await createFeedbackThread(controlDb, {
      userId: userB.id,
      topic: 'curriculum',
      body: 'Bob surviving feedback thread',
      now: new Date('2026-12-11T10:25:00.000Z'),
    });
    expect(threadB.ok).toBe(true);
    const threadBId = threadB.ok ? threadB.thread.id : 'fbt_fallback';
    await addAdminReply(controlDb, {
      threadId: threadBId,
      adminUserId: userA.id,
      body: 'Alice admin reply inside Bob surviving thread',
      now: new Date('2026-12-11T10:26:00.000Z'),
    });

    expect(await readForeignKeysPragma(client)).toBe(0);

    const erased = await eraseUserAccount(controlDb, tenantRouter, userA.id);
    expect(erased).toEqual({ ok: true, userId: userA.id, tenantDropped: true });
    expect(await readForeignKeysPragma(client)).toBe(0);

    expect(await controlDb.select().from(user).where(eq(user.id, userA.id))).toHaveLength(0);
    expect(await controlDb.select().from(session).where(eq(session.userId, userA.id))).toHaveLength(
      0,
    );
    expect(await controlDb.select().from(account).where(eq(account.userId, userA.id))).toHaveLength(
      0,
    );
    expect(
      await controlDb.select().from(userRole).where(eq(userRole.userId, userA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userRole).where(eq(userRole.grantedBy, userA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userTenant).where(eq(userTenant.userId, userA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userProfile).where(eq(userProfile.userId, userA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userActivity).where(eq(userActivity.userId, userA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(parentalConsent).where(eq(parentalConsent.userId, userA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(feedbackThread).where(eq(feedbackThread.userId, userA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb
        .select()
        .from(feedbackMessage)
        .where(eq(feedbackMessage.senderUserId, userA.id)),
    ).toHaveLength(0);
    if (threadAUnpreserved.ok) {
      expect(
        await controlDb
          .select()
          .from(feedbackMessage)
          .where(eq(feedbackMessage.threadId, threadAUnpreserved.thread.id)),
      ).toHaveLength(0);
    }
    if (threadAPreserved.ok) {
      expect(
        await controlDb
          .select()
          .from(feedbackMessage)
          .where(eq(feedbackMessage.threadId, threadAPreserved.thread.id)),
      ).toHaveLength(0);
    }

    const bobFeedbackThreads = await controlDb
      .select()
      .from(feedbackThread)
      .where(eq(feedbackThread.userId, userB.id));
    expect(bobFeedbackThreads).toHaveLength(1);
    const bobFeedbackMessages = await controlDb
      .select()
      .from(feedbackMessage)
      .where(eq(feedbackMessage.threadId, threadBId));
    expect(bobFeedbackMessages).toHaveLength(2);
    const bobUserMsg = bobFeedbackMessages.find((m) => m.senderRole === 'user');
    const aliceAdminReplyOnBob = bobFeedbackMessages.find((m) => m.senderRole === 'admin');
    expect(bobUserMsg?.senderUserId).toBe(userB.id);
    expect(aliceAdminReplyOnBob?.senderUserId).toBeNull();

    const settingRows = await controlDb.select().from(controlSetting);
    expect(settingRows).toHaveLength(1);
    expect(settingRows[0]?.updatedBy).toBeNull();

    const remainingVerifications = await controlDb.select().from(verification);
    expect(remainingVerifications).toHaveLength(4);
    for (const row of remainingVerifications) {
      expect(row.identifier.toLowerCase()).not.toContain('alice');
      expect(row.value).not.toContain(userA.id);
      expect(row.value.toLowerCase()).not.toContain(userA.email);
    }

    const [bobReviewerAfter] = await controlDb
      .select()
      .from(userRole)
      .where(and(eq(userRole.userId, userB.id), eq(userRole.role, 'reviewer')));
    expect(bobReviewerAfter).toBeDefined();
    expect(bobReviewerAfter?.grantedBy).toBeNull();

    expect(await controlDb.select().from(user).where(eq(user.id, userB.id))).toHaveLength(1);
    expect(await controlDb.select().from(account).where(eq(account.userId, userB.id))).toHaveLength(
      1,
    );
    expect(await controlDb.select().from(session).where(eq(session.userId, userB.id))).toHaveLength(
      1,
    );
    expect(
      await controlDb.select().from(userRole).where(eq(userRole.userId, userB.id)),
    ).toHaveLength(3);
    expect(
      await controlDb.select().from(userTenant).where(eq(userTenant.userId, userB.id)),
    ).toHaveLength(1);
    expect(
      await controlDb.select().from(userProfile).where(eq(userProfile.userId, userB.id)),
    ).toHaveLength(1);
    expect(
      await controlDb.select().from(userActivity).where(eq(userActivity.userId, userB.id)),
    ).toHaveLength(1);
    expect(
      await controlDb.select().from(parentalConsent).where(eq(parentalConsent.userId, userB.id)),
    ).toHaveLength(1);

    const bobTenantAfter = await tenantRouter.getTenantDb(userB.id);
    expect((await getLearnerProfile(bobTenantAfter, userB.id))?.learnLayout).toBe('browse');
    expect(await getFamilySettings(bobTenantAfter, userB.id)).toEqual({
      childExitLock: 'password',
      allowSiblingSwitch: false,
    });
    expect(await listChildProfiles(bobTenantAfter)).toHaveLength(1);
    expect(await listAllLessonProgress(bobTenantAfter)).toHaveLength(1);

    const allAudits = await controlDb.select().from(roleAuditLog);
    const aliceTargetRows = allAudits.filter((row) => row.piiScrubbed);
    expect(aliceTargetRows).toHaveLength(3);
    for (const row of aliceTargetRows) {
      expect(row.targetUserId).toBeNull();
      expect(row.targetEmail).toBe(GDPR_REDACTED_EMAIL);
      expect(row.targetName).toBe(GDPR_REDACTED_NAME);
      expect(row.reason).toBe(GDPR_REDACTED_REASON);
    }

    const aliceSelfRow = aliceTargetRows.find((row) => row.role === 'parent');
    expect(aliceSelfRow?.actorPiiScrubbed).toBe(true);
    expect(aliceSelfRow?.actorUserId).toBeNull();
    expect(aliceSelfRow?.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);

    const bobReviewerAudit = allAudits.find(
      (row) => row.targetUserId === userB.id && row.role === 'reviewer',
    );
    expect(bobReviewerAudit).toBeDefined();
    expect(bobReviewerAudit?.actorPiiScrubbed).toBe(true);
    expect(bobReviewerAudit?.actorUserId).toBeNull();
    expect(bobReviewerAudit?.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);
    expect(bobReviewerAudit?.piiScrubbed).toBe(false);
    expect(bobReviewerAudit?.targetEmail).toBe(userB.email);
    expect(bobReviewerAudit?.targetName).toBe(userB.name);
    expect(bobReviewerAudit?.reason).toBe('Bob reviews curriculum');

    for (const row of allAudits) {
      expect(row.targetEmail).not.toContain(userA.email);
      expect(row.targetName).not.toContain(userA.name);
      expect(row.actorLabel).not.toContain(userA.email);
    }
  });

  it('classifies every Control DB table in sqlite_master so future untracked tables fail loudly', async () => {
    const { client } = await createNoForeignKeysHarness();

    const ERASED_USER_TABLES = [
      'account',
      'feedback_message',
      'feedback_thread',
      'parental_consent',
      'session',
      'user',
      'user_activity',
      'user_profile',
      'user_role',
      'user_tenant',
      'verification',
    ] as const;
    const SCRUBBED_AUDIT_TABLES = ['role_audit_log'] as const;
    const NON_USER_TABLES = ['control_setting', 'rate_limit_bucket'] as const;

    const classified = [...ERASED_USER_TABLES, ...SCRUBBED_AUDIT_TABLES, ...NON_USER_TABLES];
    expect(new Set(classified).size).toBe(classified.length);

    const masterResult = await client.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    );
    const actualTables = masterResult.rows
      .map((row) => String((row as Record<string, unknown>).name ?? ''))
      .sort();

    expect(actualTables).toEqual([...classified].sort());
  });
});

describe('/account/export zero-tenant parity, legacy read-repair, and truthful 503 failure', () => {
  it('returns HTTP 200 with Control DB profile and empty tenant data without provisioning a tenant DB', async () => {
    const { controlDb, tenantRouter } = await createNoForeignKeysHarness();
    const userId = createEntityId('user');
    const acceptedAt = new Date('2026-12-20T14:30:00.000Z');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Zero Tenant User',
      email: 'zero-tenant@studytree.example',
      emailVerified: true,
    });
    await upsertUserProfileOnSignup(controlDb, {
      userId,
      ageBand: '18_plus',
      learnLayout: 'compact',
      termsAcceptedAt: acceptedAt,
      termsVersion: CURRENT_TERMS_VERSION,
      now: acceptedAt,
    });

    const provisionSpy = vi.spyOn(tenantRouter, 'provisionTenantForUser');
    const handler = _createAccountExportHandler({ controlDb, tenantRouter });
    const response = await handler({
      locals: makeAuthLocals(userId, 'Zero Tenant User', 'zero-tenant@studytree.example', [
        'learner',
      ]),
      url: new URL('https://studytree.example/account/export'),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(provisionSpy).not.toHaveBeenCalled();

    const tenantRows = await controlDb
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, userId));
    expect(tenantRows).toHaveLength(0);

    const parsed = JSON.parse(await response.text()) as {
      learnerProfile: {
        ageBand: string | null;
        learnLayout: string;
        termsAcceptedAt: string | null;
        termsVersion: string | null;
      } | null;
      lessonProgress: unknown[];
      childProfiles: unknown[];
      familySettings: { childExitLock: string; allowSiblingSwitch: boolean };
    };
    expect(parsed.learnerProfile).toMatchObject({
      ageBand: '18_plus',
      learnLayout: 'compact',
      termsAcceptedAt: acceptedAt.toISOString(),
      termsVersion: CURRENT_TERMS_VERSION,
    });
    expect(parsed.lessonProgress).toEqual([]);
    expect(parsed.childProfiles).toEqual([]);
    expect(parsed.familySettings).toEqual({
      childExitLock: 'password',
      allowSiblingSwitch: false,
    });
  });

  it('repairs Control DB user_profile from legacy tenant learner_profile during export', async () => {
    const { controlDb, tenantRouter } = await createNoForeignKeysHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Legacy Repair User',
      email: 'legacy-repair@studytree.example',
      emailVerified: true,
    });

    const { db: tenantDb } = await tenantRouter.provisionTenantForUser(userId);
    await upsertLearnerProfile(tenantDb, {
      userId,
      ageBand: '13_to_17',
      guardianConfirmed: false,
      learnLayout: 'browse',
    });
    expect(await getUserProfile(controlDb, userId)).toBeNull();

    const exported = await buildUserDataExport({ controlDb, tenantRouter }, userId);
    expect(exported).not.toBeNull();
    expect(exported?.learnerProfile).toMatchObject({
      ageBand: '13_to_17',
      learnLayout: 'browse',
      termsAcceptedAt: null,
      termsVersion: null,
    });

    const repaired = await getUserProfile(controlDb, userId);
    expect(repaired?.ageBand).toBe('13_to_17');
    expect(repaired?.learnLayout).toBe('browse');
    expect(repaired?.termsAcceptedAt).toBeNull();
    expect(repaired?.termsVersion).toBeNull();
  });

  it('returns HTTP 503 with no-store headers and zero leaked details when getExistingTenantDb fails', async () => {
    const { controlDb } = await createNoForeignKeysHarness();
    const userId = createEntityId('user');
    await controlDb.insert(user).values({
      id: userId,
      name: 'Outage User',
      email: 'outage@studytree.example',
    });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failingRouter = {
      async getExistingTenantDb(): Promise<never> {
        const err = new Error('libsql://secret-token-999@tenant-host.turso.io connection refused');
        err.name = 'LibsqlError';
        throw err;
      },
      async getTenantDb(): Promise<never> {
        const err = new Error('libsql://secret-token-999@tenant-host.turso.io connection refused');
        err.name = 'LibsqlError';
        throw err;
      },
    };

    await expect(
      buildUserDataExport({ controlDb, tenantRouter: failingRouter }, userId),
    ).rejects.toBeInstanceOf(AccountExportUnavailableError);

    const handler = _createAccountExportHandler({ controlDb, tenantRouter: failingRouter });
    const response = await handler({
      locals: makeAuthLocals(userId, 'Outage User', 'outage@studytree.example', ['learner']),
      url: new URL('https://studytree.example/account/export'),
    });

    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Pragma')).toBe('no-cache');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const bodyText = await response.text();
    expect(JSON.parse(bodyText)).toEqual({
      error: ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE,
    });
    expect(bodyText).not.toContain('secret-token-999');
    expect(bodyText).not.toContain('turso.io');
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('secret-token-999');
  });

  it.each(['learner_profile', 'lesson_progress', 'family_settings', 'child_profile'] as const)(
    'returns HTTP 503 with no-store headers when reading tenant table %s fails',
    async (brokenTable) => {
      const { controlDb, driver, tenantRouter } = await createNoForeignKeysHarness();
      const userId = createEntityId('user');
      await controlDb.insert(user).values({
        id: userId,
        name: 'Table Outage',
        email: `table-${brokenTable}@studytree.example`,
      });

      const provisioned = await tenantRouter.provisionTenantForUser(userId);
      const tenantClient = await driver.connect(provisioned.dbName, provisioned.dbUrl);
      await tenantClient.execute(`DROP TABLE ${brokenTable}`);

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      await expect(buildUserDataExport({ controlDb, tenantRouter }, userId)).rejects.toBeInstanceOf(
        AccountExportUnavailableError,
      );

      const handler = _createAccountExportHandler({ controlDb, tenantRouter });
      const response = await handler({
        locals: makeAuthLocals(userId, 'Table Outage', `table-${brokenTable}@studytree.example`, [
          'learner',
        ]),
        url: new URL('https://studytree.example/account/export'),
      });

      expect(response.status).toBe(503);
      expect(response.headers.get('Cache-Control')).toBe('no-store');
      expect(response.headers.get('Pragma')).toBe('no-cache');
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');

      const bodyText = await response.text();
      expect(JSON.parse(bodyText)).toEqual({
        error: ACCOUNT_EXPORT_UNAVAILABLE_MESSAGE,
      });
      expect(bodyText).not.toContain(brokenTable);
      expect(bodyText).not.toContain('no such table');
      expect(warnSpy).toHaveBeenCalled();
    },
  );
});

describe('manual orphaned Control DB row cleanup CLI helpers', () => {
  it('parses CLI arguments safely, defaults to dry-run, and rejects invalid flag combinations without echoing raw values', () => {
    expect(parseCleanupOrphansArgs([])).toEqual({ ok: true, apply: false });
    expect(parseCleanupOrphansArgs(['--dry-run'])).toEqual({ ok: true, apply: false });
    expect(parseCleanupOrphansArgs(['--', '--dry-run'])).toEqual({ ok: true, apply: false });
    expect(parseCleanupOrphansArgs(['--apply'])).toEqual({ ok: true, apply: true });
    expect(parseCleanupOrphansArgs(['--', '--apply'])).toEqual({ ok: true, apply: true });

    const conflicting = parseCleanupOrphansArgs(['--dry-run', '--apply']);
    expect(conflicting.ok).toBe(false);

    const unknown = parseCleanupOrphansArgs(['--token=super-secret-value-123']);
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) {
      expect(unknown.error).not.toContain('super-secret-value-123');
      expect(unknown.error).not.toContain('--token');
    }
  });

  it('detects orphans in dry-run without writes, cleans only orphans on apply, and preserves live users and role_audit_log', async () => {
    const { client, controlDb, tenantRouter } = await createNoForeignKeysHarness();
    expect(await readForeignKeysPragma(client)).toBe(0);

    const ghostUser = {
      id: createEntityId('user'),
      name: 'Ghost Legacy',
      email: 'ghost.legacy@studytree.example',
    };
    const liveUser = {
      id: createEntityId('user'),
      name: 'Live Learner',
      email: 'live.learner@studytree.example',
    };

    await controlDb.insert(user).values([
      { id: ghostUser.id, name: ghostUser.name, email: ghostUser.email },
      { id: liveUser.id, name: liveUser.name, email: liveUser.email },
    ]);

    await controlDb.insert(session).values([
      {
        id: createEntityId('session'),
        userId: ghostUser.id,
        token: 'ghost-session-1',
        expiresAt: new Date(Date.now() + 3_600_000),
      },
      {
        id: createEntityId('session'),
        userId: ghostUser.id,
        token: 'ghost-session-2',
        expiresAt: new Date(Date.now() + 3_600_000),
      },
      {
        id: createEntityId('session'),
        userId: liveUser.id,
        token: 'live-session-1',
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    ]);

    await controlDb.insert(account).values([
      {
        id: createEntityId('account'),
        userId: ghostUser.id,
        accountId: ghostUser.id,
        providerId: 'credential',
        password: 'scrypt$ghost$hash',
      },
      {
        id: createEntityId('account'),
        userId: liveUser.id,
        accountId: liveUser.id,
        providerId: 'credential',
        password: 'scrypt$live$hash',
      },
    ]);

    await promoteUserToAdminByEmail(controlDb, ghostUser.email);
    await grantRole(controlDb, {
      targetUserId: liveUser.id,
      role: 'reviewer',
      actorUserId: ghostUser.id,
      actorLabel: ghostUser.email,
      reason: 'Granted before legacy delete',
    });

    await tenantRouter.provisionTenantForUser(ghostUser.id);
    await tenantRouter.provisionTenantForUser(liveUser.id);
    await upsertUserProfileOnSignup(controlDb, {
      userId: ghostUser.id,
      ageBand: '18_plus',
      learnLayout: 'default',
      termsAcceptedAt: new Date('2026-12-01T00:00:00.000Z'),
      termsVersion: CURRENT_TERMS_VERSION,
    });
    await upsertUserProfileOnSignup(controlDb, {
      userId: liveUser.id,
      ageBand: '18_plus',
      learnLayout: 'compact',
      termsAcceptedAt: new Date('2026-12-02T00:00:00.000Z'),
      termsVersion: CURRENT_TERMS_VERSION,
    });
    await recordUserSignIn(controlDb, ghostUser.id, new Date('2026-12-01T00:00:00.000Z'));
    await recordUserSignIn(controlDb, liveUser.id, new Date('2026-12-02T00:00:00.000Z'));
    await createOrRefreshPendingParentalConsent(
      controlDb,
      ghostUser.id,
      new Date('2026-12-01T00:05:00.000Z'),
    );
    await createOrRefreshPendingParentalConsent(
      controlDb,
      liveUser.id,
      new Date('2026-12-02T00:05:00.000Z'),
    );

    const ghostThread = await createFeedbackThread(controlDb, {
      userId: ghostUser.id,
      topic: 'feedback',
      body: 'Orphaned ghost feedback thread',
      now: new Date('2026-12-01T00:10:00.000Z'),
    });
    expect(ghostThread.ok).toBe(true);
    const liveThread = await createFeedbackThread(controlDb, {
      userId: liveUser.id,
      topic: 'hello',
      body: 'Live user feedback thread',
      now: new Date('2026-12-02T00:10:00.000Z'),
    });
    expect(liveThread.ok).toBe(true);
    if (liveThread.ok) {
      await addAdminReply(controlDb, {
        threadId: liveThread.thread.id,
        adminUserId: ghostUser.id,
        body: 'Ghost admin reply on live user thread',
        now: new Date('2026-12-02T00:15:00.000Z'),
      });
    }
    await setFeedbackAutoPurgeEnabled(
      controlDb,
      true,
      ghostUser.id,
      new Date('2026-12-01T00:20:00.000Z'),
    );

    const auditCountBefore = (await controlDb.select().from(roleAuditLog)).length;
    expect(auditCountBefore).toBeGreaterThanOrEqual(3);

    await client.execute({
      sql: 'DELETE FROM user WHERE id = ?',
      args: [ghostUser.id],
    });

    const initialPlan = await planOrphanedControlRowCleanup(client);
    expect(initialPlan).toEqual({
      counts: {
        session: 2,
        account: 1,
        userRole: 2,
        userTenant: 1,
        userProfile: 1,
        userActivity: 1,
        parentalConsent: 1,
        userRoleGrantedBy: 1,
        feedbackMessage: 1,
        feedbackThread: 1,
        feedbackMessageSenderUserId: 1,
        controlSettingUpdatedBy: 1,
      },
      totalOrphanedRows: 14,
    });

    const dryRunResult = await runCleanupOrphanedControlRows({ client });
    expect(dryRunResult.ok).toBe(true);
    expect(dryRunResult.exitCode).toBe(0);
    expect(dryRunResult.dryRun).toBe(true);
    expect(dryRunResult.applied).toBe(false);
    expect(dryRunResult.plan).toEqual(initialPlan);
    expect(dryRunResult.remaining).toEqual(initialPlan);
    for (const sensitive of [
      ghostUser.id,
      ghostUser.email,
      ghostUser.name,
      liveUser.id,
      liveUser.email,
      liveUser.name,
    ]) {
      expect(dryRunResult.message).not.toContain(sensitive);
    }

    expect(await planOrphanedControlRowCleanup(client)).toEqual(initialPlan);

    const applyResult = await runCleanupOrphanedControlRows({ client, apply: true });
    expect(applyResult.ok).toBe(true);
    expect(applyResult.exitCode).toBe(0);
    expect(applyResult.dryRun).toBe(false);
    expect(applyResult.applied).toBe(true);
    expect(applyResult.plan).toEqual(initialPlan);
    expect(applyResult.remaining.totalOrphanedRows).toBe(0);
    for (const sensitive of [
      ghostUser.id,
      ghostUser.email,
      ghostUser.name,
      liveUser.id,
      liveUser.email,
      liveUser.name,
    ]) {
      expect(applyResult.message).not.toContain(sensitive);
    }

    expect(await controlDb.select().from(session)).toHaveLength(1);
    expect(await controlDb.select().from(account)).toHaveLength(1);
    expect(await controlDb.select().from(userTenant)).toHaveLength(1);
    expect(await controlDb.select().from(userProfile)).toHaveLength(1);
    expect(await controlDb.select().from(userActivity)).toHaveLength(1);
    expect(await controlDb.select().from(parentalConsent)).toHaveLength(1);
    expect(await controlDb.select().from(feedbackThread)).toHaveLength(1);

    const survivingFeedbackMessages = await controlDb.select().from(feedbackMessage);
    expect(survivingFeedbackMessages).toHaveLength(2);
    expect(
      survivingFeedbackMessages.find((row) => row.senderRole === 'admin')?.senderUserId,
    ).toBeNull();
    expect(survivingFeedbackMessages.find((row) => row.senderRole === 'user')?.senderUserId).toBe(
      liveUser.id,
    );
    const survivingSettings = await controlDb.select().from(controlSetting);
    expect(survivingSettings).toHaveLength(1);
    expect(survivingSettings[0]?.updatedBy).toBeNull();

    const survivingRoles = await controlDb.select().from(userRole);
    expect(survivingRoles).toHaveLength(1);
    expect(survivingRoles[0]?.userId).toBe(liveUser.id);
    expect(survivingRoles[0]?.role).toBe('reviewer');
    expect(survivingRoles[0]?.grantedBy).toBeNull();

    const auditRowsAfter = await controlDb.select().from(roleAuditLog);
    expect(auditRowsAfter).toHaveLength(auditCountBefore);

    const directNoop = await cleanupOrphanedControlRows(client);
    expect(directNoop.totalOrphanedRows).toBe(0);

    const secondApply = await runCleanupOrphanedControlRows({ client, apply: true });
    expect(secondApply.ok).toBe(true);
    expect(secondApply.applied).toBe(false);
    expect(secondApply.plan.totalOrphanedRows).toBe(0);
  });
});
