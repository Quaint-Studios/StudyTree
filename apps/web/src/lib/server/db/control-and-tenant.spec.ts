import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient, type Client } from '@libsql/client/node';
import { desc, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEntityId, isEntityId, toTenantDbName } from '#lib/domain/ids/index.ts';
import { generateBetterAuthId } from '#lib/server/auth/index.ts';
import {
  CURRENT_TERMS_VERSION,
  getLearnerProfile,
  getOrRepairUserProfile,
  getUserProfile,
  updateUserLearnLayout,
  upsertLearnerProfile,
  upsertUserProfileOnSignup,
} from '#lib/server/auth/profile.ts';
import {
  GDPR_REDACTED_ACTOR_LABEL,
  GDPR_REDACTED_EMAIL,
  GDPR_REDACTED_NAME,
  GDPR_REDACTED_REASON,
  countActiveAdmins,
  eraseUserAccount,
  getUserRoles,
  grantRole,
  promoteUserToAdminByEmail,
  revokeRole,
} from '#lib/server/auth/roles.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  CONTROL_COLUMN_MIGRATIONS,
  CONTROL_DDL_STATEMENTS,
  ensureControlSchema,
  planControlSchemaSync,
} from '#lib/server/db/control/ddl.ts';
import {
  normalizeDatabaseUrl,
  parseSyncControlSchemaArgs,
  runSyncControlSchema,
} from '../../../../scripts/sync-control-schema.ts';
import { runSmokeTursoDdl, validateStagingTarget } from '../../../../scripts/smoke-turso-ddl.ts';
import {
  account,
  roleAuditLog,
  session,
  user,
  userRole,
  userTenant,
  verification,
} from '#lib/server/db/control/schema.ts';
import {
  createLocalTenantDriver,
  createRequestTenantDbCache,
  createTenantDb,
  createTenantDbRouter,
  createTursoTenantDriver,
  type TenantDb,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import {
  ensureTenantSchema,
  EXPECTED_TENANT_INDEXES,
  EXPECTED_TENANT_TABLES,
  TENANT_DDL_STATEMENTS,
  TENANT_SCHEMA_BOOTSTRAP_SQL,
  TENANT_SCHEMA_CHECK_SQL,
} from '#lib/server/db/tenant/ddl.ts';
import {
  createChildProfile,
  getFamilySettings,
  listChildProfiles,
  upsertFamilySettings,
} from '#lib/server/family/store.ts';
import { listLessonProgress, recordLessonCompletion } from '#lib/server/progress/store.ts';

interface TestHarness {
  readonly client: Client;
  readonly controlDb: ControlDb;
  readonly driver: TenantDbDriver;
  readonly tenantRouter: ReturnType<typeof createTenantDbRouter>;
  close(): void;
}

const activeHarnesses: TestHarness[] = [];

async function createIsolatedHarness(): Promise<TestHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const controlDb = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb, driver });
  const harness: TestHarness = {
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

async function seedUser(
  controlDb: ControlDb,
  input: { readonly email: string; readonly name: string },
): Promise<{ readonly id: string; readonly email: string; readonly name: string }> {
  const id = createEntityId('user');
  await controlDb.insert(user).values({
    id,
    email: input.email,
    name: input.name,
  });
  return { id, email: input.email, name: input.name };
}

afterEach(() => {
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('control plane RBAC, audit, and transactional invariants', () => {
  it('enforces role grant/revoke idempotency, zero duplicate audit rows, and actor authorization', async () => {
    const { controlDb } = await createIsolatedHarness();
    const admin = await seedUser(controlDb, { email: 'admin@example.com', name: 'Admin One' });
    const learner = await seedUser(controlDb, {
      email: 'learner@example.com',
      name: 'Learner One',
    });

    const promoted = await promoteUserToAdminByEmail(controlDb, admin.email);
    expect(promoted.ok).toBe(true);

    const baseline = await grantRole(controlDb, {
      targetUserId: learner.id,
      role: 'learner',
      actorUserId: admin.id,
      actorLabel: admin.email,
      reason: 'Initial learner baseline',
    });
    expect(baseline).toEqual({ ok: true, changed: true, roles: ['learner'] });

    const firstGrant = await grantRole(controlDb, {
      targetUserId: learner.id,
      role: 'reviewer',
      actorUserId: admin.id,
      actorLabel: admin.email,
      reason: 'Curriculum review team',
    });
    expect(firstGrant).toEqual({ ok: true, changed: true, roles: ['learner', 'reviewer'] });

    const duplicateGrant = await grantRole(controlDb, {
      targetUserId: learner.id,
      role: 'reviewer',
      actorUserId: admin.id,
      actorLabel: admin.email,
      reason: 'Duplicate click',
    });
    expect(duplicateGrant).toEqual({ ok: true, changed: false, roles: ['learner', 'reviewer'] });

    const nonAdminEscalation = await grantRole(controlDb, {
      targetUserId: learner.id,
      role: 'admin',
      actorUserId: learner.id,
      actorLabel: learner.email,
    });
    expect(nonAdminEscalation).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE_MUTATION' });

    const emptyActorGrant = await grantRole(controlDb, {
      targetUserId: learner.id,
      role: 'admin',
      actorUserId: '',
      actorLabel: 'spoofed',
    });
    expect(emptyActorGrant).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE_MUTATION' });

    const emptyActorRevoke = await revokeRole(controlDb, {
      targetUserId: learner.id,
      role: 'reviewer',
      actorUserId: '   ',
      actorLabel: 'spoofed',
    });
    expect(emptyActorRevoke).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE_MUTATION' });

    const baselineRevoke = await revokeRole(controlDb, {
      targetUserId: learner.id,
      role: 'learner',
      actorUserId: admin.id,
      actorLabel: admin.email,
    });
    expect(baselineRevoke).toMatchObject({ ok: false, code: 'BASELINE_ROLE_PROTECTED' });

    const absentRoleRevoke = await revokeRole(controlDb, {
      targetUserId: learner.id,
      role: 'moderator',
      actorUserId: admin.id,
      actorLabel: admin.email,
    });
    expect(absentRoleRevoke).toEqual({ ok: true, changed: false, roles: ['learner', 'reviewer'] });

    const learnerAuditRows = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.targetUserId, learner.id));
    expect(learnerAuditRows).toHaveLength(2);
    expect(learnerAuditRows.map((row) => `${row.action}:${row.role}`)).toEqual([
      'granted:learner',
      'granted:reviewer',
    ]);
    expect(await getUserRoles(controlDb, learner.id)).toEqual(['learner', 'reviewer']);
  });

  it('enforces transactional last-admin protection while letting the sole admin revoke non-admin roles', async () => {
    const { controlDb } = await createIsolatedHarness();
    const adminA = await seedUser(controlDb, { email: 'admin-a@example.com', name: 'Admin A' });
    const adminB = await seedUser(controlDb, { email: 'admin-b@example.com', name: 'Admin B' });

    await promoteUserToAdminByEmail(controlDb, adminA.email);
    await grantRole(controlDb, {
      targetUserId: adminA.id,
      role: 'reviewer',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
    });
    await grantRole(controlDb, {
      targetUserId: adminA.id,
      role: 'moderator',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
    });

    expect(await countActiveAdmins(controlDb)).toBe(1);

    const blockedSelfAdminRevoke = await revokeRole(controlDb, {
      targetUserId: adminA.id,
      role: 'admin',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
    });
    expect(blockedSelfAdminRevoke).toMatchObject({ ok: false, code: 'LAST_ADMIN_PROTECTED' });
    expect(await countActiveAdmins(controlDb)).toBe(1);

    const revokeReviewer = await revokeRole(controlDb, {
      targetUserId: adminA.id,
      role: 'reviewer',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
    });
    expect(revokeReviewer).toEqual({
      ok: true,
      changed: true,
      roles: ['learner', 'moderator', 'admin'],
    });

    const revokeModerator = await revokeRole(controlDb, {
      targetUserId: adminA.id,
      role: 'moderator',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
    });
    expect(revokeModerator).toEqual({ ok: true, changed: true, roles: ['learner', 'admin'] });

    await promoteUserToAdminByEmail(controlDb, adminB.email);
    expect(await countActiveAdmins(controlDb)).toBe(2);

    const allowedAdminRevoke = await revokeRole(controlDb, {
      targetUserId: adminA.id,
      role: 'admin',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
      reason: 'Stepping down after handoff',
    });
    expect(allowedAdminRevoke).toEqual({ ok: true, changed: true, roles: ['learner'] });
    expect(await countActiveAdmins(controlDb)).toBe(1);

    const blockedRemainingAdmin = await revokeRole(controlDb, {
      targetUserId: adminB.id,
      role: 'admin',
      actorUserId: adminB.id,
      actorLabel: adminB.email,
    });
    expect(blockedRemainingAdmin).toMatchObject({ ok: false, code: 'LAST_ADMIN_PROTECTED' });
  });

  it('cascades session, account, user_role, and user_tenant rows when deleting a user', async () => {
    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const target = await seedUser(controlDb, {
      email: 'cascade@example.com',
      name: 'Cascade User',
    });

    await controlDb.insert(session).values({
      id: createEntityId('session'),
      userId: target.id,
      token: 'csprng-session-token-cascade',
      expiresAt: new Date(Date.now() + 3_600_000),
    });
    await controlDb.insert(account).values({
      id: createEntityId('account'),
      userId: target.id,
      accountId: target.id,
      providerId: 'credential',
    });
    await grantRole(controlDb, {
      targetUserId: target.id,
      role: 'learner',
      actorUserId: null,
      actorLabel: 'System',
    });
    await tenantRouter.provisionTenantForUser(target.id);

    await controlDb.delete(user).where(eq(user.id, target.id));

    expect(
      await controlDb.select().from(session).where(eq(session.userId, target.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(account).where(eq(account.userId, target.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userRole).where(eq(userRole.userId, target.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userTenant).where(eq(userTenant.userId, target.id)),
    ).toHaveLength(0);
  });

  it('orders rapid sequential role audit entries deterministically newest-first by aud_ ID', async () => {
    const { controlDb } = await createIsolatedHarness();
    const admin = await seedUser(controlDb, { email: 'sorter@example.com', name: 'Audit Sorter' });
    const learner = await seedUser(controlDb, { email: 'member@example.com', name: 'Member' });

    await promoteUserToAdminByEmail(controlDb, admin.email);

    const rolesToGrant = ['learner', 'parent', 'instructor', 'reviewer', 'moderator'] as const;
    for (const role of rolesToGrant) {
      const res = await grantRole(controlDb, {
        targetUserId: learner.id,
        role,
        actorUserId: admin.id,
        actorLabel: admin.email,
      });
      expect(res.ok).toBe(true);
    }

    const orderedRows = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.targetUserId, learner.id))
      .orderBy(desc(roleAuditLog.id));

    expect(orderedRows).toHaveLength(rolesToGrant.length);
    expect(orderedRows.map((row) => row.role)).toEqual([...rolesToGrant].reverse());
    for (let i = 0; i < orderedRows.length; i += 1) {
      expect(isEntityId('roleAudit', orderedRows[i].id)).toBe(true);
      if (i > 0) {
        expect(orderedRows[i - 1].id > orderedRows[i].id).toBe(true);
      }
    }
  });
});

describe('per-user tenant DB isolation and GDPR right-to-erasure', () => {
  it('isolates learner profiles completely across two users tenant databases', async () => {
    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const userA = await seedUser(controlDb, { email: 'alice@example.com', name: 'Alice' });
    const userB = await seedUser(controlDb, { email: 'bob@example.com', name: 'Bob' });

    const tenantA = await tenantRouter.provisionTenantForUser(userA.id);
    const tenantARepeat = await tenantRouter.provisionTenantForUser(userA.id);
    const tenantB = await tenantRouter.provisionTenantForUser(userB.id);

    expect(tenantARepeat.tenantId).toBe(tenantA.tenantId);
    expect(tenantARepeat.dbName).toBe(tenantA.dbName);
    expect(tenantA.tenantId).not.toBe(tenantB.tenantId);
    expect(tenantA.dbName).not.toBe(tenantB.dbName);
    expect(isEntityId('tenant', tenantA.tenantId)).toBe(true);
    expect(isEntityId('tenant', tenantB.tenantId)).toBe(true);

    const savedA = await upsertLearnerProfile(tenantA.db, {
      userId: userA.id,
      ageBand: 'under_13',
      guardianConfirmed: true,
      learnLayout: 'compact',
    });
    expect(savedA.ageBand).toBe('under_13');
    expect(savedA.guardianConfirmed).toBe(true);
    expect(savedA.learnLayout).toBe('compact');

    const dbA = await tenantRouter.getTenantDb(userA.id);
    const dbB = await tenantRouter.getTenantDb(userB.id);

    expect((await getLearnerProfile(dbA, userA.id))?.learnLayout).toBe('compact');
    expect(await getLearnerProfile(dbB, userA.id)).toBeNull();
    expect(await getLearnerProfile(dbB, userB.id)).toBeNull();

    const updatedA = await upsertLearnerProfile(dbA, {
      userId: userA.id,
      ageBand: '13_to_17',
      guardianConfirmed: true,
      learnLayout: 'browse',
    });
    expect(updatedA.ageBand).toBe('13_to_17');
    expect(updatedA.learnLayout).toBe('browse');
  });

  it('scrubs both target PII and actor PII on GDPR erasure without harming other users and blocks last-admin erasure', async () => {
    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const adminA = await seedUser(controlDb, { email: 'admin-a@example.com', name: 'Alice Admin' });
    const adminB = await seedUser(controlDb, { email: 'admin-b@example.com', name: 'Bob Admin' });

    await promoteUserToAdminByEmail(controlDb, adminA.email, { reason: 'Founder Alice' });
    const tenantA = await tenantRouter.provisionTenantForUser(adminA.id);
    await upsertLearnerProfile(tenantA.db, {
      userId: adminA.id,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'default',
    });

    const blockedSoleAdmin = await eraseUserAccount(controlDb, tenantRouter, adminA.id);
    expect(blockedSoleAdmin).toMatchObject({ ok: false, code: 'LAST_ADMIN_PROTECTED' });
    expect(
      (await getLearnerProfile(await tenantRouter.getTenantDb(adminA.id), adminA.id))?.userId,
    ).toBe(adminA.id);

    await promoteUserToAdminByEmail(controlDb, adminB.email, { reason: 'Second Admin Bob' });
    const tenantB = await tenantRouter.provisionTenantForUser(adminB.id);
    await upsertLearnerProfile(tenantB.db, {
      userId: adminB.id,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'browse',
    });

    await grantRole(controlDb, {
      targetUserId: adminA.id,
      role: 'parent',
      actorUserId: adminA.id,
      actorLabel: 'Alice Admin (alice@example.com)',
      reason: 'Self-enabled parent view for Alice',
    });

    await grantRole(controlDb, {
      targetUserId: adminB.id,
      role: 'reviewer',
      actorUserId: adminA.id,
      actorLabel: 'Alice Admin (alice@example.com)',
      reason: 'Bob leads math review',
    });

    await controlDb.insert(verification).values([
      {
        id: createEntityId('verification'),
        identifier: adminA.email,
        value: 'email-keyed-token-secret',
        expiresAt: new Date(Date.now() + 3_600_000),
      },
      {
        id: createEntityId('verification'),
        identifier: 'reset-password:tok_active_reset_123',
        value: adminA.id,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
      {
        id: createEntityId('verification'),
        identifier: 'reset-password:tok_bob_keep_456',
        value: adminB.id,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    ]);

    const erased = await eraseUserAccount(controlDb, tenantRouter, adminA.id);
    expect(erased).toEqual({ ok: true, userId: adminA.id, tenantDropped: true });

    expect(await controlDb.select().from(user).where(eq(user.id, adminA.id))).toHaveLength(0);
    expect(
      await controlDb.select().from(verification).where(eq(verification.identifier, adminA.email)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(verification).where(eq(verification.value, adminA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(verification).where(eq(verification.value, adminB.id)),
    ).toHaveLength(1);
    expect(
      await controlDb.select().from(userRole).where(eq(userRole.userId, adminA.id)),
    ).toHaveLength(0);
    expect(
      await controlDb.select().from(userTenant).where(eq(userTenant.userId, adminA.id)),
    ).toHaveLength(0);

    const allAudits = await controlDb.select().from(roleAuditLog);
    const scrubbedTargetRows = allAudits.filter((row) => row.piiScrubbed);
    expect(scrubbedTargetRows.length).toBeGreaterThanOrEqual(3);

    for (const row of scrubbedTargetRows) {
      expect(row.targetUserId).toBeNull();
      expect(row.targetEmail).toBe(GDPR_REDACTED_EMAIL);
      expect(row.targetName).toBe(GDPR_REDACTED_NAME);
      expect(row.reason).toBe(GDPR_REDACTED_REASON);
    }

    const selfGrantRow = scrubbedTargetRows.find((row) => row.role === 'parent');
    expect(selfGrantRow?.actorUserId).toBeNull();
    expect(selfGrantRow?.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);

    const bobReviewerRow = allAudits.find(
      (row) => row.targetUserId === adminB.id && row.role === 'reviewer',
    );
    expect(bobReviewerRow).toBeDefined();
    expect(bobReviewerRow?.actorUserId).toBeNull();
    expect(bobReviewerRow?.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);
    expect(bobReviewerRow?.targetEmail).toBe(adminB.email);
    expect(bobReviewerRow?.targetName).toBe(adminB.name);
    expect(bobReviewerRow?.reason).toBe('Bob leads math review');
    expect(bobReviewerRow?.piiScrubbed).toBe(false);

    for (const row of allAudits) {
      expect(row.targetEmail).not.toContain('admin-a@example.com');
      expect(row.targetName).not.toContain('Alice');
      expect(row.actorLabel).not.toContain('Alice');
    }

    const bobProfile = await getLearnerProfile(
      await tenantRouter.getTenantDb(adminB.id),
      adminB.id,
    );
    expect(bobProfile?.learnLayout).toBe('browse');

    const missingErase = await eraseUserAccount(controlDb, tenantRouter, createEntityId('user'));
    expect(missingErase).toMatchObject({ ok: false, code: 'USER_NOT_FOUND' });
  });

  it('preserves sole admin tenant DB, rolls back tenant status and admin role on drop failure, and serializes concurrent admin erasures', async () => {
    const { controlDb, driver } = await createIsolatedHarness();
    const adminA = await seedUser(controlDb, { email: 'admin1@example.com', name: 'Admin One' });
    const adminB = await seedUser(controlDb, { email: 'admin2@example.com', name: 'Admin Two' });
    const granter = await seedUser(controlDb, { email: 'granter@example.com', name: 'Granter' });

    await promoteUserToAdminByEmail(controlDb, adminA.email);
    const dropSpy = vi.fn(driver.drop.bind(driver));
    const spyRouter = createTenantDbRouter({
      controlDb,
      driver: { ...driver, drop: dropSpy },
    });

    const tenantA = await spyRouter.provisionTenantForUser(adminA.id);
    await upsertLearnerProfile(tenantA.db, {
      userId: adminA.id,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'compact',
    });

    const blockedSole = await eraseUserAccount(controlDb, spyRouter, adminA.id);
    expect(blockedSole).toMatchObject({ ok: false, code: 'LAST_ADMIN_PROTECTED' });
    expect(dropSpy).not.toHaveBeenCalled();

    const [soleTenantRow] = await controlDb
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, adminA.id));
    expect(soleTenantRow?.status).toBe('active');
    expect(await getUserRoles(controlDb, adminA.id)).toEqual(['learner', 'admin']);

    await grantRole(controlDb, {
      targetUserId: granter.id,
      role: 'admin',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
    });
    await grantRole(controlDb, {
      targetUserId: adminB.id,
      role: 'admin',
      actorUserId: granter.id,
      actorLabel: granter.email,
    });

    const tenantB = await spyRouter.provisionTenantForUser(adminB.id);
    await upsertLearnerProfile(tenantB.db, {
      userId: adminB.id,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'browse',
    });

    await controlDb.delete(user).where(eq(user.id, granter.id));

    let failDrop = true;
    const flakyRouter = createTenantDbRouter({
      controlDb,
      driver: {
        ...driver,
        async drop(dbName: string): Promise<void> {
          if (failDrop) {
            throw new Error('Transient Turso outage');
          }
          await driver.drop(dbName);
        },
      },
    });

    await expect(eraseUserAccount(controlDb, flakyRouter, adminB.id)).rejects.toThrow(
      'Transient Turso outage',
    );

    const [restoredTenantB] = await controlDb
      .select()
      .from(userTenant)
      .where(eq(userTenant.userId, adminB.id));
    expect(restoredTenantB?.status).toBe('active');
    expect(await getUserRoles(controlDb, adminB.id)).toEqual(['admin']);
    expect(
      (await getLearnerProfile(await flakyRouter.getTenantDb(adminB.id), adminB.id))?.learnLayout,
    ).toBe('browse');

    failDrop = false;
    let releaseFirstDrop: (() => void) | undefined;
    const firstDropEntered = new Promise<void>((resolve) => {
      releaseFirstDrop = resolve;
    });
    let allowFirstDropFinish: (() => void) | undefined;
    const firstDropGate = new Promise<void>((resolve) => {
      allowFirstDropFinish = resolve;
    });
    let dropCalls = 0;

    const racingRouter = createTenantDbRouter({
      controlDb,
      driver: {
        ...driver,
        async drop(dbName: string): Promise<void> {
          dropCalls += 1;
          if (dropCalls === 1) {
            releaseFirstDrop?.();
            await firstDropGate;
          }
          await driver.drop(dbName);
        },
      },
    });

    const eraseAPromise = eraseUserAccount(controlDb, racingRouter, adminA.id);
    await firstDropEntered;
    const eraseBResult = await eraseUserAccount(controlDb, racingRouter, adminB.id);
    allowFirstDropFinish?.();
    const eraseAResult = await eraseAPromise;

    expect(eraseAResult.ok).toBe(true);
    expect(eraseBResult).toMatchObject({ ok: false, code: 'LAST_ADMIN_PROTECTED' });
    expect(await countActiveAdmins(controlDb)).toBe(1);
    expect(
      (await getLearnerProfile(await racingRouter.getTenantDb(adminB.id), adminB.id))?.learnLayout,
    ).toBe('browse');
  });

  it('maintains independent target and actor audit scrubbing for reverse erasure, self-action, and mixed-case orphaned emails', async () => {
    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const adminA = await seedUser(controlDb, { email: 'admin-rev@example.com', name: 'Admin Rev' });
    const userB = await seedUser(controlDb, { email: 'user-rev@example.com', name: 'User Rev' });
    const mixedUser = await seedUser(controlDb, {
      email: 'alice.case@example.com',
      name: 'Alice Case',
    });

    await promoteUserToAdminByEmail(controlDb, adminA.email);
    await grantRole(controlDb, {
      targetUserId: userB.id,
      role: 'reviewer',
      actorUserId: adminA.id,
      actorLabel: adminA.email,
      reason: 'Reverse order audit row',
    });
    await grantRole(controlDb, {
      targetUserId: mixedUser.id,
      role: 'parent',
      actorUserId: mixedUser.id,
      actorLabel: '  Alice.Case@Example.COM  ',
      reason: 'Self action row',
    });

    const orphanTargetId = createEntityId('roleAudit');
    const orphanActorId = createEntityId('roleAudit');
    await controlDb.insert(roleAuditLog).values([
      {
        id: orphanTargetId,
        targetUserId: null,
        targetEmail: '  Alice.Case@Example.COM  ',
        targetName: 'Alice Legacy',
        action: 'granted',
        role: 'learner',
        actorUserId: adminA.id,
        actorLabel: adminA.email,
        reason: 'Orphan target email',
        piiScrubbed: false,
        actorPiiScrubbed: false,
      },
      {
        id: orphanActorId,
        targetUserId: adminA.id,
        targetEmail: adminA.email,
        targetName: adminA.name,
        action: 'granted',
        role: 'moderator',
        actorUserId: null,
        actorLabel: '  ALICE.CASE@EXAMPLE.COM ',
        reason: 'Orphan actor label',
        piiScrubbed: false,
        actorPiiScrubbed: false,
      },
    ]);

    await controlDb.insert(verification).values({
      id: createEntityId('verification'),
      identifier: '  Alice.Case@Example.COM  ',
      value: 'case-verify-token',
      expiresAt: new Date(Date.now() + 60_000),
    });

    const eraseB = await eraseUserAccount(controlDb, tenantRouter, userB.id);
    expect(eraseB.ok).toBe(true);

    const [reverseRow] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.role, 'reviewer'));
    expect(reverseRow.piiScrubbed).toBe(true);
    expect(reverseRow.targetUserId).toBeNull();
    expect(reverseRow.targetEmail).toBe(GDPR_REDACTED_EMAIL);
    expect(reverseRow.targetName).toBe(GDPR_REDACTED_NAME);
    expect(reverseRow.reason).toBe(GDPR_REDACTED_REASON);
    expect(reverseRow.actorPiiScrubbed).toBe(false);
    expect(reverseRow.actorUserId).toBe(adminA.id);
    expect(reverseRow.actorLabel).toBe(adminA.email);

    const eraseMixed = await eraseUserAccount(controlDb, tenantRouter, mixedUser.id);
    expect(eraseMixed.ok).toBe(true);

    const [selfRow] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.role, 'parent'));
    expect(selfRow.piiScrubbed).toBe(true);
    expect(selfRow.actorPiiScrubbed).toBe(true);
    expect(selfRow.targetEmail).toBe(GDPR_REDACTED_EMAIL);
    expect(selfRow.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);

    const [orphanTargetRow] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, orphanTargetId));
    expect(orphanTargetRow.piiScrubbed).toBe(true);
    expect(orphanTargetRow.targetEmail).toBe(GDPR_REDACTED_EMAIL);
    expect(orphanTargetRow.actorPiiScrubbed).toBe(false);
    expect(orphanTargetRow.actorLabel).toBe(adminA.email);

    const [orphanActorRow] = await controlDb
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.id, orphanActorId));
    expect(orphanActorRow.actorPiiScrubbed).toBe(true);
    expect(orphanActorRow.actorLabel).toBe(GDPR_REDACTED_ACTOR_LABEL);
    expect(orphanActorRow.piiScrubbed).toBe(false);
    expect(orphanActorRow.targetEmail).toBe(adminA.email);

    expect(await controlDb.select().from(verification)).toHaveLength(0);
  });
});

describe('local file-mode tenant driver (real filesystem in os.tmpdir)', () => {
  it('creates, persists across reconnects, physically unlinks .db files, and blocks path traversal', async () => {
    const tempDir = await mkdtemp(join(tmpdir(), 'studytree-tenant-driver-'));
    const tenantId = createEntityId('tenant');
    const dbName = toTenantDbName(tenantId);
    const dbPath = join(tempDir, `${dbName}.db`);
    const userId = createEntityId('user');

    const driver1 = createLocalTenantDriver({ mode: 'file', baseDir: tempDir });
    const driver2 = createLocalTenantDriver({ mode: 'file', baseDir: tempDir });

    try {
      for (const traversal of ['../escape', '..\\escape', 'st-ten-../escape', '/etc/passwd']) {
        await expect(driver1.provision(traversal)).rejects.toThrow('Invalid tenant database name.');
        await expect(driver1.connect(traversal)).rejects.toThrow('Invalid tenant database name.');
        await expect(driver1.drop(traversal)).rejects.toThrow('Invalid tenant database name.');
      }

      const provisioned = await driver1.provision(dbName);
      expect(provisioned.dbName).toBe(dbName);
      expect(existsSync(dbPath)).toBe(true);

      const client1 = await driver1.connect(dbName);
      await ensureTenantSchema(client1);
      const tenantDb1 = createTenantDb(client1);
      await upsertLearnerProfile(tenantDb1, {
        userId,
        ageBand: '13_to_17',
        guardianConfirmed: true,
        learnLayout: 'compact',
      });
      await recordLessonCompletion(tenantDb1, {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      });
      driver1.close?.(dbName);

      const client2 = await driver2.connect(dbName);
      const tenantDb2 = createTenantDb(client2);
      const persisted = await getLearnerProfile(tenantDb2, userId);
      expect(persisted?.userId).toBe(userId);
      expect(persisted?.learnLayout).toBe('compact');
      const persistedProgress = await listLessonProgress(tenantDb2);
      expect(persistedProgress).toHaveLength(1);
      expect(persistedProgress[0]?.lessonId).toBe('math-s1-01-subitizing');
      expect(persistedProgress[0]?.status).toBe('mastered');
      driver2.close?.(dbName);

      await driver2.drop(dbName);
      if (process.platform !== 'win32') {
        expect(existsSync(dbPath)).toBe(false);
        expect(existsSync(`${dbPath}-wal`)).toBe(false);
        expect(existsSync(`${dbPath}-shm`)).toBe(false);
        expect(existsSync(`${dbPath}-journal`)).toBe(false);
      } else if (existsSync(dbPath)) {
        // On Windows, @libsql/client's native Statement finalizer can hold an EBUSY handle
        // until GC; verify all private tenant tables were still purged before unlink deferral.
        const verifyClient = await driver2.connect(dbName);
        const tables = await verifyClient.execute(
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('learner_profile', 'lesson_progress')",
        );
        expect(tables.rows).toHaveLength(0);
        driver2.close?.(dbName);
      }

      // Verify physical unlink of .db and WAL/SHM/journal sidecars on all platforms (including Windows).
      const unlinkDbName = toTenantDbName(createEntityId('tenant'));
      const unlinkDbPath = join(tempDir, `${unlinkDbName}.db`);
      await Promise.all([
        writeFile(unlinkDbPath, 'sqlite-stub'),
        writeFile(`${unlinkDbPath}-wal`, 'wal-stub'),
        writeFile(`${unlinkDbPath}-shm`, 'shm-stub'),
        writeFile(`${unlinkDbPath}-journal`, 'journal-stub'),
      ]);
      expect(existsSync(unlinkDbPath)).toBe(true);

      await driver2.drop(unlinkDbName);
      expect(existsSync(unlinkDbPath)).toBe(false);
      expect(existsSync(`${unlinkDbPath}-wal`)).toBe(false);
      expect(existsSync(`${unlinkDbPath}-shm`)).toBe(false);
      expect(existsSync(`${unlinkDbPath}-journal`)).toBe(false);
    } finally {
      driver1.close?.();
      driver2.close?.();
      await rm(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 25 }).catch(
        () => undefined,
      );
    }
  });
});

describe('Turso Platform API tenant driver (mocked fetch)', () => {
  const secretApiToken = 'turso-super-secret-api-token-987654321';
  const secretTenantToken = 'turso-super-secret-group-token-123456789';

  it('sends exact Turso Platform API requests, handles idempotent 404 drop, and never leaks tokens', async () => {
    const calls: Array<{ readonly url: string; readonly init: RequestInit | undefined }> = [];
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      calls.push({ url, init });

      if (init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            database: { Hostname: 'st-ten-resolved-studytree-org.turso.io' },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (init?.method === 'DELETE' && calls.length === 2) {
        return new Response(null, { status: 200 });
      }
      return new Response('not found', { status: 404 });
    });

    const driver = createTursoTenantDriver({
      org: 'studytree-org',
      group: 'default',
      apiToken: secretApiToken,
      tenantAuthToken: secretTenantToken,
      fetchImpl: fetchMock,
    });

    const dbName = toTenantDbName(createEntityId('tenant'));
    const provisioned = await driver.provision(dbName);

    expect(provisioned).toEqual({
      dbName,
      dbUrl: 'libsql://st-ten-resolved-studytree-org.turso.io',
      region: 'default',
    });
    expect(calls[0].url).toBe('https://api.turso.tech/v1/organizations/studytree-org/databases');
    expect(calls[0].init?.method).toBe('POST');
    expect(calls[0].init?.headers).toEqual({
      Authorization: `Bearer ${secretApiToken}`,
      'Content-Type': 'application/json',
    });
    expect(calls[0].init?.body).toBe(JSON.stringify({ name: dbName, group: 'default' }));

    await driver.drop(dbName);
    expect(calls[1].url).toBe(
      `https://api.turso.tech/v1/organizations/studytree-org/databases/${dbName}`,
    );
    expect(calls[1].init?.method).toBe('DELETE');
    expect(calls[1].init?.headers).toEqual({
      Authorization: `Bearer ${secretApiToken}`,
    });

    await expect(driver.drop(dbName)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('rejects dbName injection before calling fetch and strips secrets from 401/500 errors', async () => {
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const status = init?.method === 'POST' ? 401 : 500;
      return new Response(
        `Upstream failure for ${url} using ${secretApiToken} and ${secretTenantToken}`,
        { status },
      );
    });

    const driver = createTursoTenantDriver({
      org: 'studytree-org',
      group: 'default',
      apiToken: secretApiToken,
      tenantAuthToken: secretTenantToken,
      fetchImpl: fetchMock,
    });

    for (const badName of ['../escape', 'st-ten-foo/bar', 'st-ten-foo?admin=1', 'UPPERCASE']) {
      await expect(driver.provision(badName)).rejects.toThrow('Invalid tenant database name.');
      await expect(driver.drop(badName)).rejects.toThrow('Invalid tenant database name.');
    }
    expect(fetchMock).not.toHaveBeenCalled();

    const dbName = toTenantDbName(createEntityId('tenant'));

    let provisionError = '';
    try {
      await driver.provision(dbName);
    } catch (error) {
      provisionError = error instanceof Error ? error.message : String(error);
    }
    expect(provisionError).toContain('401');
    expect(provisionError).not.toContain(secretApiToken);
    expect(provisionError).not.toContain(secretTenantToken);

    let dropError = '';
    try {
      await driver.drop(dbName);
    } catch (error) {
      dropError = error instanceof Error ? error.message : String(error);
    }
    expect(dropError).toContain('500');
    expect(dropError).not.toContain(secretApiToken);
    expect(dropError).not.toContain(secretTenantToken);

    expect(() =>
      createTursoTenantDriver({
        org: '../evil',
        group: 'default',
        apiToken: secretApiToken,
        tenantAuthToken: secretTenantToken,
      }),
    ).toThrow('Invalid Turso organization slug.');
  });
});

describe('Better Auth generateBetterAuthId mapping', () => {
  it('maps Better Auth entity models to prefixed Crockford UUIDv7 IDs and falls back safely', () => {
    expect(isEntityId('user', generateBetterAuthId('user'))).toBe(true);
    expect(isEntityId('session', generateBetterAuthId('session'))).toBe(true);
    expect(isEntityId('account', generateBetterAuthId('account'))).toBe(true);
    expect(isEntityId('verification', generateBetterAuthId('verification'))).toBe(true);

    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    for (const unknownModel of ['unknown', '__proto__', 'constructor', 'toString']) {
      const fallbackId = generateBetterAuthId(unknownModel);
      expect(uuidPattern.test(fallbackId)).toBe(true);
    }
  });
});

describe('additive Control DB schema sync and legacy upgrades', () => {
  it('plans and upgrades a legacy Control DB without losing role_audit_log rows and handles lowercase indexes', async () => {
    const client = createClient({ url: ':memory:' });
    try {
      const legacyStatements = [
        `CREATE TABLE user (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          email_verified INTEGER NOT NULL DEFAULT 0,
          image TEXT,
          created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
        )`,
        `CREATE TABLE session (
          id TEXT PRIMARY KEY NOT NULL,
          expires_at INTEGER NOT NULL,
          token TEXT NOT NULL UNIQUE,
          created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          ip_address TEXT,
          user_agent TEXT,
          user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
        )`,
        `CREATE INDEX session_userid_idx ON session (user_id)`,
        `CREATE TABLE account (
          id TEXT PRIMARY KEY NOT NULL,
          account_id TEXT NOT NULL,
          provider_id TEXT NOT NULL,
          user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
          access_token TEXT,
          refresh_token TEXT,
          id_token TEXT,
          access_token_expires_at INTEGER,
          refresh_token_expires_at INTEGER,
          scope TEXT,
          password TEXT,
          created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
        )`,
        `CREATE INDEX account_userid_idx ON account (user_id)`,
        `CREATE TABLE verification (
          id TEXT PRIMARY KEY NOT NULL,
          identifier TEXT NOT NULL,
          value TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
        )`,
        `CREATE INDEX verification_identifier_idx ON verification (identifier)`,
        `CREATE TABLE user_role (
          user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          granted_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          granted_by TEXT REFERENCES user(id) ON DELETE SET NULL,
          PRIMARY KEY (user_id, role)
        )`,
        `CREATE INDEX user_role_role_idx ON user_role (role)`,
        `CREATE INDEX user_role_user_id_idx ON user_role (user_id)`,
        `CREATE TABLE role_audit_log (
          id TEXT PRIMARY KEY NOT NULL,
          target_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
          target_email TEXT NOT NULL,
          target_name TEXT NOT NULL,
          action TEXT NOT NULL,
          role TEXT NOT NULL,
          actor_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
          actor_label TEXT NOT NULL,
          reason TEXT,
          pii_scrubbed INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
        )`,
        `CREATE INDEX role_audit_log_created_at_idx ON role_audit_log (created_at)`,
        `CREATE INDEX role_audit_log_action_idx ON role_audit_log (action)`,
        `CREATE INDEX role_audit_log_role_idx ON role_audit_log (role)`,
        `CREATE INDEX role_audit_log_target_user_id_idx ON role_audit_log (target_user_id)`,
        `CREATE INDEX role_audit_log_target_email_idx ON role_audit_log (target_email)`,
        `CREATE INDEX role_audit_log_actor_user_id_idx ON role_audit_log (actor_user_id)`,
        `CREATE TABLE user_tenant (
          user_id TEXT PRIMARY KEY NOT NULL REFERENCES user(id) ON DELETE CASCADE,
          tenant_id TEXT NOT NULL UNIQUE,
          db_name TEXT NOT NULL UNIQUE,
          db_url TEXT,
          region TEXT,
          status TEXT NOT NULL DEFAULT 'active',
          created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          deleted_at INTEGER
        )`,
        `CREATE INDEX user_tenant_status_idx ON user_tenant (status)`,
      ];

      for (const stmt of legacyStatements) {
        await client.execute(stmt);
      }

      const seededRows = [
        {
          id: 'aud_01j9x7k0000000000000000001',
          target_email: 'first@studytree.example',
          target_name: 'First Learner',
          action: 'granted',
          role: 'learner',
          actor_label: 'Account signup',
          reason: 'Initial role',
          pii_scrubbed: 0,
          created_at: 1_765_000_000_001,
        },
        {
          id: 'aud_01j9x7k0000000000000000002',
          target_email: 'second@studytree.example',
          target_name: 'Second Reviewer',
          action: 'granted',
          role: 'reviewer',
          actor_label: 'admin@studytree.example',
          reason: 'Curriculum review',
          pii_scrubbed: 0,
          created_at: 1_765_000_000_002,
        },
        {
          id: 'aud_01j9x7k0000000000000000003',
          target_email: 'redacted@deleted.invalid',
          target_name: 'Deleted user',
          action: 'revoked',
          role: 'parent',
          actor_label: 'Self-service',
          reason: null,
          pii_scrubbed: 1,
          created_at: 1_765_000_000_003,
        },
      ] as const;

      for (const row of seededRows) {
        await client.execute({
          sql: `INSERT INTO role_audit_log (
            id, target_user_id, target_email, target_name, action, role,
            actor_user_id, actor_label, reason, pii_scrubbed, created_at
          ) VALUES (?, NULL, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
          args: [
            row.id,
            row.target_email,
            row.target_name,
            row.action,
            row.role,
            row.actor_label,
            row.reason,
            row.pii_scrubbed,
            row.created_at,
          ],
        });
      }

      const planBefore = await planControlSchemaSync(client);
      expect(planBefore.missingTables).toEqual([
        'user_profile',
        'user_activity',
        'rate_limit_bucket',
        'parental_consent',
        'feedback_thread',
        'feedback_message',
        'control_setting',
      ]);
      expect(planBefore.missingColumns).toEqual(['role_audit_log.actor_pii_scrubbed']);
      expect(planBefore.missingIndexes).toEqual([
        'role_audit_log_actor_label_idx',
        'user_activity_last_sign_in_at_idx',
        'rate_limit_bucket_window_end_at_idx',
        'parental_consent_status_expires_idx',
        'parental_consent_followup_idx',
        'feedback_thread_user_last_msg_idx',
        'feedback_thread_admin_triage_idx',
        'feedback_thread_retention_idx',
        'feedback_message_thread_created_idx',
        'feedback_message_sender_user_id_idx',
        'control_setting_updated_by_idx',
      ]);
      expect(planBefore.missingIndexes).not.toContain('session_userId_idx');
      expect(planBefore.missingIndexes).not.toContain('account_userId_idx');

      const dryRunResult = await runSyncControlSchema({ client, dryRun: true });
      expect(dryRunResult.ok).toBe(true);
      expect(dryRunResult.exitCode).toBe(0);
      expect(dryRunResult.applied).toBe(false);
      expect(dryRunResult.plan).toEqual(planBefore);
      expect(dryRunResult.remaining).toEqual(planBefore);

      const postDryRunMaster = await client.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('user_profile', 'user_activity', 'rate_limit_bucket', 'parental_consent', 'feedback_thread', 'feedback_message', 'control_setting')",
      );
      expect(postDryRunMaster.rows).toHaveLength(0);
      const postDryRunCols = await client.execute('PRAGMA table_info(role_audit_log)');
      expect(postDryRunCols.rows.map((r) => String(r.name))).not.toContain('actor_pii_scrubbed');

      await ensureControlSchema(client);

      const preserved = await client.execute(
        `SELECT id, target_email, target_name, action, role, actor_label, reason,
                pii_scrubbed, actor_pii_scrubbed, created_at
         FROM role_audit_log
         ORDER BY id ASC`,
      );
      expect(preserved.rows).toHaveLength(3);
      for (let i = 0; i < seededRows.length; i += 1) {
        const expected = seededRows[i]!;
        const actual = preserved.rows[i] as Record<string, unknown>;
        expect(actual.id).toBe(expected.id);
        expect(actual.target_email).toBe(expected.target_email);
        expect(actual.target_name).toBe(expected.target_name);
        expect(actual.action).toBe(expected.action);
        expect(actual.role).toBe(expected.role);
        expect(actual.actor_label).toBe(expected.actor_label);
        expect(actual.reason).toBe(expected.reason);
        expect(Number(actual.pii_scrubbed)).toBe(expected.pii_scrubbed);
        expect(Number(actual.actor_pii_scrubbed)).toBe(0);
        expect(Number(actual.created_at)).toBe(expected.created_at);
      }

      const planAfter = await planControlSchemaSync(client);
      expect(planAfter).toEqual({
        missingTables: [],
        missingColumns: [],
        missingIndexes: [],
      });

      await ensureControlSchema(client);

      const noopSync = await runSyncControlSchema({ client, dryRun: false });
      expect(noopSync.ok).toBe(true);
      expect(noopSync.exitCode).toBe(0);
      expect(noopSync.applied).toBe(false);
      expect(noopSync.message).toBe('Control schema is already up to date.');

      const stillPreserved = await client.execute('SELECT COUNT(*) AS cnt FROM role_audit_log');
      expect(Number((stillPreserved.rows[0] as Record<string, unknown>).cnt)).toBe(3);
    } finally {
      client.close();
    }
  });

  it('validates sync-control-schema CLI arguments without echoing raw flags and normalizes Turso URLs', async () => {
    expect(parseSyncControlSchemaArgs([])).toEqual({ ok: true, dryRun: false });
    expect(parseSyncControlSchemaArgs(['--dry-run'])).toEqual({ ok: true, dryRun: true });
    expect(parseSyncControlSchemaArgs(['--', '--dry-run'])).toEqual({ ok: true, dryRun: true });

    const secretFlag = '--token=super-secret-bearer-value-999';
    const badArgs = parseSyncControlSchemaArgs([secretFlag]);
    expect(badArgs.ok).toBe(false);
    if (!badArgs.ok) {
      expect(badArgs.error).not.toContain(secretFlag);
      expect(badArgs.error).not.toContain('super-secret');
    }

    expect(normalizeDatabaseUrl('turso://control-studytree.turso.io')).toBe(
      'libsql://control-studytree.turso.io',
    );
    expect(normalizeDatabaseUrl('  libsql://control-studytree.turso.io  ')).toBe(
      'libsql://control-studytree.turso.io',
    );
    expect(normalizeDatabaseUrl(undefined)).toBe('file:local.db');
    expect(normalizeDatabaseUrl('   ')).toBe('file:local.db');

    const freshClient = createClient({ url: ':memory:' });
    try {
      const applied = await runSyncControlSchema({ client: freshClient, dryRun: false });
      expect(applied.ok).toBe(true);
      expect(applied.exitCode).toBe(0);
      expect(applied.applied).toBe(true);
      expect(applied.remaining).toEqual({
        missingTables: [],
        missingColumns: [],
        missingIndexes: [],
      });

      const controlProgressTable = await freshClient.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'lesson_progress'",
      );
      expect(controlProgressTable.rows).toHaveLength(0);
    } finally {
      freshClient.close();
    }
  });

  it('upgrades a legacy tenant DB with learner_profile seamlessly and purges lesson_progress on dropTenantForUser', async () => {
    const legacyClient = createClient({ url: ':memory:' });
    const legacyUserId = createEntityId('user');

    try {
      await legacyClient.execute(`
        CREATE TABLE learner_profile (
          user_id TEXT PRIMARY KEY NOT NULL,
          age_band TEXT NOT NULL,
          guardian_confirmed INTEGER NOT NULL DEFAULT 0,
          learn_layout TEXT NOT NULL DEFAULT 'default',
          created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
          updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
        )
      `);
      await legacyClient.execute({
        sql: `INSERT INTO learner_profile (user_id, age_band, guardian_confirmed, learn_layout)
              VALUES (?, '18_plus', 0, 'browse')`,
        args: [legacyUserId],
      });

      await ensureTenantSchema(legacyClient);

      const tenantDb = createTenantDb(legacyClient);
      const preservedProfile = await getLearnerProfile(tenantDb, legacyUserId);
      expect(preservedProfile?.userId).toBe(legacyUserId);
      expect(preservedProfile?.ageBand).toBe('18_plus');
      expect(preservedProfile?.learnLayout).toBe('browse');

      const recorded = await recordLessonCompletion(tenantDb, {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      });
      expect(recorded.status).toBe('mastered');
      expect(await listLessonProgress(tenantDb)).toHaveLength(1);

      const childCreated = await createChildProfile(tenantDb, {
        nickname: 'Sam',
        avatarIcon: 'sprout',
        avatarColor: 'sage',
      });
      expect(childCreated.ok).toBe(true);
      expect(await listChildProfiles(tenantDb)).toHaveLength(1);

      await upsertFamilySettings(tenantDb, legacyUserId, {
        childExitLock: 'math_check',
        allowSiblingSwitch: true,
      });
      expect(await getFamilySettings(tenantDb, legacyUserId)).toEqual({
        childExitLock: 'math_check',
        allowSiblingSwitch: true,
      });
    } finally {
      legacyClient.close();
    }

    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const doomedUser = await seedUser(controlDb, {
      email: 'progress-drop@example.com',
      name: 'Progress Drop',
    });
    const tenant = await tenantRouter.provisionTenantForUser(doomedUser.id);
    await recordLessonCompletion(tenant.db, {
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'graduate',
      practiceMode: 'steady',
    });
    await createChildProfile(tenant.db, {
      nickname: 'Nora',
      avatarIcon: 'star',
      avatarColor: 'sky',
    });
    await upsertFamilySettings(tenant.db, doomedUser.id, {
      childExitLock: 'password',
      allowSiblingSwitch: false,
    });
    expect(await listLessonProgress(await tenantRouter.getTenantDb(doomedUser.id))).toHaveLength(1);
    expect(await listChildProfiles(await tenantRouter.getTenantDb(doomedUser.id))).toHaveLength(1);

    const dropped = await tenantRouter.dropTenantForUser(doomedUser.id);
    expect(dropped).toBe(true);
    await expect(tenantRouter.getTenantDb(doomedUser.id)).rejects.toThrow(
      'Tenant database is not active for this user.',
    );
  });
});

function readExecutedSql(stmt: unknown): string {
  if (typeof stmt === 'string') {
    return stmt;
  }
  if (typeof stmt === 'object' && stmt !== null && 'sql' in stmt) {
    const { sql } = stmt as { readonly sql?: unknown };
    return typeof sql === 'string' ? sql : '';
  }
  return '';
}

describe('tenant DDL batching, router LRU eviction, in-flight dedup, and per-request cache', () => {
  it('checks sqlite_master first, bootstraps in one executeMultiple call when missing, and has zero PRAGMAs across Control and Tenant DDL', async () => {
    const client = createClient({ url: ':memory:' });
    try {
      await client.execute('PRAGMA foreign_keys = OFF');
      const fkBefore = await client.execute('PRAGMA foreign_keys');
      expect(Number((fkBefore.rows[0] as Record<string, unknown>).foreign_keys)).toBe(0);

      const executeMultipleSpy = vi.spyOn(client, 'executeMultiple');
      const batchSpy = vi.spyOn(client, 'batch');
      const executeSpy = vi.spyOn(client, 'execute');

      await ensureTenantSchema(client);

      expect(executeSpy).toHaveBeenCalledTimes(1);
      expect(executeSpy).toHaveBeenCalledWith(TENANT_SCHEMA_CHECK_SQL);
      expect(executeMultipleSpy).toHaveBeenCalledTimes(1);
      expect(executeMultipleSpy).toHaveBeenCalledWith(TENANT_SCHEMA_BOOTSTRAP_SQL);
      expect(batchSpy).not.toHaveBeenCalled();

      executeMultipleSpy.mockRestore();
      batchSpy.mockRestore();
      executeSpy.mockRestore();

      const tables = await client.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('learner_profile', 'lesson_progress', 'child_profile', 'family_settings') ORDER BY name ASC",
      );
      expect(tables.rows.map((row) => String(row.name))).toEqual([
        'child_profile',
        'family_settings',
        'learner_profile',
        'lesson_progress',
      ]);

      const indexes = await client.execute(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'lesson_progress_updated_at_idx'",
      );
      expect(indexes.rows).toHaveLength(1);

      const allRemoteDdlStatements: readonly string[] = [
        ...CONTROL_DDL_STATEMENTS,
        ...CONTROL_COLUMN_MIGRATIONS.map((migration) => migration.sql),
        TENANT_SCHEMA_CHECK_SQL,
        ...TENANT_DDL_STATEMENTS,
        TENANT_SCHEMA_BOOTSTRAP_SQL,
      ];
      for (const statement of allRemoteDdlStatements) {
        expect(statement).not.toMatch(/\bPRAGMA\b/i);
      }
      expect(TENANT_SCHEMA_CHECK_SQL).toMatch(/^SELECT\s+type,\s+name\s+FROM\s+sqlite_master\b/i);
      expect(TENANT_SCHEMA_CHECK_SQL).not.toMatch(/\b(BEGIN|CREATE|INSERT|UPDATE|DELETE|DROP)\b/i);

      const fkPragma = await client.execute('PRAGMA foreign_keys');
      expect(Number((fkPragma.rows[0] as Record<string, unknown>).foreign_keys)).toBe(0);
    } finally {
      client.close();
    }
  });

  it('skips executeMultiple on initialized tenant DBs and re-bootstraps when any expected table or index is missing', async () => {
    const client = createClient({ url: ':memory:' });
    const executeCalls: string[] = [];
    const executeMultipleCalls: string[] = [];

    const wrappedClient: Client = new Proxy(client, {
      get(target, prop, receiver) {
        if (prop === 'execute') {
          return (...args: Parameters<Client['execute']>) => {
            executeCalls.push(readExecutedSql(args[0]));
            return target.execute(...args);
          };
        }
        if (prop === 'executeMultiple') {
          return (sql: string) => {
            executeMultipleCalls.push(sql);
            return target.executeMultiple(sql);
          };
        }
        const value = Reflect.get(target, prop, receiver);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });

    try {
      expect(EXPECTED_TENANT_TABLES).toEqual([
        'learner_profile',
        'lesson_progress',
        'child_profile',
        'family_settings',
      ]);
      expect(EXPECTED_TENANT_INDEXES).toEqual(['lesson_progress_updated_at_idx']);

      // Fresh empty DB: read check sees missing schema objects, runs single bootstrap.
      await ensureTenantSchema(wrappedClient);
      expect(executeCalls).toEqual([TENANT_SCHEMA_CHECK_SQL]);
      expect(executeMultipleCalls).toEqual([TENANT_SCHEMA_BOOTSTRAP_SQL]);

      // Already-initialized DB: read-only check succeeds and runs zero write bootstraps.
      executeCalls.length = 0;
      executeMultipleCalls.length = 0;
      await ensureTenantSchema(wrappedClient);
      expect(executeCalls).toEqual([TENANT_SCHEMA_CHECK_SQL]);
      expect(executeMultipleCalls).toHaveLength(0);

      // Missing single table: read check detects gap and re-runs full bootstrap to restore it.
      await client.execute('DROP TABLE family_settings');
      executeCalls.length = 0;
      executeMultipleCalls.length = 0;
      await ensureTenantSchema(wrappedClient);
      expect(executeCalls).toEqual([TENANT_SCHEMA_CHECK_SQL]);
      expect(executeMultipleCalls).toEqual([TENANT_SCHEMA_BOOTSTRAP_SQL]);

      const restoredTable = await client.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'family_settings'",
      );
      expect(restoredTable.rows).toHaveLength(1);

      // Next call returns to the read-only fast path with zero executeMultiple calls.
      executeCalls.length = 0;
      executeMultipleCalls.length = 0;
      await ensureTenantSchema(wrappedClient);
      expect(executeCalls).toEqual([TENANT_SCHEMA_CHECK_SQL]);
      expect(executeMultipleCalls).toHaveLength(0);

      // Missing single index: read check detects gap and re-runs full bootstrap to restore it.
      await client.execute('DROP INDEX lesson_progress_updated_at_idx');
      executeCalls.length = 0;
      executeMultipleCalls.length = 0;
      await ensureTenantSchema(wrappedClient);
      expect(executeCalls).toEqual([TENANT_SCHEMA_CHECK_SQL]);
      expect(executeMultipleCalls).toEqual([TENANT_SCHEMA_BOOTSTRAP_SQL]);

      const restoredIndex = await client.execute(
        "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'lesson_progress_updated_at_idx'",
      );
      expect(restoredIndex.rows).toHaveLength(1);

      // Mismatched sqlite_master type (index reported as table) must not skip bootstrap.
      const mismatchedClient = {
        execute: vi.fn(async () => ({
          rows: [
            { type: 'table', name: 'learner_profile' },
            { type: 'table', name: 'lesson_progress' },
            { type: 'table', name: 'child_profile' },
            { type: 'table', name: 'family_settings' },
            { type: 'table', name: 'lesson_progress_updated_at_idx' },
          ],
        })),
        executeMultiple: vi.fn(async () => undefined),
      } as unknown as Client;

      await ensureTenantSchema(mismatchedClient);
      expect(mismatchedClient.execute).toHaveBeenCalledTimes(1);
      expect(mismatchedClient.executeMultiple).toHaveBeenCalledTimes(1);
    } finally {
      client.close();
    }
  });

  it('bounds initializedDbs with LRU recency refresh and evicts the oldest entry when full', async () => {
    const { controlDb, driver } = await createIsolatedHarness();
    const userA = await seedUser(controlDb, { email: 'lru-a@example.com', name: 'LRU A' });
    const userB = await seedUser(controlDb, { email: 'lru-b@example.com', name: 'LRU B' });
    const userC = await seedUser(controlDb, { email: 'lru-c@example.com', name: 'LRU C' });

    const schemaCheckCounts = new Map<string, number>();
    const schemaBootstrapCounts = new Map<string, number>();
    const instrumentedClients = new WeakSet<Client>();
    const instrumentedDriver: TenantDbDriver = {
      ...driver,
      async connect(dbName: string, dbUrl?: string | null): Promise<Client> {
        const client = await driver.connect(dbName, dbUrl);
        if (!instrumentedClients.has(client)) {
          instrumentedClients.add(client);
          const originalExecute = client.execute.bind(client);
          client.execute = (async (...args: Parameters<Client['execute']>) => {
            if (readExecutedSql(args[0]) === TENANT_SCHEMA_CHECK_SQL) {
              schemaCheckCounts.set(dbName, (schemaCheckCounts.get(dbName) ?? 0) + 1);
            }
            return originalExecute(...args);
          }) as Client['execute'];
          const originalExecuteMultiple = client.executeMultiple.bind(client);
          client.executeMultiple = (async (...args: Parameters<Client['executeMultiple']>) => {
            schemaBootstrapCounts.set(dbName, (schemaBootstrapCounts.get(dbName) ?? 0) + 1);
            return originalExecuteMultiple(...args);
          }) as Client['executeMultiple'];
        }
        return client;
      },
    };

    const router = createTenantDbRouter({
      controlDb,
      driver: instrumentedDriver,
      maxInitializedDbs: 2,
    });

    const tenantA = await router.provisionTenantForUser(userA.id);
    const tenantB = await router.provisionTenantForUser(userB.id);
    expect(schemaCheckCounts.get(tenantA.dbName)).toBe(1);
    expect(schemaBootstrapCounts.get(tenantA.dbName)).toBe(1);
    expect(schemaCheckCounts.get(tenantB.dbName)).toBe(1);
    expect(schemaBootstrapCounts.get(tenantB.dbName)).toBe(1);

    // Refresh tenantA recency so tenantB becomes the least recently used entry.
    await router.getTenantDb(userA.id);
    expect(schemaCheckCounts.get(tenantA.dbName)).toBe(1);
    expect(schemaBootstrapCounts.get(tenantA.dbName)).toBe(1);

    const tenantC = await router.provisionTenantForUser(userC.id);
    expect(schemaCheckCounts.get(tenantC.dbName)).toBe(1);
    expect(schemaBootstrapCounts.get(tenantC.dbName)).toBe(1);

    // tenantA remains cached while evicted tenantB re-runs the read-only schema check
    // without re-executing the BEGIN IMMEDIATE bootstrap.
    await router.getTenantDb(userA.id);
    expect(schemaCheckCounts.get(tenantA.dbName)).toBe(1);
    expect(schemaBootstrapCounts.get(tenantA.dbName)).toBe(1);

    await router.getTenantDb(userB.id);
    expect(schemaCheckCounts.get(tenantB.dbName)).toBe(2);
    expect(schemaBootstrapCounts.get(tenantB.dbName)).toBe(1);
  });

  it('deduplicates concurrent in-flight provisioning and schema init without retaining rejected promises', async () => {
    const { controlDb, driver } = await createIsolatedHarness();
    const userA = await seedUser(controlDb, { email: 'dedup-a@example.com', name: 'Dedup A' });
    const userB = await seedUser(controlDb, { email: 'dedup-b@example.com', name: 'Dedup B' });

    let releaseProvision: (() => void) | undefined;
    const provisionGate = new Promise<void>((resolve) => {
      releaseProvision = resolve;
    });
    let provisionEntered: (() => void) | undefined;
    const waitProvisionEntered = new Promise<void>((resolve) => {
      provisionEntered = resolve;
    });

    let provisionCalls = 0;
    let connectCalls = 0;
    let schemaInitCalls = 0;
    const instrumentedClients = new WeakSet<Client>();

    const gatedDriver: TenantDbDriver = {
      ...driver,
      async provision(dbName: string) {
        provisionCalls += 1;
        provisionEntered?.();
        await provisionGate;
        return driver.provision(dbName);
      },
      async connect(dbName: string, dbUrl?: string | null) {
        connectCalls += 1;
        const client = await driver.connect(dbName, dbUrl);
        if (!instrumentedClients.has(client)) {
          instrumentedClients.add(client);
          const originalExecuteMultiple = client.executeMultiple.bind(client);
          client.executeMultiple = (async (...args: Parameters<Client['executeMultiple']>) => {
            schemaInitCalls += 1;
            return originalExecuteMultiple(...args);
          }) as Client['executeMultiple'];
        }
        return client;
      },
    };

    const dedupRouter = createTenantDbRouter({ controlDb, driver: gatedDriver });

    const p1 = dedupRouter.provisionTenantForUser(userA.id);
    await waitProvisionEntered;
    const p2 = dedupRouter.provisionTenantForUser(userA.id);
    const p3 = dedupRouter.getTenantDb(userA.id);

    releaseProvision?.();
    const [res1, res2, db3] = await Promise.all([p1, p2, p3]);

    expect(provisionCalls).toBe(1);
    expect(connectCalls).toBe(1);
    expect(schemaInitCalls).toBe(1);
    expect(res1.tenantId).toBe(res2.tenantId);
    expect(res1.dbName).toBe(res2.dbName);
    expect(db3).toBe(res1.db);

    // Pre-register userB in control DB, fail the first schema bootstrap, then verify retry succeeds.
    const tenantIdB = createEntityId('tenant');
    const dbNameB = toTenantDbName(tenantIdB);
    const provisionedB = await driver.provision(dbNameB);
    await controlDb.insert(userTenant).values({
      userId: userB.id,
      tenantId: tenantIdB,
      dbName: provisionedB.dbName,
      dbUrl: provisionedB.dbUrl,
      region: provisionedB.region,
      status: 'active',
    });

    let failNextInit = true;
    let flakyInitCalls = 0;
    let releaseFlakyInit: (() => void) | undefined;
    const flakyInitGate = new Promise<void>((resolve) => {
      releaseFlakyInit = resolve;
    });
    let flakyInitEntered: (() => void) | undefined;
    const waitFlakyInitEntered = new Promise<void>((resolve) => {
      flakyInitEntered = resolve;
    });
    const flakyClients = new WeakSet<Client>();

    const flakyDriver: TenantDbDriver = {
      ...driver,
      async connect(dbName: string, dbUrl?: string | null) {
        const client = await driver.connect(dbName, dbUrl);
        if (!flakyClients.has(client)) {
          flakyClients.add(client);
          const originalExecuteMultiple = client.executeMultiple.bind(client);
          client.executeMultiple = (async (...args: Parameters<Client['executeMultiple']>) => {
            flakyInitCalls += 1;
            if (failNextInit) {
              failNextInit = false;
              flakyInitEntered?.();
              await flakyInitGate;
              throw new Error('Transient tenant DDL error');
            }
            return originalExecuteMultiple(...args);
          }) as Client['executeMultiple'];
        }
        return client;
      },
    };

    const retryRouter = createTenantDbRouter({ controlDb, driver: flakyDriver });

    const failCall1 = retryRouter.getTenantDb(userB.id);
    await waitFlakyInitEntered;
    const failCall2 = retryRouter.getTenantDb(userB.id);
    releaseFlakyInit?.();

    const [settled1, settled2] = await Promise.allSettled([failCall1, failCall2]);
    expect(settled1.status).toBe('rejected');
    expect(settled2.status).toBe('rejected');
    expect(flakyInitCalls).toBe(1);

    const recoveredDb = await retryRouter.getTenantDb(userB.id);
    expect(flakyInitCalls).toBe(2);
    expect(await getLearnerProfile(recoveredDb, userB.id)).toBeNull();

    // Subsequent call uses the initializedDbs cache without running DDL again.
    await retryRouter.getTenantDb(userB.id);
    expect(flakyInitCalls).toBe(2);
  });

  it('evicts initializedDbs on dropTenantForUser and rejects concurrent getTenantDb racing with a drop', async () => {
    const { controlDb, driver } = await createIsolatedHarness();
    const doomed = await seedUser(controlDb, {
      email: 'evict-drop@example.com',
      name: 'Evict Drop',
    });

    let schemaInitCalls = 0;
    const instrumentedClients = new WeakSet<Client>();
    const instrumentedDriver: TenantDbDriver = {
      ...driver,
      async connect(dbName: string, dbUrl?: string | null) {
        const client = await driver.connect(dbName, dbUrl);
        if (!instrumentedClients.has(client)) {
          instrumentedClients.add(client);
          const originalExecuteMultiple = client.executeMultiple.bind(client);
          client.executeMultiple = (async (...args: Parameters<Client['executeMultiple']>) => {
            schemaInitCalls += 1;
            return originalExecuteMultiple(...args);
          }) as Client['executeMultiple'];
        }
        return client;
      },
    };

    const router = createTenantDbRouter({ controlDb, driver: instrumentedDriver });
    const provisioned = await router.provisionTenantForUser(doomed.id);
    expect(schemaInitCalls).toBe(1);

    await router.getTenantDb(doomed.id);
    expect(schemaInitCalls).toBe(1);

    expect(await router.dropTenantForUser(doomed.id)).toBe(true);

    // Re-activating the same dbName proves initializedDbs was evicted on drop.
    await controlDb
      .update(userTenant)
      .set({ status: 'active', deletedAt: null })
      .where(eq(userTenant.dbName, provisioned.dbName));

    await router.getTenantDb(doomed.id);
    expect(schemaInitCalls).toBe(2);

    // Gate driver.connect during a concurrent dropTenantForUser and verify the racing open
    // rejects without polluting initializedDbs or returning a zombie handle.
    const racingUser = await seedUser(controlDb, {
      email: 'race-drop@example.com',
      name: 'Race Drop',
    });
    const racingTenantId = createEntityId('tenant');
    const racingDbName = toTenantDbName(racingTenantId);
    const racingProvisioned = await driver.provision(racingDbName);
    await controlDb.insert(userTenant).values({
      userId: racingUser.id,
      tenantId: racingTenantId,
      dbName: racingProvisioned.dbName,
      dbUrl: racingProvisioned.dbUrl,
      region: racingProvisioned.region,
      status: 'active',
    });

    let gateNextConnect = true;
    let releaseConnect: (() => void) | undefined;
    const connectGate = new Promise<void>((resolve) => {
      releaseConnect = resolve;
    });
    let connectEntered: (() => void) | undefined;
    const waitConnectEntered = new Promise<void>((resolve) => {
      connectEntered = resolve;
    });
    let racingInitCalls = 0;
    const racingClients = new WeakSet<Client>();

    const racingDriver: TenantDbDriver = {
      ...driver,
      async connect(dbName: string, dbUrl?: string | null) {
        if (gateNextConnect && dbName === racingDbName) {
          gateNextConnect = false;
          connectEntered?.();
          await connectGate;
        }
        const client = await driver.connect(dbName, dbUrl);
        if (!racingClients.has(client)) {
          racingClients.add(client);
          const originalExecuteMultiple = client.executeMultiple.bind(client);
          client.executeMultiple = (async (...args: Parameters<Client['executeMultiple']>) => {
            racingInitCalls += 1;
            return originalExecuteMultiple(...args);
          }) as Client['executeMultiple'];
        }
        return client;
      },
    };

    const racingRouter = createTenantDbRouter({ controlDb, driver: racingDriver });

    const inFlightOpen = racingRouter.getTenantDb(racingUser.id);
    await waitConnectEntered;

    expect(await racingRouter.dropTenantForUser(racingUser.id)).toBe(true);
    releaseConnect?.();

    await expect(inFlightOpen).rejects.toThrow('Tenant database is not active for this user.');
    expect(racingInitCalls).toBe(0);

    // Re-activating confirms initializedDbs was never polluted by the racing open.
    await controlDb
      .update(userTenant)
      .set({ status: 'active', deletedAt: null })
      .where(eq(userTenant.dbName, racingDbName));
    await racingRouter.getTenantDb(racingUser.id);
    expect(racingInitCalls).toBe(1);
  });

  it('deduplicates concurrent and sequential per-request lookups, isolates users, skips failed promises, and honors evict/clear', async () => {
    const dbA = { label: 'tenant-a' } as unknown as TenantDb;
    const dbB = { label: 'tenant-b' } as unknown as TenantDb;
    const dbC = { label: 'tenant-c' } as unknown as TenantDb;

    let releaseA: (() => void) | undefined;
    const gateA = new Promise<void>((resolve) => {
      releaseA = resolve;
    });
    let failCOnce = true;

    const getTenantDb = vi.fn(async (userId: string): Promise<TenantDb> => {
      if (userId === 'usr_a') {
        await gateA;
        return dbA;
      }
      if (userId === 'usr_b') {
        return dbB;
      }
      if (userId === 'usr_c') {
        if (failCOnce) {
          failCOnce = false;
          throw new Error('Transient tenant lookup failure');
        }
        return dbC;
      }
      throw new Error(`Unexpected user: ${userId}`);
    });

    const cache = createRequestTenantDbCache({ getTenantDb });

    const concurrentA1 = cache.getTenantDb('usr_a');
    const concurrentA2 = cache.getTenantDb('usr_a');
    expect(getTenantDb).toHaveBeenCalledTimes(1);

    releaseA?.();
    const [resolvedA1, resolvedA2] = await Promise.all([concurrentA1, concurrentA2]);
    expect(resolvedA1).toBe(dbA);
    expect(resolvedA2).toBe(dbA);

    const sequentialA = await cache.getTenantDb('usr_a');
    expect(sequentialA).toBe(dbA);
    expect(getTenantDb).toHaveBeenCalledTimes(1);

    const resolvedB = await cache.getTenantDb('usr_b');
    expect(resolvedB).toBe(dbB);
    expect(resolvedB).not.toBe(resolvedA1);
    expect(await cache.getTenantDb('usr_a')).toBe(dbA);
    expect(getTenantDb).toHaveBeenCalledTimes(2);

    await expect(cache.getTenantDb('usr_c')).rejects.toThrow('Transient tenant lookup failure');
    const recoveredC = await cache.getTenantDb('usr_c');
    expect(recoveredC).toBe(dbC);
    expect(await cache.getTenantDb('usr_c')).toBe(dbC);
    expect(getTenantDb).toHaveBeenCalledTimes(4);

    cache.evict('usr_a');
    expect(await cache.getTenantDb('usr_b')).toBe(dbB);
    expect(getTenantDb).toHaveBeenCalledTimes(4);
    expect(await cache.getTenantDb('usr_a')).toBe(dbA);
    expect(getTenantDb).toHaveBeenCalledTimes(5);

    cache.clear();
    expect(await cache.getTenantDb('usr_a')).toBe(dbA);
    expect(await cache.getTenantDb('usr_b')).toBe(dbB);
    expect(getTenantDb).toHaveBeenCalledTimes(7);
  });

  it('disables cross-request in-flight Promise sharing on Turso drivers and resolves concurrent provisions cleanly', async () => {
    const tursoDriver = createTursoTenantDriver({
      org: 'studytree-org',
      group: 'default',
      apiToken: 'test-api-token',
      tenantAuthToken: 'test-tenant-token',
    });
    expect(tursoDriver.shareInFlightPromises).toBe(false);

    const { controlDb, driver } = await createIsolatedHarness();
    const userA = await seedUser(controlDb, {
      email: 'no-share@example.com',
      name: 'No Share User',
    });

    let releaseFirst: (() => void) | undefined;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let firstEntered: (() => void) | undefined;
    const waitFirstEntered = new Promise<void>((resolve) => {
      firstEntered = resolve;
    });

    let provisionCalls = 0;
    const droppedDbs: string[] = [];
    const isolatedDriver: TenantDbDriver = {
      ...driver,
      shareInFlightPromises: false,
      async provision(dbName: string) {
        provisionCalls += 1;
        if (provisionCalls === 1) {
          firstEntered?.();
          await firstGate;
        }
        return driver.provision(dbName);
      },
      async drop(dbName: string) {
        droppedDbs.push(dbName);
        return driver.drop(dbName);
      },
    };

    const router = createTenantDbRouter({ controlDb, driver: isolatedDriver });
    const p1 = router.provisionTenantForUser(userA.id);
    await waitFirstEntered;
    const p2 = router.provisionTenantForUser(userA.id);
    const res2 = await p2;
    releaseFirst?.();
    const res1 = await p1;

    expect(provisionCalls).toBe(2);
    expect(res1.dbName).toBe(res2.dbName);
    expect(res1.tenantId).toBe(res2.tenantId);
    expect(droppedDbs).toHaveLength(1);
    expect(droppedDbs[0]).not.toBe(res2.dbName);
  });

  it('rejects admin role grants and promotions when user_tenant status is deleting', async () => {
    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const admin = await seedUser(controlDb, {
      email: 'active-admin@example.com',
      name: 'Active Admin',
    });
    const deletingUser = await seedUser(controlDb, {
      email: 'deleting-user@example.com',
      name: 'Deleting User',
    });

    await promoteUserToAdminByEmail(controlDb, admin.email);
    await tenantRouter.provisionTenantForUser(deletingUser.id);
    await controlDb
      .update(userTenant)
      .set({ status: 'deleting' })
      .where(eq(userTenant.userId, deletingUser.id));

    const grantRes = await grantRole(controlDb, {
      targetUserId: deletingUser.id,
      role: 'admin',
      actorUserId: admin.id,
      actorLabel: admin.email,
    });
    expect(grantRes).toMatchObject({
      ok: false,
      code: 'ACCOUNT_DELETING',
    });

    const promoteRes = await promoteUserToAdminByEmail(controlDb, deletingUser.email);
    expect(promoteRes.ok).toBe(false);
    expect(await getUserRoles(controlDb, deletingUser.id)).toEqual([]);
  });
});

describe('Control DB user_profile, idempotent read-repair, and deferred tenant router split', () => {
  it('stores signup profile in Control DB, updates learnLayout without clobbering ageBand/terms, and repairs legacy tenant profiles without provisioning', async () => {
    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const newUser = await seedUser(controlDb, {
      email: 'new-control@example.com',
      name: 'New Control User',
    });
    const legacyUser = await seedUser(controlDb, {
      email: 'legacy-tenant@example.com',
      name: 'Legacy Tenant User',
    });
    const orphanLayoutUser = await seedUser(controlDb, {
      email: 'layout-only@example.com',
      name: 'Layout Only User',
    });

    const acceptedAt = new Date('2026-12-20T15:00:00.000Z');
    const saved = await upsertUserProfileOnSignup(controlDb, {
      userId: newUser.id,
      ageBand: '18_plus',
      termsAcceptedAt: acceptedAt,
    });
    expect(saved.ageBand).toBe('18_plus');
    expect(saved.learnLayout).toBe('default');
    expect(saved.termsAcceptedAt?.toISOString()).toBe(acceptedAt.toISOString());
    expect(saved.termsVersion).toBe(CURRENT_TERMS_VERSION);

    const updated = await updateUserLearnLayout(
      controlDb,
      newUser.id,
      'compact',
      new Date('2026-12-20T16:00:00.000Z'),
    );
    expect(updated.ageBand).toBe('18_plus');
    expect(updated.learnLayout).toBe('compact');
    expect(updated.termsAcceptedAt?.toISOString()).toBe(acceptedAt.toISOString());
    expect(updated.termsVersion).toBe(CURRENT_TERMS_VERSION);

    // Updating layout for a user with no user_profile inserts a row with fail-closed null ageBand.
    const layoutOnly = await updateUserLearnLayout(controlDb, orphanLayoutUser.id, 'browse');
    expect(layoutOnly.ageBand).toBeNull();
    expect(layoutOnly.learnLayout).toBe('browse');
    expect(layoutOnly.termsAcceptedAt).toBeNull();
    expect(layoutOnly.termsVersion).toBeNull();

    // getOrRepairUserProfile returns null for a user with neither Control profile nor tenant DB without provisioning.
    const emptyUser = await seedUser(controlDb, {
      email: 'empty-user@example.com',
      name: 'Empty User',
    });
    expect(await getOrRepairUserProfile(controlDb, tenantRouter, emptyUser.id)).toBeNull();
    expect(
      await controlDb.select().from(userTenant).where(eq(userTenant.userId, emptyUser.id)),
    ).toHaveLength(0);

    // Legacy user with tenant learner_profile only gets idempotently read-repaired into Control DB.
    const { db: legacyTenantDb } = await tenantRouter.provisionTenantForUser(legacyUser.id);
    await upsertLearnerProfile(legacyTenantDb, {
      userId: legacyUser.id,
      ageBand: '13_to_17',
      guardianConfirmed: false,
      learnLayout: 'compact',
    });
    expect(await getUserProfile(controlDb, legacyUser.id)).toBeNull();

    const repaired = await getOrRepairUserProfile(controlDb, tenantRouter, legacyUser.id);
    expect(repaired?.ageBand).toBe('13_to_17');
    expect(repaired?.learnLayout).toBe('compact');
    expect(repaired?.termsAcceptedAt).toBeNull();
    expect(repaired?.termsVersion).toBeNull();

    const storedAfterRepair = await getUserProfile(controlDb, legacyUser.id);
    expect(storedAfterRepair?.ageBand).toBe('13_to_17');
    expect(storedAfterRepair?.learnLayout).toBe('compact');

    // Read-repair failures log a sanitized warning and fail closed without leaking secrets.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const brokenRouter = {
      async getExistingTenantDb(): Promise<never> {
        throw new Error('libsql://secret-token-xyz@broken.turso.io failed');
      },
    };
    const failedRepair = await getOrRepairUserProfile(controlDb, brokenRouter, emptyUser.id);
    expect(failedRepair).toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('secret-token-xyz');
    warnSpy.mockRestore();
  });

  it('splits getExistingTenantDb (never provisions) from getOrProvisionTenantDb and manages negative per-request cache entries', async () => {
    const { controlDb, tenantRouter } = await createIsolatedHarness();
    const userA = await seedUser(controlDb, {
      email: 'deferred-a@example.com',
      name: 'Deferred A',
    });

    expect(await tenantRouter.getExistingTenantDb(userA.id)).toBeNull();
    expect(
      await controlDb.select().from(userTenant).where(eq(userTenant.userId, userA.id)),
    ).toHaveLength(0);

    const provisionedDb = await tenantRouter.getOrProvisionTenantDb(userA.id);
    expect(provisionedDb).toBeDefined();
    expect(await tenantRouter.getExistingTenantDb(userA.id)).not.toBeNull();

    await controlDb
      .update(userTenant)
      .set({ status: 'deleting' })
      .where(eq(userTenant.userId, userA.id));
    await expect(tenantRouter.getExistingTenantDb(userA.id)).rejects.toThrow(
      'Tenant database is not active for this user.',
    );

    // Request cache negative-caches null until getOrProvisionTenantDb or clearNegativeEntries runs.
    const dbMock = { label: 'provisioned-db' } as unknown as TenantDb;
    let existingCalls = 0;
    let failOnce = true;
    const cache = createRequestTenantDbCache({
      getExistingTenantDb: vi.fn(async (id: string) => {
        existingCalls += 1;
        if (id === 'usr_flaky' && failOnce) {
          failOnce = false;
          throw new Error('Transient read error');
        }
        return id === 'usr_exists' ? dbMock : null;
      }),
      getOrProvisionTenantDb: vi.fn(async () => dbMock),
    });

    expect(await cache.getExistingTenantDb('usr_none')).toBeNull();
    expect(await cache.getExistingTenantDb('usr_none')).toBeNull();
    expect(existingCalls).toBe(1);

    cache.clearNegativeEntries();
    expect(await cache.getExistingTenantDb('usr_none')).toBeNull();
    expect(existingCalls).toBe(2);

    // Calling getOrProvisionTenantDb replaces the negative cache entry with the active DB.
    const active = await cache.getOrProvisionTenantDb('usr_none');
    expect(active).toBe(dbMock);
    expect(await cache.getExistingTenantDb('usr_none')).toBe(dbMock);
    expect(existingCalls).toBe(2);

    // Non-null getExistingTenantDb result is promoted and survives clearNegativeEntries.
    expect(await cache.getExistingTenantDb('usr_exists')).toBe(dbMock);
    cache.clearNegativeEntries();
    expect(await cache.getExistingTenantDb('usr_exists')).toBe(dbMock);
    expect(await cache.getOrProvisionTenantDb('usr_exists')).toBe(dbMock);

    // Rejected getExistingTenantDb is never cached.
    await expect(cache.getExistingTenantDb('usr_flaky')).rejects.toThrow('Transient read error');
    expect(await cache.getExistingTenantDb('usr_flaky')).toBeNull();
  });

  it('enforces staging-only target safety in smoke-turso-ddl and verifies Control + Tenant DDL CRUD roundtrip', async () => {
    expect(validateStagingTarget({}).ok).toBe(false);
    expect(
      validateStagingTarget({
        TURSO_STAGING_DATABASE_URL: 'file:local.db',
        TURSO_STAGING_AUTH_TOKEN: 'tok',
      }).ok,
    ).toBe(false);
    expect(
      validateStagingTarget({
        TURSO_STAGING_DATABASE_URL: 'libsql://control-studytree.turso.io',
        TURSO_STAGING_AUTH_TOKEN: 'tok',
      }).ok,
    ).toBe(false);
    expect(
      validateStagingTarget({
        TURSO_STAGING_DATABASE_URL: 'libsql://studytree-staging.turso.io',
        TURSO_STAGING_AUTH_TOKEN: 'tok',
        DATABASE_URL: 'turso://studytree-staging.turso.io/',
      }).ok,
    ).toBe(false);
    expect(
      validateStagingTarget({
        TURSO_STAGING_DATABASE_URL: 'libsql://staging-prod-db.turso.io',
        TURSO_STAGING_AUTH_TOKEN: 'tok',
      }).ok,
    ).toBe(false);

    const valid = validateStagingTarget({
      TURSO_STAGING_DATABASE_URL: 'turso://studytree-staging-org.turso.io',
      TURSO_STAGING_AUTH_TOKEN: 'staging-token',
      DATABASE_URL: 'libsql://studytree-org.turso.io',
    });
    expect(valid).toEqual({
      ok: true,
      url: 'libsql://studytree-staging-org.turso.io',
      authToken: 'staging-token',
      hostname: 'studytree-staging-org.turso.io',
    });

    const smokeClient = createClient({ url: ':memory:' });
    try {
      const result = await runSmokeTursoDdl(smokeClient);
      expect(result.ok).toBe(true);
      expect(result.controlSchemaApplied).toBe(true);
      expect(result.tenantSchemaApplied).toBe(true);
      expect(result.roundtripVerified).toBe(true);
      expect(result.cleanedUp).toBe(true);
      expect(result.syntheticUserId.startsWith('smoke_ddl_')).toBe(true);

      const remaining = await smokeClient.execute({
        sql: 'SELECT id FROM user WHERE id = ?',
        args: [result.syntheticUserId],
      });
      expect(remaining.rows).toHaveLength(0);
    } finally {
      smokeClient.close();
    }
  });
});
