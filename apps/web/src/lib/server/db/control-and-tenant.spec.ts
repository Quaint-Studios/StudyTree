import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient, type Client } from '@libsql/client/node';
import { desc, eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEntityId, isEntityId, toTenantDbName } from '#lib/domain/ids/index.ts';
import { generateBetterAuthId } from '#lib/server/auth/index.ts';
import { getLearnerProfile, upsertLearnerProfile } from '#lib/server/auth/profile.ts';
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
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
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
  createTenantDb,
  createTenantDbRouter,
  createTursoTenantDriver,
  type TenantDbDriver,
} from '#lib/server/db/tenant/router.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';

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

    await controlDb.insert(verification).values({
      id: createEntityId('verification'),
      identifier: adminA.email,
      value: 'reset-token-secret',
      expiresAt: new Date(Date.now() + 3_600_000),
    });

    const erased = await eraseUserAccount(controlDb, tenantRouter, adminA.id);
    expect(erased).toEqual({ ok: true, userId: adminA.id, tenantDropped: true });

    expect(await controlDb.select().from(user).where(eq(user.id, adminA.id))).toHaveLength(0);
    expect(
      await controlDb.select().from(verification).where(eq(verification.identifier, adminA.email)),
    ).toHaveLength(0);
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
      await upsertLearnerProfile(createTenantDb(client1), {
        userId,
        ageBand: '13_to_17',
        guardianConfirmed: true,
        learnLayout: 'compact',
      });
      driver1.close?.(dbName);

      const client2 = await driver2.connect(dbName);
      const persisted = await getLearnerProfile(createTenantDb(client2), userId);
      expect(persisted?.userId).toBe(userId);
      expect(persisted?.learnLayout).toBe('compact');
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
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'learner_profile'",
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
