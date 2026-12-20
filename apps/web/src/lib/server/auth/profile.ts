import { and, eq, isNull } from 'drizzle-orm';
import {
  isAgeBand,
  isLearnLayout,
  type AgeBand,
  type LearnLayout,
} from '#lib/domain/auth/index.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import { userProfile, type UserProfileRow } from '#lib/server/db/control/schema.ts';
import type { TenantDb, TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { learnerProfile, type LearnerProfileRow } from '#lib/server/db/tenant/schema.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

export const CURRENT_TERMS_VERSION = '2026-12-20';

const MAX_TERMS_VERSION_LENGTH = 64;

export interface ControlUserProfile {
  readonly userId: string;
  readonly ageBand: AgeBand | null;
  readonly learnLayout: LearnLayout;
  readonly termsAcceptedAt: Date | null;
  readonly termsVersion: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface UpsertUserProfileOnSignupInput {
  readonly userId: string;
  readonly ageBand: AgeBand;
  readonly learnLayout?: LearnLayout;
  readonly termsAcceptedAt: Date;
  readonly termsVersion?: string;
  readonly now?: Date;
}

export interface UpsertLearnerProfileInput {
  readonly userId: string;
  readonly ageBand: AgeBand;
  readonly guardianConfirmed?: boolean;
  readonly learnLayout?: LearnLayout;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function assertValidTimestamp(value: Date, label: string): Date {
  const ms = value instanceof Date ? value.getTime() : Number.NaN;
  if (!Number.isFinite(ms)) {
    throw new Error(`Invalid ${label}.`);
  }
  return new Date(Math.trunc(ms));
}

function normalizeUserProfileRow(row: UserProfileRow): ControlUserProfile {
  return {
    userId: row.userId,
    ageBand: isAgeBand(row.ageBand) ? row.ageBand : null,
    learnLayout: isLearnLayout(row.learnLayout) ? row.learnLayout : 'default',
    termsAcceptedAt: row.termsAcceptedAt ?? null,
    termsVersion: row.termsVersion ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Reads a user's Control Plane profile row with fail-closed age-band validation.
 */
export async function getUserProfile(
  controlDb: ControlDb,
  userId: string,
): Promise<ControlUserProfile | null> {
  const [row] = await controlDb
    .select()
    .from(userProfile)
    .where(eq(userProfile.userId, userId))
    .limit(1);
  return row ? normalizeUserProfileRow(row) : null;
}

/**
 * Idempotently backfills a Control Plane user_profile row from a legacy tenant
 * learner_profile row without overwriting an already-populated age band or layout.
 */
export async function backfillUserProfileFromLegacy(
  controlDb: ControlDb,
  userId: string,
  legacy: LearnerProfileRow,
): Promise<ControlUserProfile> {
  const safeAgeBand: AgeBand | null = isAgeBand(legacy.ageBand) ? legacy.ageBand : null;
  const safeLearnLayout: LearnLayout = isLearnLayout(legacy.learnLayout)
    ? legacy.learnLayout
    : 'default';

  await controlDb
    .insert(userProfile)
    .values({
      userId,
      ageBand: safeAgeBand,
      learnLayout: safeLearnLayout,
      termsAcceptedAt: null,
      termsVersion: null,
      createdAt: legacy.createdAt,
      updatedAt: legacy.updatedAt,
    })
    .onConflictDoNothing({ target: userProfile.userId });

  if (safeAgeBand !== null) {
    await controlDb
      .update(userProfile)
      .set({ ageBand: safeAgeBand })
      .where(and(eq(userProfile.userId, userId), isNull(userProfile.ageBand)));
  }

  const stored = await getUserProfile(controlDb, userId);
  if (stored) {
    return stored;
  }

  return {
    userId,
    ageBand: safeAgeBand,
    learnLayout: safeLearnLayout,
    termsAcceptedAt: null,
    termsVersion: null,
    createdAt: legacy.createdAt,
    updatedAt: legacy.updatedAt,
  };
}

/**
 * Reads the Control Plane user_profile row and performs idempotent read-repair from
 * an existing legacy tenant DB when needed, without ever provisioning a new tenant DB.
 */
export async function getOrRepairUserProfile(
  controlDb: ControlDb,
  tenantRouter: Pick<TenantDbRouter, 'getExistingTenantDb'>,
  userId: string,
): Promise<ControlUserProfile | null> {
  const existing = await getUserProfile(controlDb, userId);
  if (existing && (existing.ageBand !== null || existing.termsAcceptedAt !== null)) {
    return existing;
  }

  try {
    const tenantDb = await tenantRouter.getExistingTenantDb(userId);
    if (!tenantDb) {
      return existing;
    }

    const legacy = await getLearnerProfile(tenantDb, userId);
    if (!legacy) {
      return existing;
    }

    return await backfillUserProfileFromLegacy(controlDb, userId, legacy);
  } catch (err) {
    console.warn(
      '[UserProfile] Failed read-repair from existing tenant profile:',
      sanitizeErrorForLog(err),
    );
    return existing;
  }
}

/**
 * Persists age band, layout preference, and Terms acceptance metadata in Control DB at signup.
 */
export async function upsertUserProfileOnSignup(
  controlDb: ControlDb,
  input: UpsertUserProfileOnSignupInput,
): Promise<ControlUserProfile> {
  if (!isAgeBand(input.ageBand)) {
    throw new Error('Invalid age band.');
  }

  const learnLayout: LearnLayout = input.learnLayout ?? 'default';
  if (!isLearnLayout(learnLayout)) {
    throw new Error('Invalid learn layout.');
  }

  const termsAcceptedAt = assertValidTimestamp(input.termsAcceptedAt, 'terms acceptance timestamp');
  const termsVersion = (input.termsVersion ?? CURRENT_TERMS_VERSION).trim();
  if (
    termsVersion.length === 0 ||
    termsVersion.length > MAX_TERMS_VERSION_LENGTH ||
    hasControlChars(termsVersion)
  ) {
    throw new Error('Invalid terms version.');
  }

  const timestamp = assertValidTimestamp(input.now ?? termsAcceptedAt, 'timestamp');

  const [row] = await controlDb
    .insert(userProfile)
    .values({
      userId: input.userId,
      ageBand: input.ageBand,
      learnLayout,
      termsAcceptedAt,
      termsVersion,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .onConflictDoUpdate({
      target: userProfile.userId,
      set: {
        ageBand: input.ageBand,
        learnLayout,
        termsAcceptedAt,
        termsVersion,
        updatedAt: timestamp,
      },
    })
    .returning();

  if (!row) {
    throw new Error('Failed to save user profile.');
  }

  return normalizeUserProfileRow(row);
}

/**
 * Persists only the user's Learn hub layout preference in Control DB without overwriting
 * existing ageBand, termsAcceptedAt, or termsVersion values. When no row exists yet,
 * inserts a row with ageBand set to null so age-gated permissions remain fail-closed.
 */
export async function updateUserLearnLayout(
  controlDb: ControlDb,
  userId: string,
  layout: LearnLayout,
  now: Date = new Date(),
): Promise<ControlUserProfile> {
  if (!isLearnLayout(layout)) {
    throw new Error('Invalid learn layout.');
  }

  const timestamp = assertValidTimestamp(now, 'timestamp');

  const [row] = await controlDb
    .insert(userProfile)
    .values({
      userId,
      ageBand: null,
      learnLayout: layout,
      termsAcceptedAt: null,
      termsVersion: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .onConflictDoUpdate({
      target: userProfile.userId,
      set: {
        learnLayout: layout,
        updatedAt: timestamp,
      },
    })
    .returning();

  if (!row) {
    throw new Error('Failed to update user learn layout.');
  }

  return normalizeUserProfileRow(row);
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
