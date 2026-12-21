import { createClient, type Client } from '@libsql/client/node';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import { createTenantDb, type TenantDb } from '#lib/server/db/tenant/router.ts';
import { lessonProgress } from '#lib/server/db/tenant/schema.ts';
import {
  MAX_STORED_SESSIONS,
  claimGuestLessonProgress,
  listAllLessonProgress,
  listLessonProgress,
  mergeAndUpsertLessonProgressInTx,
  recordLessonCompletion,
} from '#lib/server/progress/store.ts';

interface TenantHarness {
  readonly client: Client;
  readonly tenantDb: TenantDb;
  close(): void;
}

const harnesses: TenantHarness[] = [];

async function createTenantHarness(): Promise<TenantHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureTenantSchema(client);
  const tenantDb = createTenantDb(client);
  const harness: TenantHarness = {
    client,
    tenantDb,
    close() {
      client.close();
    },
  };
  harnesses.push(harness);
  return harness;
}

async function seedRawProgressRow(
  client: Client,
  row: {
    profileId: string;
    lessonId: string;
    status: string;
    sessionsCompleted: number;
    bestTier: string;
    lastTier: string;
    lastMode: string;
    lastCompletedAt: Date;
    createdAt: Date;
    updatedAt: Date;
  },
): Promise<void> {
  await client.execute({
    sql: `INSERT INTO lesson_progress (
      profile_id, lesson_id, status, sessions_completed, best_tier, last_tier, last_mode,
      last_completed_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      row.profileId,
      row.lessonId,
      row.status,
      row.sessionsCompleted,
      row.bestTier,
      row.lastTier,
      row.lastMode,
      row.lastCompletedAt.getTime(),
      row.createdAt.getTime(),
      row.updatedAt.getTime(),
    ],
  });
}

afterEach(() => {
  while (harnesses.length > 0) {
    harnesses.pop()?.close();
  }
});

describe('tenant lesson_progress store', () => {
  it('records first completion, upgrades monotonically, and never downgrades bestTier or mastered status', async () => {
    const { tenantDb } = await createTenantHarness();
    const t1 = new Date('2026-12-14T10:00:00.000Z');
    const t2 = new Date('2026-12-14T10:05:00.000Z');
    const t3 = new Date('2026-12-14T10:10:00.000Z');
    const t4 = new Date('2026-12-14T10:15:00.000Z');
    const t5 = new Date('2026-12-14T10:20:00.000Z');

    const first = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'tricky',
        practiceMode: 'steady',
      },
      { now: t1 },
    );
    expect(first).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'tricky',
      lastTier: 'tricky',
      lastMode: 'steady',
      lastCompletedAt: t1.toISOString(),
      updatedAt: t1.toISOString(),
    });

    const second = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'growing',
        practiceMode: 'flash',
      },
      { now: t2 },
    );
    expect(second).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'growing',
      lastTier: 'growing',
      lastMode: 'flash',
      lastCompletedAt: t2.toISOString(),
      updatedAt: t2.toISOString(),
    });

    const third = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { now: t3 },
    );
    expect(third).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: 3,
      bestTier: 'strong',
      lastTier: 'strong',
      lastMode: 'flash',
      lastCompletedAt: t3.toISOString(),
      updatedAt: t3.toISOString(),
    });

    const fourth = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'tricky',
        practiceMode: 'steady',
      },
      { now: t4 },
    );
    expect(fourth).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: 4,
      bestTier: 'strong',
      lastTier: 'tricky',
      lastMode: 'steady',
      lastCompletedAt: t4.toISOString(),
      updatedAt: t4.toISOString(),
    });

    const fifth = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'graduate',
        practiceMode: 'steady',
      },
      { now: t5 },
    );
    expect(fifth).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: 5,
      bestTier: 'graduate',
      lastTier: 'graduate',
      lastMode: 'steady',
      lastCompletedAt: t5.toISOString(),
      updatedAt: t5.toISOString(),
    });

    const listed = await listLessonProgress(tenantDb);
    expect(listed).toEqual([fifth]);
  });

  it('normalizes legacy DB rows on reads and deterministically merges dual legacy + canonical rows', async () => {
    const { client, tenantDb } = await createTenantHarness();
    const tOld = new Date('2026-12-10T08:00:00.000Z');
    const tMid = new Date('2026-12-11T09:00:00.000Z');
    const tNew = new Date('2026-12-12T10:00:00.000Z');
    const tUpdated = new Date('2026-12-13T11:00:00.000Z');

    await seedRawProgressRow(client, {
      profileId: 'legacy-only',
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'developing',
      lastTier: 'struggle',
      lastMode: 'steady',
      lastCompletedAt: tOld,
      createdAt: tOld,
      updatedAt: tOld,
    });

    await seedRawProgressRow(client, {
      profileId: 'dual-canonical-newer',
      lessonId: 'subitizing',
      status: 'mastered',
      sessionsCompleted: 3,
      bestTier: 'strong',
      lastTier: 'struggle',
      lastMode: 'steady',
      lastCompletedAt: tOld,
      createdAt: tOld,
      updatedAt: tUpdated,
    });
    await seedRawProgressRow(client, {
      profileId: 'dual-canonical-newer',
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'growing',
      lastTier: 'growing',
      lastMode: 'flash',
      lastCompletedAt: tNew,
      createdAt: tMid,
      updatedAt: tNew,
    });

    await seedRawProgressRow(client, {
      profileId: 'dual-legacy-newer',
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'tricky',
      lastTier: 'tricky',
      lastMode: 'flash',
      lastCompletedAt: tOld,
      createdAt: tOld,
      updatedAt: tOld,
    });
    await seedRawProgressRow(client, {
      profileId: 'dual-legacy-newer',
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 4,
      bestTier: 'developing',
      lastTier: 'developing',
      lastMode: 'steady',
      lastCompletedAt: tNew,
      createdAt: tMid,
      updatedAt: tNew,
    });

    await seedRawProgressRow(client, {
      profileId: 'dual-equal-timestamp',
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'struggle',
      lastTier: 'struggle',
      lastMode: 'steady',
      lastCompletedAt: tMid,
      createdAt: tOld,
      updatedAt: tMid,
    });
    await seedRawProgressRow(client, {
      profileId: 'dual-equal-timestamp',
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'growing',
      lastTier: 'growing',
      lastMode: 'flash',
      lastCompletedAt: tMid,
      createdAt: tOld,
      updatedAt: tMid,
    });

    expect(await listLessonProgress(tenantDb, 'legacy-only')).toEqual([
      {
        profileId: 'legacy-only',
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 2,
        bestTier: 'growing',
        lastTier: 'tricky',
        lastMode: 'steady',
        lastCompletedAt: tOld.toISOString(),
        updatedAt: tOld.toISOString(),
      },
    ]);

    expect(await listLessonProgress(tenantDb, 'dual-canonical-newer')).toEqual([
      {
        profileId: 'dual-canonical-newer',
        lessonId: 'math-s1-01-subitizing',
        status: 'mastered',
        sessionsCompleted: 5,
        bestTier: 'strong',
        lastTier: 'growing',
        lastMode: 'flash',
        lastCompletedAt: tNew.toISOString(),
        updatedAt: tUpdated.toISOString(),
      },
    ]);

    expect(await listLessonProgress(tenantDb, 'dual-legacy-newer')).toEqual([
      {
        profileId: 'dual-legacy-newer',
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 5,
        bestTier: 'growing',
        lastTier: 'growing',
        lastMode: 'steady',
        lastCompletedAt: tNew.toISOString(),
        updatedAt: tNew.toISOString(),
      },
    ]);

    expect(await listLessonProgress(tenantDb, 'dual-equal-timestamp')).toEqual([
      {
        profileId: 'dual-equal-timestamp',
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 3,
        bestTier: 'growing',
        lastTier: 'growing',
        lastMode: 'flash',
        lastCompletedAt: tMid.toISOString(),
        updatedAt: tMid.toISOString(),
      },
    ]);

    const all = await listAllLessonProgress(tenantDb);
    expect(
      all.map((entry) => `${entry.profileId}:${entry.lessonId}:${entry.sessionsCompleted}`),
    ).toEqual([
      'dual-canonical-newer:math-s1-01-subitizing:5',
      'dual-equal-timestamp:math-s1-01-subitizing:3',
      'dual-legacy-newer:math-s1-01-subitizing:5',
      'legacy-only:math-s1-01-subitizing:2',
    ]);
  });

  it('atomically merges legacy-only and dual legacy+canonical rows on write and deletes only that profile legacy row', async () => {
    const { client, tenantDb } = await createTenantHarness();
    const t0 = new Date('2026-12-10T08:00:00.000Z');
    const t1 = new Date('2026-12-11T08:00:00.000Z');
    const t2 = new Date('2026-12-12T08:00:00.000Z');
    const t3 = new Date('2026-12-13T08:00:00.000Z');

    await seedRawProgressRow(client, {
      profileId: 'self',
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'developing',
      lastTier: 'struggle',
      lastMode: 'steady',
      lastCompletedAt: t0,
      createdAt: t0,
      updatedAt: t0,
    });

    await seedRawProgressRow(client, {
      profileId: 'chd_sibling',
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 4,
      bestTier: 'developing',
      lastTier: 'struggle',
      lastMode: 'steady',
      lastCompletedAt: t0,
      createdAt: t0,
      updatedAt: t0,
    });

    await seedRawProgressRow(client, {
      profileId: 'chd_dual',
      lessonId: 'subitizing',
      status: 'mastered',
      sessionsCompleted: 3,
      bestTier: 'strong',
      lastTier: 'developing',
      lastMode: 'steady',
      lastCompletedAt: t0,
      createdAt: t0,
      updatedAt: t0,
    });
    await seedRawProgressRow(client, {
      profileId: 'chd_dual',
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'growing',
      lastTier: 'tricky',
      lastMode: 'flash',
      lastCompletedAt: t1,
      createdAt: t1,
      updatedAt: t1,
    });

    const selfMerged = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'tricky',
        practiceMode: 'steady',
      },
      { profileId: 'self', now: t2 },
    );
    expect(selfMerged).toEqual({
      profileId: 'self',
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 3,
      bestTier: 'growing',
      lastTier: 'tricky',
      lastMode: 'steady',
      lastCompletedAt: t2.toISOString(),
      updatedAt: t2.toISOString(),
    });

    const dualMerged = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'subitizing',
        completionTier: 'developing' as never,
        practiceMode: 'flash',
      },
      { profileId: 'chd_dual', now: t3 },
    );
    expect(dualMerged).toEqual({
      profileId: 'chd_dual',
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: 6,
      bestTier: 'strong',
      lastTier: 'growing',
      lastMode: 'flash',
      lastCompletedAt: t3.toISOString(),
      updatedAt: t3.toISOString(),
    });

    const rawRows = await tenantDb.select().from(lessonProgress);
    const rawKeys = rawRows.map((row) => `${row.profileId}:${row.lessonId}`).sort();
    expect(rawKeys).toEqual([
      'chd_dual:math-s1-01-subitizing',
      'chd_sibling:subitizing',
      'self:math-s1-01-subitizing',
    ]);

    const siblingRead = await listLessonProgress(tenantDb, 'chd_sibling');
    expect(siblingRead).toEqual([
      {
        profileId: 'chd_sibling',
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 4,
        bestTier: 'growing',
        lastTier: 'tricky',
        lastMode: 'steady',
        lastCompletedAt: t0.toISOString(),
        updatedAt: t0.toISOString(),
      },
    ]);
  });

  it('isolates profiles and returns deterministic profileId/lessonId order from listAllLessonProgress', async () => {
    const { tenantDb } = await createTenantHarness();
    const tSelf = new Date('2026-12-14T11:00:00.000Z');
    const tAlpha = new Date('2026-12-14T11:01:00.000Z');

    await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { profileId: 'self', now: tSelf },
    );

    await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'tricky',
        practiceMode: 'steady',
      },
      { profileId: 'alpha-profile', now: tAlpha },
    );

    const selfOnly = await listLessonProgress(tenantDb, 'self');
    expect(selfOnly).toHaveLength(1);
    expect(selfOnly[0]?.profileId).toBe('self');
    expect(selfOnly[0]?.status).toBe('mastered');

    const alphaOnly = await listLessonProgress(tenantDb, 'alpha-profile');
    expect(alphaOnly).toHaveLength(1);
    expect(alphaOnly[0]?.profileId).toBe('alpha-profile');
    expect(alphaOnly[0]?.status).toBe('completed');

    const all = await listAllLessonProgress(tenantDb);
    expect(all.map((entry) => `${entry.profileId}:${entry.lessonId}`)).toEqual([
      'alpha-profile:math-s1-01-subitizing',
      'self:math-s1-01-subitizing',
    ]);
  });

  it('rejects invalid lesson IDs, profile IDs, and timestamps at the store boundary', async () => {
    const { tenantDb } = await createTenantHarness();

    await expect(
      recordLessonCompletion(tenantDb, {
        lessonId: 'counting-one-to-one',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
    ).rejects.toThrow('Invalid lesson identifier.');

    await expect(
      recordLessonCompletion(tenantDb, {
        lessonId: 'math-s1-02-counting-one-to-one',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
    ).rejects.toThrow('Invalid lesson identifier.');

    for (const badProfileId of [
      '',
      '   ',
      ' self',
      'self ',
      'self\0',
      'self\n',
      'self\x7f',
      'a'.repeat(65),
      null as unknown as string,
      123 as unknown as string,
    ]) {
      await expect(listLessonProgress(tenantDb, badProfileId)).rejects.toThrow(
        'Invalid progress profile identifier.',
      );
      await expect(
        recordLessonCompletion(
          tenantDb,
          {
            lessonId: 'math-s1-01-subitizing',
            completionTier: 'strong',
            practiceMode: 'flash',
          },
          { profileId: badProfileId },
        ),
      ).rejects.toThrow('Invalid progress profile identifier.');
    }

    await expect(
      recordLessonCompletion(
        tenantDb,
        {
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        },
        { now: new Date('invalid-date') },
      ),
    ).rejects.toThrow('Invalid completion timestamp.');
  });

  it('normalizes corrupt stored progress rows safely on read and heals them on the next write', async () => {
    const { client, tenantDb } = await createTenantHarness();
    const tCorrupt = new Date('2026-12-10T08:00:00.000Z');
    const tHeal = new Date('2026-12-14T15:00:00.000Z');

    await seedRawProgressRow(client, {
      profileId: 'corrupt-unknowns',
      lessonId: 'math-s1-01-subitizing',
      status: 'bogus-status',
      sessionsCompleted: -1,
      bestTier: 'unknown',
      lastTier: 'toString',
      lastMode: 'bogus',
      lastCompletedAt: tCorrupt,
      createdAt: tCorrupt,
      updatedAt: tCorrupt,
    });

    await seedRawProgressRow(client, {
      profileId: 'corrupt-inverted',
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'tricky',
      lastTier: 'strong',
      lastMode: 'steady',
      lastCompletedAt: tCorrupt,
      createdAt: tCorrupt,
      updatedAt: tCorrupt,
    });

    expect(await listLessonProgress(tenantDb, 'corrupt-unknowns')).toEqual([
      {
        profileId: 'corrupt-unknowns',
        lessonId: 'math-s1-01-subitizing',
        status: 'completed',
        sessionsCompleted: 0,
        bestTier: 'tricky',
        lastTier: 'tricky',
        lastMode: 'flash',
        lastCompletedAt: tCorrupt.toISOString(),
        updatedAt: tCorrupt.toISOString(),
      },
    ]);

    expect(await listLessonProgress(tenantDb, 'corrupt-inverted')).toEqual([
      {
        profileId: 'corrupt-inverted',
        lessonId: 'math-s1-01-subitizing',
        status: 'mastered',
        sessionsCompleted: 2,
        bestTier: 'strong',
        lastTier: 'strong',
        lastMode: 'steady',
        lastCompletedAt: tCorrupt.toISOString(),
        updatedAt: tCorrupt.toISOString(),
      },
    ]);

    const healedUnknowns = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'growing',
        practiceMode: 'steady',
      },
      { profileId: 'corrupt-unknowns', now: tHeal },
    );
    expect(healedUnknowns).toEqual({
      profileId: 'corrupt-unknowns',
      lessonId: 'math-s1-01-subitizing',
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'growing',
      lastTier: 'growing',
      lastMode: 'steady',
      lastCompletedAt: tHeal.toISOString(),
      updatedAt: tHeal.toISOString(),
    });

    const healedInverted = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'growing',
        practiceMode: 'flash',
      },
      { profileId: 'corrupt-inverted', now: tHeal },
    );
    expect(healedInverted).toEqual({
      profileId: 'corrupt-inverted',
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: 3,
      bestTier: 'strong',
      lastTier: 'growing',
      lastMode: 'flash',
      lastCompletedAt: tHeal.toISOString(),
      updatedAt: tHeal.toISOString(),
    });

    const storedRows = await tenantDb.select().from(lessonProgress);
    const byProfile = new Map(storedRows.map((row) => [row.profileId, row]));
    expect(byProfile.get('corrupt-unknowns')).toMatchObject({
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'growing',
      lastTier: 'growing',
      lastMode: 'steady',
    });
    expect(byProfile.get('corrupt-inverted')).toMatchObject({
      status: 'mastered',
      sessionsCompleted: 3,
      bestTier: 'strong',
      lastTier: 'growing',
      lastMode: 'flash',
    });
  });

  it('claims guest progress atomically, merges monotonically without downgrading bestTier, preserves createdAt, and cleans legacy aliases', async () => {
    const { client, tenantDb } = await createTenantHarness();
    const tOld = new Date('2026-12-10T08:00:00.000Z');
    const tClaim = new Date('2026-12-18T09:00:00.000Z');

    await seedRawProgressRow(client, {
      profileId: 'self',
      lessonId: 'subitizing',
      status: 'mastered',
      sessionsCompleted: 3,
      bestTier: 'strong',
      lastTier: 'strong',
      lastMode: 'flash',
      lastCompletedAt: tOld,
      createdAt: tOld,
      updatedAt: tOld,
    });

    await seedRawProgressRow(client, {
      profileId: 'chd_other',
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'growing',
      lastTier: 'growing',
      lastMode: 'steady',
      lastCompletedAt: tOld,
      createdAt: tOld,
      updatedAt: tOld,
    });

    const claimed = await claimGuestLessonProgress(
      tenantDb,
      [
        {
          lessonId: 'subitizing',
          bestTier: 'tricky',
          lastTier: 'tricky',
          lastMode: 'steady',
          sessionsCompleted: 2,
        },
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'growing',
          lastTier: 'growing',
          lastMode: 'steady',
          sessionsCompleted: 4,
        },
      ],
      { profileId: 'self', now: tClaim },
    );

    expect(claimed).toEqual([
      {
        profileId: 'self',
        lessonId: 'math-s1-01-subitizing',
        status: 'mastered',
        sessionsCompleted: 9,
        bestTier: 'strong',
        lastTier: 'growing',
        lastMode: 'steady',
        lastCompletedAt: tClaim.toISOString(),
        updatedAt: tClaim.toISOString(),
      },
    ]);

    const rawRows = await tenantDb.select().from(lessonProgress);
    const byKey = new Map(rawRows.map((row) => [`${row.profileId}:${row.lessonId}`, row]));
    expect([...byKey.keys()].sort()).toEqual([
      'chd_other:subitizing',
      'self:math-s1-01-subitizing',
    ]);
    expect(byKey.get('self:math-s1-01-subitizing')?.createdAt.getTime()).toBe(tOld.getTime());
  });

  it('rejects empty, invalid, or out-of-range claimGuestLessonProgress inputs cleanly', async () => {
    const { tenantDb } = await createTenantHarness();

    await expect(claimGuestLessonProgress(tenantDb, [])).rejects.toThrow(
      'Invalid guest progress entries.',
    );

    await expect(
      claimGuestLessonProgress(tenantDb, [
        {
          lessonId: 'unknown-lesson',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ]),
    ).rejects.toThrow('Invalid lesson identifier.');

    await expect(
      claimGuestLessonProgress(tenantDb, [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 0,
        },
      ]),
    ).rejects.toThrow('Invalid completed session count.');

    await expect(
      claimGuestLessonProgress(
        tenantDb,
        [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
          },
        ],
        { profileId: ' bad ' },
      ),
    ).rejects.toThrow('Invalid progress profile identifier.');
  });

  it('clamps summed sessionsCompleted at MAX_STORED_SESSIONS without integer overflow', async () => {
    const { client, tenantDb } = await createTenantHarness();
    const t0 = new Date('2026-12-10T08:00:00.000Z');
    const t1 = new Date('2026-12-18T10:00:00.000Z');
    const t2 = new Date('2026-12-18T10:05:00.000Z');

    await seedRawProgressRow(client, {
      profileId: 'self',
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: MAX_STORED_SESSIONS - 1,
      bestTier: 'strong',
      lastTier: 'strong',
      lastMode: 'flash',
      lastCompletedAt: t0,
      createdAt: t0,
      updatedAt: t0,
    });

    const claimed = await claimGuestLessonProgress(
      tenantDb,
      [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 50,
        },
      ],
      { profileId: 'self', now: t1 },
    );
    expect(claimed[0]?.sessionsCompleted).toBe(MAX_STORED_SESSIONS);

    const recorded = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { profileId: 'self', now: t2 },
    );
    expect(recorded.sessionsCompleted).toBe(MAX_STORED_SESSIONS);
  });

  it('batches multi-lesson reads, monotonic merges, and legacy alias cleanup inside mergeAndUpsertLessonProgressInTx', async () => {
    const { client, tenantDb } = await createTenantHarness();
    const tOld = new Date('2026-12-10T08:00:00.000Z');
    const tBatch = new Date('2026-12-19T12:00:00.000Z');

    await seedRawProgressRow(client, {
      profileId: 'self',
      lessonId: 'subitizing',
      status: 'mastered',
      sessionsCompleted: 2,
      bestTier: 'strong',
      lastTier: 'strong',
      lastMode: 'flash',
      lastCompletedAt: tOld,
      createdAt: tOld,
      updatedAt: tOld,
    });

    await seedRawProgressRow(client, {
      profileId: 'self',
      lessonId: 'math-s1-02-sample-lesson',
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'tricky',
      lastTier: 'tricky',
      lastMode: 'guided',
      lastCompletedAt: tOld,
      createdAt: tOld,
      updatedAt: tOld,
    });

    const summaries = await tenantDb.transaction((tx) =>
      mergeAndUpsertLessonProgressInTx(
        tx,
        'self',
        [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'growing',
            lastTier: 'growing',
            lastMode: 'standard',
            sessionsDelta: 3,
          },
          {
            lessonId: 'math-s1-02-sample-lesson',
            bestTier: 'graduate',
            lastTier: 'graduate',
            lastMode: 'guided',
            sessionsDelta: 2,
          },
        ],
        tBatch,
      ),
    );

    expect(summaries).toEqual([
      {
        profileId: 'self',
        lessonId: 'math-s1-01-subitizing',
        status: 'mastered',
        sessionsCompleted: 5,
        bestTier: 'strong',
        lastTier: 'growing',
        lastMode: 'standard',
        lastCompletedAt: tBatch.toISOString(),
        updatedAt: tBatch.toISOString(),
      },
      {
        profileId: 'self',
        lessonId: 'math-s1-02-sample-lesson',
        status: 'mastered',
        sessionsCompleted: 3,
        bestTier: 'graduate',
        lastTier: 'graduate',
        lastMode: 'guided',
        lastCompletedAt: tBatch.toISOString(),
        updatedAt: tBatch.toISOString(),
      },
    ]);

    const rawRows = await tenantDb.select().from(lessonProgress);
    const byLesson = new Map(rawRows.map((row) => [row.lessonId, row]));
    expect([...byLesson.keys()].sort()).toEqual([
      'math-s1-01-subitizing',
      'math-s1-02-sample-lesson',
    ]);
    expect(byLesson.get('math-s1-01-subitizing')?.createdAt.getTime()).toBe(tOld.getTime());
    expect(byLesson.get('math-s1-02-sample-lesson')?.createdAt.getTime()).toBe(tOld.getTime());

    const empty = await tenantDb.transaction((tx) =>
      mergeAndUpsertLessonProgressInTx(tx, 'self', [], tBatch),
    );
    expect(empty).toEqual([]);
  });
});
