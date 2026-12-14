export const MAX_CHILD_PROFILES = 6;
export const MAX_CHILD_NICKNAME_LENGTH = 32;

export const CHILD_AVATAR_ICONS = ['sprout', 'sun', 'cloud', 'star', 'leaf', 'flower'] as const;
export type ChildAvatarIcon = (typeof CHILD_AVATAR_ICONS)[number];

export const CHILD_AVATAR_COLORS = ['sage', 'sky', 'amber', 'lavender', 'teal', 'coral'] as const;
export type ChildAvatarColor = (typeof CHILD_AVATAR_COLORS)[number];

export const CHILD_EXIT_LOCK_MODES = ['password', 'math_check', 'none'] as const;
export type ChildExitLockMode = (typeof CHILD_EXIT_LOCK_MODES)[number];

export const DEFAULT_CHILD_EXIT_LOCK: ChildExitLockMode = 'password';

export const PARENTAL_CONSENT_STATUSES = ['pending', 'active'] as const;
export type ParentalConsentStatus = (typeof PARENTAL_CONSENT_STATUSES)[number];

export const PARENTAL_CONSENT_NOTICE_VERSION = '2026-04-v1';

export interface ChildProfileSummary {
  readonly id: string;
  readonly nickname: string;
  readonly avatarIcon: ChildAvatarIcon;
  readonly avatarColor: ChildAvatarColor;
  readonly ageBand: 'under_13';
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface FamilySettings {
  readonly childExitLock: ChildExitLockMode;
  readonly allowSiblingSwitch: boolean;
}

export interface ParentalConsentSummary {
  readonly status: 'none' | 'pending' | 'active';
  readonly noticeVersion: string | null;
  readonly requestedAt: string | null;
  readonly expiresAt: string | null;
  readonly confirmedAt: string | null;
  readonly followUpSentAt: string | null;
}

export interface ActiveLearnerContext {
  readonly mode: 'self' | 'child';
  readonly profileId: string;
  readonly child: ChildProfileSummary | null;
}

export interface CreateChildProfileInput {
  readonly nickname: string;
  readonly avatarIcon: ChildAvatarIcon;
  readonly avatarColor: ChildAvatarColor;
}

export type ValidateChildNicknameResult =
  { readonly ok: true; readonly nickname: string } | { readonly ok: false; readonly error: string };

export type ParseCreateChildResult =
  | { readonly ok: true; readonly data: CreateChildProfileInput }
  | { readonly ok: false; readonly error: string };

export type ParseFamilySettingsResult =
  | { readonly ok: true; readonly data: FamilySettings }
  | { readonly ok: false; readonly error: string };

export const DEFAULT_FAMILY_SETTINGS: FamilySettings = Object.freeze({
  childExitLock: DEFAULT_CHILD_EXIT_LOCK,
  allowSiblingSwitch: false,
});

export const EMPTY_PARENTAL_CONSENT_SUMMARY: ParentalConsentSummary = Object.freeze({
  status: 'none',
  noticeVersion: null,
  requestedAt: null,
  expiresAt: null,
  confirmedAt: null,
  followUpSentAt: null,
});

const CHILD_AVATAR_ICON_SET: ReadonlySet<string> = new Set(CHILD_AVATAR_ICONS);
const CHILD_AVATAR_COLOR_SET: ReadonlySet<string> = new Set(CHILD_AVATAR_COLORS);
const CHILD_EXIT_LOCK_MODE_SET: ReadonlySet<string> = new Set(CHILD_EXIT_LOCK_MODES);

const CHILD_PROFILE_ID_PATTERN = /^chd_[0-9a-f]{16,64}$/;
const EMAIL_LIKE_PATTERN =
  /(?:@|\uff20|mailto:|(?:^|\s)[a-z0-9._%+-]+\s*(?:\[at\]|\(at\))\s*[a-z0-9.-]+\.[a-z]{2,}(?:\s|$))/i;

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const ALLOWED_CREATE_CHILD_KEYS: ReadonlySet<string> = new Set([
  'nickname',
  'avatarIcon',
  'avatarColor',
]);

const ALLOWED_FAMILY_SETTINGS_KEYS: ReadonlySet<string> = new Set([
  'childExitLock',
  'allowSiblingSwitch',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function hasControlOrInvisibleChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      code <= 0x1f ||
      (code >= 0x7f && code <= 0x9f) ||
      code === 0x200b ||
      code === 0x200c ||
      code === 0x200d ||
      code === 0x2060 ||
      code === 0xfeff
    ) {
      return true;
    }
  }
  return false;
}

function checkPlainObjectKeys(
  raw: unknown,
  allowedKeys: ReadonlySet<string>,
):
  | { readonly ok: true; readonly record: Record<string, unknown> }
  | { readonly ok: false; readonly error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Payload must be a plain object.' };
  }

  for (const key of Object.getOwnPropertyNames(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      return { ok: false, error: 'Payload contains a forbidden property.' };
    }
    if (!allowedKeys.has(key)) {
      return { ok: false, error: 'Payload contains an unsupported property.' };
    }
  }

  if (Object.getOwnPropertySymbols(raw).length > 0) {
    return { ok: false, error: 'Payload contains an unsupported property.' };
  }

  return { ok: true, record: raw };
}

export function isChildAvatarIcon(value: unknown): value is ChildAvatarIcon {
  return typeof value === 'string' && CHILD_AVATAR_ICON_SET.has(value);
}

export function isChildAvatarColor(value: unknown): value is ChildAvatarColor {
  return typeof value === 'string' && CHILD_AVATAR_COLOR_SET.has(value);
}

export function isChildExitLockMode(value: unknown): value is ChildExitLockMode {
  return typeof value === 'string' && CHILD_EXIT_LOCK_MODE_SET.has(value);
}

/**
 * Returns true when the value matches the opaque `chd_<hex>` child profile identifier format.
 */
export function isChildProfileId(value: unknown): value is string {
  return typeof value === 'string' && CHILD_PROFILE_ID_PATTERN.test(value);
}

/**
 * Validates and normalizes a child profile nickname.
 * Trims and collapses internal spaces, enforces 1..32 characters, rejects control and
 * zero-width characters, and blocks email-like strings to keep child profiles PII-free.
 */
export function validateChildNickname(raw: unknown): ValidateChildNicknameResult {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Nickname must be a string.' };
  }

  if (hasControlOrInvisibleChars(raw)) {
    return { ok: false, error: 'Nickname contains unsupported characters.' };
  }

  const normalized = raw.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (normalized.length === 0) {
    return { ok: false, error: 'Enter a nickname for this profile.' };
  }

  if (normalized.length > MAX_CHILD_NICKNAME_LENGTH) {
    return {
      ok: false,
      error: `Nickname must be ${MAX_CHILD_NICKNAME_LENGTH} characters or fewer.`,
    };
  }

  if (EMAIL_LIKE_PATTERN.test(normalized)) {
    return {
      ok: false,
      error: 'Use a nickname rather than an email address.',
    };
  }

  return { ok: true, nickname: normalized };
}

/**
 * Strictly validates an untrusted child profile creation payload against an allowlisted schema.
 */
export function parseCreateChildInput(raw: unknown): ParseCreateChildResult {
  const checked = checkPlainObjectKeys(raw, ALLOWED_CREATE_CHILD_KEYS);
  if (!checked.ok) {
    return checked;
  }

  const record = checked.record;
  const rawNickname = Object.prototype.hasOwnProperty.call(record, 'nickname')
    ? record.nickname
    : undefined;
  const nicknameResult = validateChildNickname(rawNickname);
  if (!nicknameResult.ok) {
    return nicknameResult;
  }

  const avatarIcon = Object.prototype.hasOwnProperty.call(record, 'avatarIcon')
    ? record.avatarIcon
    : undefined;
  if (!isChildAvatarIcon(avatarIcon)) {
    return { ok: false, error: 'Choose a supported avatar icon.' };
  }

  const avatarColor = Object.prototype.hasOwnProperty.call(record, 'avatarColor')
    ? record.avatarColor
    : undefined;
  if (!isChildAvatarColor(avatarColor)) {
    return { ok: false, error: 'Choose a supported avatar color.' };
  }

  return {
    ok: true,
    data: {
      nickname: nicknameResult.nickname,
      avatarIcon,
      avatarColor,
    },
  };
}

/**
 * Strictly validates an untrusted family settings payload against an allowlisted schema.
 */
export function parseFamilySettingsInput(raw: unknown): ParseFamilySettingsResult {
  const checked = checkPlainObjectKeys(raw, ALLOWED_FAMILY_SETTINGS_KEYS);
  if (!checked.ok) {
    return checked;
  }

  const record = checked.record;
  const childExitLock = Object.prototype.hasOwnProperty.call(record, 'childExitLock')
    ? record.childExitLock
    : undefined;
  if (!isChildExitLockMode(childExitLock)) {
    return { ok: false, error: 'Choose a valid child exit lock mode.' };
  }

  const allowSiblingSwitch = Object.prototype.hasOwnProperty.call(record, 'allowSiblingSwitch')
    ? record.allowSiblingSwitch
    : undefined;
  if (typeof allowSiblingSwitch !== 'boolean') {
    return { ok: false, error: 'Sibling switching setting must be a boolean.' };
  }

  return {
    ok: true,
    data: {
      childExitLock,
      allowSiblingSwitch,
    },
  };
}
