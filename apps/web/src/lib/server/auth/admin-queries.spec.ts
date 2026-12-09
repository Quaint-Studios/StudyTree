import { createClient } from '@libsql/client/node';
import { describe, expect, it } from 'vitest';
import { createEntityId } from '#lib/domain/ids/index.ts';
import {
  escapeLikePattern,
  parseAdminListParams,
  queryAdminAccounts,
  queryAdminAuditLog,
} from '#lib/server/auth/admin-queries.ts';
import { grantRole, revokeRole } from '#lib/server/auth/roles.ts';
import { createControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { user } from '#lib/server/db/control/schema.ts';

async function setupControlDb() {
  const client = createClient({ url: ':memory:' });
  await client.execute('PRAGMA foreign_keys = ON');
  await ensureControlSchema(client);
  return { client, db: createControlDb(client) };
}

describe('admin-queries (large-scale pagination, filters & SQL wildcard escaping)', () => {
  it('sanitizes URL params with allowlisted pageSize, safe clamping, and stripped control chars', () => {
    const params = parseAdminListParams(
      new URLSearchParams(
        'tab=audit&q=alex%0D%0A&role=bogus&auditRole=moderator&action=revoked&page=-5&pageSize=999',
      ),
    );

    expect(params).toEqual({
      tab: 'audit',
      q: 'alex',
      role: 'all',
      auditRole: 'moderator',
      action: 'revoked',
      page: 1,
      pageSize: 10,
    });
    expect(escapeLikePattern('100%_test\\path')).toBe('100\\%\\_test\\\\path');
  });

  it('paginates accounts accurately across 10/25 sizes, clamps out-of-range pages, and escapes LIKE wildcards', async () => {
    const { client, db } = await setupControlDb();
    try {
      const adminId = createEntityId('user');
      await db.insert(user).values({
        id: adminId,
        name: 'Alex Rivera',
        email: 'alex@studytree.example',
      });
      await grantRole(db, {
        targetUserId: adminId,
        role: 'learner',
        actorUserId: null,
        actorLabel: 'System seed',
      });
      await grantRole(db, {
        targetUserId: adminId,
        role: 'admin',
        actorUserId: null,
        actorLabel: 'System seed',
      });

      for (let i = 1; i <= 34; i += 1) {
        const uid = createEntityId('user');
        const specialName =
          i === 12 ? '100% Literal_User' : `Learner ${String(i).padStart(2, '0')}`;
        await db.insert(user).values({
          id: uid,
          name: specialName,
          email: `learner${i}@school.example`,
        });
        await grantRole(db, {
          targetUserId: uid,
          role: 'learner',
          actorUserId: null,
          actorLabel: 'Account signup',
        });
        if (i % 5 === 0) {
          await grantRole(db, {
            targetUserId: uid,
            role: 'reviewer',
            actorUserId: adminId,
            actorLabel: 'alex@studytree.example',
            reason: `Rotation #${i}`,
          });
        }
      }

      const page1 = await queryAdminAccounts(db, { q: '', role: 'all', page: 1, pageSize: 10 });
      expect(page1.totalCount).toBe(35);
      expect(page1.matchingCount).toBe(35);
      expect(page1.totalPages).toBe(4);
      expect(page1.items).toHaveLength(10);

      const clamped = await queryAdminAccounts(db, { q: '', role: 'all', page: 999, pageSize: 10 });
      expect(clamped.page).toBe(4);
      expect(clamped.items).toHaveLength(5);

      const page25 = await queryAdminAccounts(db, { q: '', role: 'all', page: 2, pageSize: 25 });
      expect(page25.totalPages).toBe(2);
      expect(page25.items).toHaveLength(10);

      const reviewers = await queryAdminAccounts(db, {
        q: '',
        role: 'reviewer',
        page: 1,
        pageSize: 10,
      });
      expect(reviewers.matchingCount).toBe(6);
      expect(reviewers.items.every((item) => item.roles.includes('reviewer'))).toBe(true);
      expect(reviewers.items[0].lastAuditActor).toBe('alex@studytree.example');

      const wildcardSearch = await queryAdminAccounts(db, {
        q: '100%',
        role: 'all',
        page: 1,
        pageSize: 10,
      });
      expect(wildcardSearch.matchingCount).toBe(1);
      expect(wildcardSearch.items[0].name).toBe('100% Literal_User');
    } finally {
      client.close();
    }
  });

  it('filters and paginates Audit History newest-first by action, elevated role, and reason search', async () => {
    const { client, db } = await setupControlDb();
    try {
      const adminId = createEntityId('user');
      const targetId = createEntityId('user');

      await db.insert(user).values([
        { id: adminId, name: 'Alex Rivera', email: 'alex@studytree.example' },
        { id: targetId, name: 'Jordan Patel', email: 'jordan@school.example' },
      ]);
      await grantRole(db, {
        targetUserId: adminId,
        role: 'admin',
        actorUserId: null,
        actorLabel: 'System seed',
      });
      await grantRole(db, {
        targetUserId: targetId,
        role: 'moderator',
        actorUserId: adminId,
        actorLabel: 'alex@studytree.example',
        reason: 'Q1 community onboarding',
      });
      await revokeRole(db, {
        targetUserId: targetId,
        role: 'moderator',
        actorUserId: adminId,
        actorLabel: 'alex@studytree.example',
        reason: 'Completed rotation',
      });

      const allAudit = await queryAdminAuditLog(db, {
        q: '',
        auditRole: 'all',
        action: 'all',
        page: 1,
        pageSize: 10,
      });
      expect(allAudit.totalCount).toBe(3);
      expect(allAudit.items[0].action).toBe('revoked');
      expect(allAudit.items[0].reason).toBe('Completed rotation');

      const revokedMods = await queryAdminAuditLog(db, {
        q: 'rotation',
        auditRole: 'moderator',
        action: 'revoked',
        page: 1,
        pageSize: 10,
      });
      expect(revokedMods.matchingCount).toBe(1);
      expect(revokedMods.items[0].targetEmail).toBe('jordan@school.example');
    } finally {
      client.close();
    }
  });
});
