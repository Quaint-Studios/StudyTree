import { eq } from 'drizzle-orm';
import {
  isAgeBand,
  isLearnLayout,
  type AgeBand,
  type LearnLayout,
} from '#lib/domain/auth/index.ts';
import type { TenantDb } from '#lib/server/db/tenant/router.ts';
import { learnerProfile, type LearnerProfileRow } from '#lib/server/db/tenant/schema.ts';

export interface UpsertLearnerProfileInput {
  readonly userId: string;
  readonly ageBand: AgeBand;
  readonly guardianConfirmed?: boolean;
  readonly learnLayout?: LearnLayout;
}

export async function getLearnerProfile(
  tenantDb: TenantDb,
  userId: string,
): Promise<LearnerProfileRow | null> {
  const [row] = await tenantDb
    .select()
    .from(learnerProfile)
    .where(eq(learnerProfile.userId, userId))
    .limit(1);
  return row ?? null;
}

export async function upsertLearnerProfile(
  tenantDb: TenantDb,
  input: UpsertLearnerProfileInput,
): Promise<LearnerProfileRow> {
  if (!isAgeBand(input.ageBand)) {
    throw new Error('Invalid age band.');
  }

  const learnLayout: LearnLayout = input.learnLayout ?? 'default';
  if (!isLearnLayout(learnLayout)) {
    throw new Error('Invalid learn layout.');
  }

  const guardianConfirmed = Boolean(input.guardianConfirmed);

  const [row] = await tenantDb
    .insert(learnerProfile)
    .values({
      userId: input.userId,
      ageBand: input.ageBand,
      guardianConfirmed,
      learnLayout,
    })
    .onConflictDoUpdate({
      target: learnerProfile.userId,
      set: {
        ageBand: input.ageBand,
        guardianConfirmed,
        learnLayout,
        updatedAt: new Date(),
      },
    })
    .returning();

  if (!row) {
    throw new Error('Failed to upsert learner profile.');
  }

  return row;
}

/**
 * Updates only the stored learn layout on an existing learner profile row.
 * Never inserts a synthetic row when the learner profile is missing.
 */
export async function updateLearnerLayout(
  tenantDb: TenantDb,
  userId: string,
  learnLayout: LearnLayout,
): Promise<LearnerProfileRow | null> {
  if (!isLearnLayout(learnLayout)) {
    throw new Error('Invalid learn layout.');
  }

  const [row] = await tenantDb
    .update(learnerProfile)
    .set({
      learnLayout,
      updatedAt: new Date(),
    })
    .where(eq(learnerProfile.userId, userId))
    .returning();

  return row ?? null;
}
