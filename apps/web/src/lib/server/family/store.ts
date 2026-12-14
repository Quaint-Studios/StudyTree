import { and, asc, count, eq, ne } from 'drizzle-orm';
import {
  DEFAULT_CHILD_EXIT_LOCK,
  DEFAULT_FAMILY_SETTINGS,
  EMPTY_PARENTAL_CONSENT_SUMMARY,
  MAX_CHILD_PROFILES,
  PARENTAL_CONSENT_NOTICE_VERSION,
  isChildExitLockMode,
  isChildProfileId,
  parseCreateChildInput,
  parseFamilySettingsInput,
  type ChildProfileSummary,
  type CreateChildProfileInput,
  type FamilySettings,
  type ParentalConsentSummary,
} from '#lib/domain/family/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import { parentalConsent, type ParentalConsentRow } from '#lib/server/db/control/schema.ts';
import type { TenantDb } from '#lib/server/db/tenant/router.ts';
import {
  childProfile,
  familySettings,
  lessonProgress,
  type ChildProfileRow,
} from '#lib/server/db/tenant/schema.ts';

const HOUR_MS = 60 * 60 * 1000;

export const PARENTAL_CONSENT_TTL_MS = 72 * HOUR_MS;
export const PARENTAL_CONSENT_FOLLOWUP_DELAY_MS = 12 * HOUR_MS;

const MAX_USER_ID_LENGTH = 128;
const MAX_RAW_TOKEN_LENGTH = 256;
const CONSENT_TOKEN_BYTES = 32;
const CHILD_ID_BYTES = 16;

const textEncoder = new TextEncoder();

export type CreatePendingParentalConsentResult =
  | {
      readonly ok: true;
      readonly consent: ParentalConsentSummary;
      readonly rawToken: string;
    }
  | {
      readonly ok: false;
      readonly code: 'ALREADY_ACTIVE';
      readonly message: string;
    };

export type ConfirmParentalConsentErrorCode =
  'NOT_FOUND' | 'ALREADY_ACTIVE' | 'EXPIRED' | 'INVALID_TOKEN';

export type ConfirmParentalConsentResult =
  | {
      readonly ok: true;
      readonly consent: ParentalConsentSummary;
    }
  | {
      readonly ok: false;
      readonly code: ConfirmParentalConsentErrorCode;
      readonly message: string;
    };

export interface RevokeParentalConsentResult {
  readonly consentRevoked: boolean;
  readonly childrenDeleted: number;
  readonly progressDeleted: number;
}

export type CreateChildProfileResult =
  | {
      readonly ok: true;
      readonly child: ChildProfileSummary;
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_INPUT' | 'MAX_CHILDREN_REACHED';
      readonly message: string;
    };

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function assertValidUserId(userId: string): string {
  if (
    typeof userId !== 'string' ||
    userId.length === 0 ||
    userId.length > MAX_USER_ID_LENGTH ||
    userId !== userId.trim() ||
    hasControlChars(userId)
  ) {
    throw new Error('Invalid user identifier.');
  }
  return userId;
}

function assertValidTimestamp(now: Date): number {
  const ms = now.getTime();
  if (!Number.isFinite(ms)) {
    throw new Error('Invalid timestamp.');
  }
  return Math.trunc(ms);
}

function bytesToHex(bytes: Uint8Array): string {
  let output = '';
  for (let i = 0; i < bytes.length; i += 1) {
    output += bytes[i]!.toString(16).padStart(2, '0');
  }
  return output;
}

function generateOpaqueHexToken(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(value));
  return bytesToHex(new Uint8Array(digest));
}

function constantTimeEqualHex(a: string, b: string): boolean {
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function toIsoTimestamp(value: Date | number): string {
  const date = value instanceof Date ? value : new Date(Number(value));
  return date.toISOString();
}

function toIsoOrNull(value: Date | number | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return toIsoTimestamp(value);
}

function toParentalConsentSummary(row: ParentalConsentRow | undefined): ParentalConsentSummary {
  if (!row) {
    return { ...EMPTY_PARENTAL_CONSENT_SUMMARY };
  }
  return {
    status: row.status,
    noticeVersion: row.noticeVersion,
    requestedAt: toIsoTimestamp(row.requestedAt),
    expiresAt: toIsoOrNull(row.expiresAt),
    confirmedAt: toIsoOrNull(row.confirmedAt),
    followUpSentAt: toIsoOrNull(row.followUpSentAt),
  };
}

function toChildProfileSummary(row: ChildProfileRow): ChildProfileSummary {
  return {
    id: row.id,
    nickname: row.nickname,
    avatarIcon: row.avatarIcon,
    avatarColor: row.avatarColor,
    ageBand: 'under_13',
    createdAt: toIsoTimestamp(row.createdAt),
    updatedAt: toIsoTimestamp(row.updatedAt),
  };
}

/**
 * Loads the sanitized parental consent summary for an account without exposing token hashes.
 */
export async function getParentalConsent(
  controlDb: ControlDb,
  userId: string,
): Promise<ParentalConsentSummary> {
  const safeUserId = assertValidUserId(userId);
  const [row] = await controlDb
    .select()
    .from(parentalConsent)
    .where(eq(parentalConsent.userId, safeUserId))
    .limit(1);

  return toParentalConsentSummary(row);
}

/**
 * Creates or refreshes a pending 72-hour parental consent request and returns the raw
 * one-time confirmation token. Rejects without modifying state when consent is already active.
 */
export async function createOrRefreshPendingParentalConsent(
  controlDb: ControlDb,
  userId: string,
  now: Date = new Date(),
): Promise<CreatePendingParentalConsentResult> {
  const safeUserId = assertValidUserId(userId);
  const nowMs = assertValidTimestamp(now);
  const timestamp = new Date(nowMs);
  const expiresAt = new Date(nowMs + PARENTAL_CONSENT_TTL_MS);
  const rawToken = generateOpaqueHexToken(CONSENT_TOKEN_BYTES);
  const tokenHash = await sha256Hex(rawToken);

  return controlDb.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(parentalConsent)
      .where(eq(parentalConsent.userId, safeUserId))
      .limit(1);

    if (existing?.status === 'active') {
      return {
        ok: false,
        code: 'ALREADY_ACTIVE',
        message: 'Parental consent is already active for this account.',
      };
    }

    const [stored] = await tx
      .insert(parentalConsent)
      .values({
        userId: safeUserId,
        status: 'pending',
        noticeVersion: PARENTAL_CONSENT_NOTICE_VERSION,
        tokenHash,
        requestedAt: timestamp,
        expiresAt,
        confirmedAt: null,
        followUpDueAt: null,
        followUpSentAt: null,
        updatedAt: timestamp,
      })
      .onConflictDoUpdate({
        target: parentalConsent.userId,
        set: {
          status: 'pending',
          noticeVersion: PARENTAL_CONSENT_NOTICE_VERSION,
          tokenHash,
          requestedAt: timestamp,
          expiresAt,
          confirmedAt: null,
          followUpDueAt: null,
          followUpSentAt: null,
          updatedAt: timestamp,
        },
      })
      .returning();

    if (!stored) {
      throw new Error('Failed to store pending parental consent request.');
    }

    return {
      ok: true,
      consent: toParentalConsentSummary(stored),
      rawToken,
    };
  });
}

/**
 * Verifies a one-time parental consent confirmation token using constant-time SHA-256 hash
 * comparison, activates parental consent, clears the one-time token, and schedules the
 * delayed confirmatory follow-up notice.
 */
export async function confirmParentalConsentByToken(
  controlDb: ControlDb,
  userId: string,
  rawToken: string,
  now: Date = new Date(),
): Promise<ConfirmParentalConsentResult> {
  const safeUserId = assertValidUserId(userId);
  const nowMs = assertValidTimestamp(now);

  if (
    typeof rawToken !== 'string' ||
    rawToken.length === 0 ||
    rawToken.length > MAX_RAW_TOKEN_LENGTH ||
    hasControlChars(rawToken)
  ) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      message: 'Invalid parental consent confirmation link.',
    };
  }

  const trimmedToken = rawToken.trim();
  if (trimmedToken.length === 0) {
    return {
      ok: false,
      code: 'INVALID_TOKEN',
      message: 'Invalid parental consent confirmation link.',
    };
  }

  const candidateHash = await sha256Hex(trimmedToken);
  const timestamp = new Date(nowMs);
  const followUpDueAt = new Date(nowMs + PARENTAL_CONSENT_FOLLOWUP_DELAY_MS);

  return controlDb.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(parentalConsent)
      .where(eq(parentalConsent.userId, safeUserId))
      .limit(1);

    if (!existing) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'No pending parental consent request was found.',
      };
    }

    if (existing.status === 'active') {
      return {
        ok: false,
        code: 'ALREADY_ACTIVE',
        message: 'Parental consent is already active for this account.',
      };
    }

    const expiresAtMs = existing.expiresAt ? existing.expiresAt.getTime() : 0;
    if (!existing.expiresAt || expiresAtMs <= nowMs) {
      return {
        ok: false,
        code: 'EXPIRED',
        message: 'This parental consent confirmation link has expired.',
      };
    }

    if (!existing.tokenHash || !constantTimeEqualHex(existing.tokenHash, candidateHash)) {
      return {
        ok: false,
        code: 'INVALID_TOKEN',
        message: 'Invalid parental consent confirmation link.',
      };
    }

    const [updated] = await tx
      .update(parentalConsent)
      .set({
        status: 'active',
        tokenHash: null,
        expiresAt: null,
        confirmedAt: timestamp,
        followUpDueAt,
        followUpSentAt: null,
        updatedAt: timestamp,
      })
      .where(and(eq(parentalConsent.userId, safeUserId), eq(parentalConsent.status, 'pending')))
      .returning();

    if (!updated) {
      return {
        ok: false,
        code: 'ALREADY_ACTIVE',
        message: 'Parental consent is already active for this account.',
      };
    }

    return {
      ok: true,
      consent: toParentalConsentSummary(updated),
    };
  });
}

/**
 * Cancels an unconfirmed pending parental consent request. Active consent records are untouched.
 */
export async function cancelPendingParentalConsent(
  controlDb: ControlDb,
  userId: string,
): Promise<boolean> {
  const safeUserId = assertValidUserId(userId);
  const deleted = await controlDb
    .delete(parentalConsent)
    .where(and(eq(parentalConsent.userId, safeUserId), eq(parentalConsent.status, 'pending')))
    .returning({ userId: parentalConsent.userId });

  return deleted.length > 0;
}

/**
 * Revokes parental consent by deleting all child profiles and child lesson progress from the
 * isolated tenant database (preserving adult self progress), then removing the parental consent
 * record from the Control Plane database.
 */
export async function revokeParentalConsentAndDeleteChildren(
  controlDb: ControlDb,
  tenantDb: TenantDb,
  userId: string,
): Promise<RevokeParentalConsentResult> {
  const safeUserId = assertValidUserId(userId);

  const { childrenDeleted, progressDeleted } = await tenantDb.transaction(async (tx) => {
    const deletedProgress = await tx
      .delete(lessonProgress)
      .where(ne(lessonProgress.profileId, DEFAULT_PROGRESS_PROFILE_ID))
      .returning({ profileId: lessonProgress.profileId });

    const deletedChildren = await tx.delete(childProfile).returning({ id: childProfile.id });

    return {
      childrenDeleted: deletedChildren.length,
      progressDeleted: deletedProgress.length,
    };
  });

  const deletedConsent = await controlDb
    .delete(parentalConsent)
    .where(eq(parentalConsent.userId, safeUserId))
    .returning({ userId: parentalConsent.userId });

  return {
    consentRevoked: deletedConsent.length > 0,
    childrenDeleted,
    progressDeleted,
  };
}

/**
 * Lists all parent-managed child profiles in deterministic creation order.
 */
export async function listChildProfiles(tenantDb: TenantDb): Promise<ChildProfileSummary[]> {
  const rows = await tenantDb
    .select()
    .from(childProfile)
    .orderBy(asc(childProfile.createdAt), asc(childProfile.id));

  return rows.map(toChildProfileSummary);
}

/**
 * Loads a single child profile by opaque `chd_<hex>` identifier, or null when missing or invalid.
 */
export async function getChildProfile(
  tenantDb: TenantDb,
  childId: string,
): Promise<ChildProfileSummary | null> {
  if (!isChildProfileId(childId)) {
    return null;
  }

  const [row] = await tenantDb
    .select()
    .from(childProfile)
    .where(eq(childProfile.id, childId))
    .limit(1);

  return row ? toChildProfileSummary(row) : null;
}

/**
 * Creates a child profile inside the parent's isolated tenant database, strictly enforcing the
 * maximum child profile cap and opaque `chd_<hex>` identifier format.
 */
export async function createChildProfile(
  tenantDb: TenantDb,
  input: CreateChildProfileInput,
  now: Date = new Date(),
): Promise<CreateChildProfileResult> {
  const nowMs = assertValidTimestamp(now);
  const parsed = parseCreateChildInput(input);
  if (!parsed.ok) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: parsed.error,
    };
  }

  const timestamp = new Date(nowMs);
  const childId = `chd_${generateOpaqueHexToken(CHILD_ID_BYTES)}`;

  return tenantDb.transaction(async (tx) => {
    const [countRow] = await tx.select({ total: count() }).from(childProfile);
    const currentCount = Number(countRow?.total ?? 0);
    if (currentCount >= MAX_CHILD_PROFILES) {
      return {
        ok: false,
        code: 'MAX_CHILDREN_REACHED',
        message: `You can add up to ${MAX_CHILD_PROFILES} child profiles per family account.`,
      };
    }

    const [created] = await tx
      .insert(childProfile)
      .values({
        id: childId,
        nickname: parsed.data.nickname,
        avatarIcon: parsed.data.avatarIcon,
        avatarColor: parsed.data.avatarColor,
        ageBand: 'under_13',
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .returning();

    if (!created) {
      throw new Error('Failed to create child profile.');
    }

    return {
      ok: true,
      child: toChildProfileSummary(created),
    };
  });
}

/**
 * Permanently deletes a single child profile and all lesson progress rows belonging to it.
 */
export async function deleteChildProfile(tenantDb: TenantDb, childId: string): Promise<boolean> {
  if (!isChildProfileId(childId)) {
    return false;
  }

  return tenantDb.transaction(async (tx) => {
    await tx.delete(lessonProgress).where(eq(lessonProgress.profileId, childId));
    const deleted = await tx
      .delete(childProfile)
      .where(eq(childProfile.id, childId))
      .returning({ id: childProfile.id });

    return deleted.length > 0;
  });
}

/**
 * Loads family safety settings from the tenant database, defaulting to password exit lock and
 * sibling switching disabled when no row is stored yet.
 */
export async function getFamilySettings(
  tenantDb: TenantDb,
  userId: string,
): Promise<FamilySettings> {
  const safeUserId = assertValidUserId(userId);
  const [row] = await tenantDb
    .select()
    .from(familySettings)
    .where(eq(familySettings.userId, safeUserId))
    .limit(1);

  if (!row) {
    return { ...DEFAULT_FAMILY_SETTINGS };
  }

  return {
    childExitLock: isChildExitLockMode(row.childExitLock)
      ? row.childExitLock
      : DEFAULT_CHILD_EXIT_LOCK,
    allowSiblingSwitch: Boolean(row.allowSiblingSwitch),
  };
}

/**
 * Validates and persists family safety settings inside the parent's isolated tenant database.
 */
export async function upsertFamilySettings(
  tenantDb: TenantDb,
  userId: string,
  settings: FamilySettings,
  now: Date = new Date(),
): Promise<FamilySettings> {
  const safeUserId = assertValidUserId(userId);
  const nowMs = assertValidTimestamp(now);
  const parsed = parseFamilySettingsInput(settings);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  const timestamp = new Date(nowMs);
  const [row] = await tenantDb
    .insert(familySettings)
    .values({
      userId: safeUserId,
      childExitLock: parsed.data.childExitLock,
      allowSiblingSwitch: parsed.data.allowSiblingSwitch,
      updatedAt: timestamp,
    })
    .onConflictDoUpdate({
      target: familySettings.userId,
      set: {
        childExitLock: parsed.data.childExitLock,
        allowSiblingSwitch: parsed.data.allowSiblingSwitch,
        updatedAt: timestamp,
      },
    })
    .returning();

  if (!row) {
    throw new Error('Failed to save family settings.');
  }

  return {
    childExitLock: row.childExitLock,
    allowSiblingSwitch: Boolean(row.allowSiblingSwitch),
  };
}
