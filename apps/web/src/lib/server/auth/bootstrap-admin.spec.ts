import { createClient, type Client } from '@libsql/client/node';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it } from 'vitest';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { SYSTEM_SEED_ACTOR_LABEL, getUserRoles, grantRole } from '#lib/server/auth/roles.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { roleAuditLog, user } from '#lib/server/db/control/schema.ts';
import { parseBootstrapArgs, runBootstrapAdmin } from '../../../../scripts/bootstrap-admin.ts';

const openClients: Client[] = [];

async function createIsolatedControlDb(): Promise<ControlDb> {
  const client = createClient({ url: ':memory:' });
  openClients.push(client);
  await ensureControlSchema(client);
  return createControlDb(client);
}

afterEach(() => {
  while (openClients.length > 0) {
    openClients.pop()?.close();
  }
});

describe('parseBootstrapArgs', () => {
  it('parses --email flag forms, -- separator, custom --reason, and ADMIN_BOOTSTRAP_EMAIL fallback', () => {
    expect(parseBootstrapArgs(['--email', 'Founder@StudyTree.ORG'], {})).toEqual({
      ok: true,
      email: 'founder@studytree.org',
      reason: 'Local CLI admin bootstrap',
    });

    const flagWithReason = parseBootstrapArgs(
      ['--', '--email=Admin@Example.com', '--reason', 'Initial production seed'],
      {},
    );
    expect(flagWithReason).toEqual({
      ok: true,
      email: 'admin@example.com',
      reason: 'Initial production seed',
    });

    const envFallback = parseBootstrapArgs([], {
      ADMIN_BOOTSTRAP_EMAIL: '  EnvAdmin@StudyTree.org  ',
    });
    expect(envFallback).toEqual({
      ok: true,
      email: 'envadmin@studytree.org',
      reason: 'Local CLI admin bootstrap',
    });

    expect(
      parseBootstrapArgs(['--email', 'cli@example.com', '--reason=CLI override'], {
        ADMIN_BOOTSTRAP_EMAIL: 'env@example.com',
      }),
    ).toEqual({
      ok: true,
      email: 'cli@example.com',
      reason: 'CLI override',
    });
  });

  it('rejects missing, malformed, control-char, oversized emails and unknown flags', () => {
    const invalidArgCases: ReadonlyArray<
      readonly [readonly string[], Readonly<Record<string, string | undefined>>]
    > = [
      [[], {}],
      [['--email'], {}],
      [['--email', '--reason', 'oops'], {}],
      [['--email', 'not-an-email'], {}],
      [['--email', '@missing-local.org'], {}],
      [['--email', 'user@nodot'], {}],
      [['--email', 'user@example.com\r\n'], {}],
      [['--email', `${'a'.repeat(245)}@example.com`], {}],
      [['--email', 'admin@example.com', '--reason'], {}],
      [['--promote', 'admin@example.com'], {}],
      [[], { ADMIN_BOOTSTRAP_EMAIL: 'invalid-email' }],
    ];

    for (const [argv, env] of invalidArgCases) {
      const parsed = parseBootstrapArgs(argv, env);
      expect(parsed.ok).toBe(false);
    }
  });
});

describe('runBootstrapAdmin', () => {
  it('fails cleanly with exitCode 1 for unknown users and invalid emails without writing audit rows', async () => {
    const db = await createIsolatedControlDb();

    const unknown = await runBootstrapAdmin({
      db,
      email: 'nobody@example.com',
    });
    expect(unknown).toMatchObject({
      ok: false,
      exitCode: 1,
      code: 'USER_NOT_FOUND',
    });

    const malformed = await runBootstrapAdmin({
      db,
      email: 'bad-email',
    });
    expect(malformed).toMatchObject({
      ok: false,
      exitCode: 1,
      code: 'INVALID_EMAIL',
    });

    const crlfEmail = await runBootstrapAdmin({
      db,
      email: 'admin@example.com\r\n',
    });
    expect(crlfEmail).toMatchObject({
      ok: false,
      exitCode: 1,
      code: 'INVALID_EMAIL',
    });

    expect(await db.select().from(roleAuditLog)).toHaveLength(0);
  });

  it('promotes an existing user case-insensitively with learner + admin and stays idempotent without duplicate audit rows', async () => {
    const db = await createIsolatedControlDb();
    const userId = createEntityId('user');
    await db.insert(user).values({
      id: userId,
      email: 'Founder@StudyTree.org',
      name: 'StudyTree Founder',
    });

    const firstRun = await runBootstrapAdmin({
      db,
      email: '  founder@studytree.org  ',
      reason: 'Initial founder bootstrap',
    });
    expect(firstRun).toMatchObject({
      ok: true,
      exitCode: 0,
      userId,
      email: 'Founder@StudyTree.org',
      grantedRoles: ['learner', 'admin'],
      roles: ['learner', 'admin'],
    });

    const secondRun = await runBootstrapAdmin({
      db,
      email: 'FOUNDER@STUDYTREE.ORG',
      reason: 'Repeated bootstrap run',
    });
    expect(secondRun).toMatchObject({
      ok: true,
      exitCode: 0,
      userId,
      grantedRoles: [],
      roles: ['learner', 'admin'],
    });

    const audits = await db
      .select()
      .from(roleAuditLog)
      .where(eq(roleAuditLog.targetUserId, userId));
    expect(audits).toHaveLength(2);
    expect(audits.map((row) => row.role)).toEqual(['learner', 'admin']);
    for (const audit of audits) {
      expect(audit.action).toBe('granted');
      expect(audit.actorUserId).toBeNull();
      expect(audit.actorLabel).toBe(SYSTEM_SEED_ACTOR_LABEL);
      expect(audit.reason).toBe('Initial founder bootstrap');
      expect(audit.piiScrubbed).toBe(false);
    }
    expect(await getUserRoles(db, userId)).toEqual(['learner', 'admin']);
  });

  it('grants only admin when the user already holds the baseline learner role', async () => {
    const db = await createIsolatedControlDb();
    const userId = createEntityId('user');
    await db.insert(user).values({
      id: userId,
      email: 'existing-learner@example.com',
      name: 'Existing Learner',
    });

    await grantRole(db, {
      targetUserId: userId,
      role: 'learner',
      actorUserId: null,
      actorLabel: 'System signup',
    });

    const promoted = await runBootstrapAdmin({
      db,
      email: 'existing-learner@example.com',
    });
    expect(promoted).toMatchObject({
      ok: true,
      exitCode: 0,
      grantedRoles: ['admin'],
      roles: ['learner', 'admin'],
    });

    const systemSeedAudits = (
      await db.select().from(roleAuditLog).where(eq(roleAuditLog.targetUserId, userId))
    ).filter((row) => row.actorLabel === SYSTEM_SEED_ACTOR_LABEL);
    expect(systemSeedAudits).toHaveLength(1);
    expect(systemSeedAudits[0].role).toBe('admin');
  });
});
