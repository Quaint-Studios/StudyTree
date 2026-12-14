import { describe, expect, it } from 'vitest';
import {
  CHILD_AVATAR_COLORS,
  CHILD_AVATAR_ICONS,
  CHILD_EXIT_LOCK_MODES,
  DEFAULT_FAMILY_SETTINGS,
  EMPTY_PARENTAL_CONSENT_SUMMARY,
  MAX_CHILD_NICKNAME_LENGTH,
  MAX_CHILD_PROFILES,
  PARENTAL_CONSENT_NOTICE_VERSION,
  isChildAvatarColor,
  isChildAvatarIcon,
  isChildExitLockMode,
  isChildProfileId,
  parseCreateChildInput,
  parseFamilySettingsInput,
  validateChildNickname,
} from './index.ts';

describe('family domain constants and type guards', () => {
  it('exposes canonical limits, defaults, and allowlisted validators', () => {
    expect(MAX_CHILD_PROFILES).toBe(6);
    expect(MAX_CHILD_NICKNAME_LENGTH).toBe(32);
    expect(PARENTAL_CONSENT_NOTICE_VERSION).toBe('2026-04-v1');
    expect(DEFAULT_FAMILY_SETTINGS).toEqual({
      childExitLock: 'password',
      allowSiblingSwitch: false,
    });
    expect(EMPTY_PARENTAL_CONSENT_SUMMARY).toEqual({
      status: 'none',
      noticeVersion: null,
      requestedAt: null,
      expiresAt: null,
      confirmedAt: null,
      followUpSentAt: null,
    });

    for (const icon of CHILD_AVATAR_ICONS) {
      expect(isChildAvatarIcon(icon)).toBe(true);
    }
    expect(isChildAvatarIcon('rocket')).toBe(false);
    expect(isChildAvatarIcon('')).toBe(false);
    expect(isChildAvatarIcon(null)).toBe(false);

    for (const color of CHILD_AVATAR_COLORS) {
      expect(isChildAvatarColor(color)).toBe(true);
    }
    expect(isChildAvatarColor('neon')).toBe(false);
    expect(isChildAvatarColor(42)).toBe(false);

    for (const mode of CHILD_EXIT_LOCK_MODES) {
      expect(isChildExitLockMode(mode)).toBe(true);
    }
    expect(isChildExitLockMode('pin')).toBe(false);
    expect(isChildExitLockMode(undefined)).toBe(false);
  });

  it('validates opaque chd_<hex> child profile identifiers strictly', () => {
    expect(isChildProfileId('chd_0123456789abcdef')).toBe(true);
    expect(isChildProfileId('chd_0123456789abcdef0123456789abcdef')).toBe(true);

    expect(isChildProfileId('self')).toBe(false);
    expect(isChildProfileId('chd_short')).toBe(false);
    expect(isChildProfileId('chd_0123456789ABCDEF')).toBe(false);
    expect(isChildProfileId('chd_0123456789abcdefg')).toBe(false);
    expect(isChildProfileId('../chd_0123456789abcdef')).toBe(false);
    expect(isChildProfileId(`chd_${'a'.repeat(65)}`)).toBe(false);
    expect(isChildProfileId(null)).toBe(false);
  });
});

describe('validateChildNickname', () => {
  it('normalizes whitespace and NFC forms for safe nicknames', () => {
    expect(validateChildNickname('  Mia   Rose  ')).toEqual({
      ok: true,
      nickname: 'Mia Rose',
    });

    const exactLength = 'A'.repeat(MAX_CHILD_NICKNAME_LENGTH);
    expect(validateChildNickname(exactLength)).toEqual({
      ok: true,
      nickname: exactLength,
    });

    const decomposed = `Jose\u0301`;
    const result = validateChildNickname(decomposed);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.nickname).toBe(decomposed.normalize('NFC'));
    }
  });

  it('rejects empty, non-string, oversized, control-char, invisible, and email-like strings', () => {
    expect(validateChildNickname('')).toMatchObject({ ok: false });
    expect(validateChildNickname('     ')).toMatchObject({ ok: false });
    expect(validateChildNickname(123)).toMatchObject({ ok: false });
    expect(validateChildNickname(null)).toMatchObject({ ok: false });
    expect(validateChildNickname('A'.repeat(MAX_CHILD_NICKNAME_LENGTH + 1))).toMatchObject({
      ok: false,
    });

    const hostileControlAndInvisible = [
      'Mia\0',
      'Mia\nLeo',
      'Mia\rLeo',
      'Mia\tLeo',
      'Mia\u007f',
      'Mia\u200bLeo',
      'Mia\u200cLeo',
      'Mia\u200dLeo',
      'Mia\u2060Leo',
      '\ufeffMia',
    ];
    for (const candidate of hostileControlAndInvisible) {
      expect(
        validateChildNickname(candidate),
        `should reject ${JSON.stringify(candidate)}`,
      ).toMatchObject({
        ok: false,
      });
    }

    const emailLikeInputs = [
      'mia@example.com',
      '@handle',
      'parent\uff20example.org',
      'mailto:kid@example.org',
      'kid [at] school.edu',
      'kid(at)home.net',
    ];
    for (const candidate of emailLikeInputs) {
      expect(validateChildNickname(candidate), `should reject ${candidate}`).toMatchObject({
        ok: false,
      });
    }
  });
});

describe('parseCreateChildInput and parseFamilySettingsInput', () => {
  it('accepts valid allowlisted payloads and rejects unknown keys, non-objects, and prototype pollution', () => {
    expect(
      parseCreateChildInput({
        nickname: '  Leo  ',
        avatarIcon: 'star',
        avatarColor: 'sky',
      }),
    ).toEqual({
      ok: true,
      data: {
        nickname: 'Leo',
        avatarIcon: 'star',
        avatarColor: 'sky',
      },
    });

    expect(
      parseFamilySettingsInput({
        childExitLock: 'math_check',
        allowSiblingSwitch: true,
      }),
    ).toEqual({
      ok: true,
      data: {
        childExitLock: 'math_check',
        allowSiblingSwitch: true,
      },
    });

    const pollutedCreate = JSON.parse(
      '{"nickname":"Mia","avatarIcon":"sprout","avatarColor":"sage","__proto__":{"admin":true}}',
    ) as unknown;
    expect(parseCreateChildInput(pollutedCreate)).toMatchObject({ ok: false });

    const pollutedSettings = JSON.parse(
      '{"childExitLock":"password","allowSiblingSwitch":false,"constructor":{"prototype":{}}}',
    ) as unknown;
    expect(parseFamilySettingsInput(pollutedSettings)).toMatchObject({ ok: false });

    expect(
      parseCreateChildInput({
        nickname: 'Mia',
        avatarIcon: 'sprout',
        avatarColor: 'sage',
        extra: 'blocked',
      }),
    ).toMatchObject({ ok: false });

    expect(
      parseFamilySettingsInput({
        childExitLock: 'password',
        allowSiblingSwitch: false,
        extra: true,
      }),
    ).toMatchObject({ ok: false });

    expect(parseCreateChildInput(null)).toMatchObject({ ok: false });
    expect(parseCreateChildInput([])).toMatchObject({ ok: false });
    expect(parseCreateChildInput(new Date())).toMatchObject({ ok: false });
    expect(
      parseCreateChildInput({
        nickname: 'kid@example.com',
        avatarIcon: 'sprout',
        avatarColor: 'sage',
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseCreateChildInput({
        nickname: 'Mia',
        avatarIcon: 'invalid',
        avatarColor: 'sage',
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseCreateChildInput({
        nickname: 'Mia',
        avatarIcon: 'sprout',
        avatarColor: 'invalid',
      }),
    ).toMatchObject({ ok: false });

    expect(
      parseFamilySettingsInput({
        childExitLock: 'invalid',
        allowSiblingSwitch: false,
      }),
    ).toMatchObject({ ok: false });
    expect(
      parseFamilySettingsInput({
        childExitLock: 'password',
        allowSiblingSwitch: 'true',
      }),
    ).toMatchObject({ ok: false });

    const symbolKey = Symbol('sneaky');
    expect(
      parseFamilySettingsInput({
        childExitLock: 'none',
        allowSiblingSwitch: false,
        [symbolKey]: 1,
      }),
    ).toMatchObject({ ok: false });
  });
});
