import { createClient, type Client } from '@libsql/client/node';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import { createTenantDb, type TenantDb } from '#lib/server/db/tenant/router.ts';
import {
  listAllLessonProgress,
  listLessonProgress,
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
        lessonId: 'subitizing',
        completionTier: 'struggle',
        practiceMode: 'steady',
      },
      { now: t1 },
    );
    expect(first).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 1,
      bestTier: 'struggle',
      lastTier: 'struggle',
      lastMode: 'steady',
      lastCompletedAt: t1.toISOString(),
      updatedAt: t1.toISOString(),
    });

    const second = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'subitizing',
        completionTier: 'developing',
        practiceMode: 'flash',
      },
      { now: t2 },
    );
    expect(second).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'subitizing',
      status: 'completed',
      sessionsCompleted: 2,
      bestTier: 'developing',
      lastTier: 'developing',
      lastMode: 'flash',
      lastCompletedAt: t2.toISOString(),
      updatedAt: t2.toISOString(),
    });

    const third = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { now: t3 },
    );
    expect(third).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'subitizing',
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
        lessonId: 'subitizing',
        completionTier: 'struggle',
        practiceMode: 'steady',
      },
      { now: t4 },
    );
    expect(fourth).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'subitizing',
      status: 'mastered',
      sessionsCompleted: 4,
      bestTier: 'strong',
      lastTier: 'struggle',
      lastMode: 'steady',
      lastCompletedAt: t4.toISOString(),
      updatedAt: t4.toISOString(),
    });

    const fifth = await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'subitizing',
        completionTier: 'graduate',
        practiceMode: 'steady',
      },
      { now: t5 },
    );
    expect(fifth).toEqual({
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: 'subitizing',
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

  it('isolates profiles and returns deterministic profileId/lessonId order from listAllLessonProgress', async () => {
    const { tenantDb } = await createTenantHarness();
    const tSelf = new Date('2026-12-14T11:00:00.000Z');
    const tAlpha = new Date('2026-12-14T11:01:00.000Z');

    await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { profileId: 'self', now: tSelf },
    );

    await recordLessonCompletion(
      tenantDb,
      {
        lessonId: 'subitizing',
        completionTier: 'struggle',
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
      'alpha-profile:subitizing',
      'self:subitizing',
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

    for (const badProfileId of ['', '   ', ' self', 'self\0', 'a'.repeat(65)]) {
      await expect(
        recordLessonCompletion(
          tenantDb,
          {
            lessonId: 'subitizing',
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
          lessonId: 'subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        },
        { now: new Date('invalid-date') },
      ),
    ).rejects.toThrow('Invalid completion timestamp.');
  });
});
