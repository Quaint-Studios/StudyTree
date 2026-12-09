import { describe, expect, it } from 'vitest';
import {
  parseAccountRolesForm,
  parseAdminMutationForm,
  parseLearnLayoutForm,
  parseLoginForm,
  parseSignupForm,
} from '#lib/server/auth/form-validation.ts';

function toFormData(entries: readonly [string, string][]): FormData {
  const fd = new FormData();
  for (const [k, v] of entries) {
    fd.append(k, v);
  }
  return fd;
}

describe('parseSignupForm adversarial validation', () => {
  it('accepts valid signup with optional parent/instructor roles and sanitizes open redirect', () => {
    const fd = toFormData([
      ['displayName', '  Maya Chen  '],
      ['email', '  Maya@Example.org '],
      ['password', 'strong-pass-123'],
      ['ageBand', '18_plus'],
      ['parent', 'on'],
      ['instructor', 'on'],
      ['redirectTo', 'https://untrusted.example/phish'],
    ]);

    const res = parseSignupForm(fd);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.displayName).toBe('Maya Chen');
      expect(res.data.email).toBe('maya@example.org');
      expect(res.data.optInRoles).toEqual(['parent', 'instructor']);
      expect(res.data.redirectTo).toBe('/learn');
      expect(res.data.guardianConfirmed).toBe(false);
    }
  });

  it('requires parent/guardian confirmation for under_13 signups', () => {
    const missing = parseSignupForm(
      toFormData([
        ['displayName', 'Sam'],
        ['email', 'sam@family.example'],
        ['password', 'safe-password-9'],
        ['ageBand', 'under_13'],
      ]),
    );
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.errors.guardianConfirmed).toContain('Parent or guardian confirmation');
    }

    const confirmed = parseSignupForm(
      toFormData([
        ['displayName', 'Sam'],
        ['email', 'sam@family.example'],
        ['password', 'safe-password-9'],
        ['ageBand', 'under_13'],
        ['guardianConfirmed', 'on'],
      ]),
    );
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) {
      expect(confirmed.data.guardianConfirmed).toBe(true);
    }
  });

  it('rejects every forged elevated role tampering pattern on signup', () => {
    const forgedPayloads: readonly [string, string][][] = [
      [['admin', 'on']],
      [['reviewer', 'true']],
      [['moderator', '1']],
      [['role', 'admin']],
      [['roles', 'admin']],
      [['roles', 'reviewer']],
      [['roles', 'moderator']],
      [['isAdmin', 'true']],
      [['elevatedRole', 'admin']],
    ];

    for (const extra of forgedPayloads) {
      const fd = toFormData([
        ['displayName', 'Attacker'],
        ['email', 'user@studytree.example'],
        ['password', 'password-1234'],
        ['ageBand', '18_plus'],
        ...extra,
      ]);
      const res = parseSignupForm(fd);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.status).toBe(400);
        expect(res.formError).toContain('permission');
      }
    }
  });

  it('rejects oversized inputs, control characters, and short passwords without throwing', () => {
    const res = parseSignupForm(
      toFormData([
        ['displayName', 'A'.repeat(120)],
        ['email', 'bad@studytree.example\r\n'],
        ['password', 'short'],
        ['ageBand', 'invalid_band'],
      ]),
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors.displayName).toBeDefined();
      expect(res.errors.email).toBeDefined();
      expect(res.errors.password).toBeDefined();
      expect(res.errors.ageBand).toBeDefined();
    }
  });
});

describe('parseLoginForm, parseAccountRolesForm, parseLearnLayoutForm & parseAdminMutationForm', () => {
  it('blocks open redirects on login and returns generic error on malformed credentials', () => {
    const valid = parseLoginForm(
      toFormData([
        ['email', 'learner@studytree.example'],
        ['password', 'valid-password'],
        ['redirectTo', '//untrusted.example/steal'],
      ]),
    );
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.redirectTo).toBe('/learn');
    }

    const bad = parseLoginForm(
      toFormData([
        ['email', 'bad\n@studytree.example'],
        ['password', ''],
      ]),
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.formError).toBe('Invalid email or password. Please try again.');
    }
  });

  it('rejects forged elevated roles on /account updateRoles with 403', () => {
    const forged = parseAccountRolesForm(
      toFormData([
        ['parent', 'on'],
        ['admin', 'on'],
      ]),
    );
    expect(forged.ok).toBe(false);
    if (!forged.ok) {
      expect(forged.status).toBe(403);
    }

    const valid = parseAccountRolesForm(toFormData([['instructor', 'on']]));
    expect(valid).toEqual({
      ok: true,
      data: { parent: false, instructor: true },
    });
  });

  it('validates learning layout values strictly', () => {
    expect(parseLearnLayoutForm(toFormData([['learnLayout', 'compact']]))).toEqual({
      ok: true,
      layout: 'compact',
    });
    expect(parseLearnLayoutForm(toFormData([['learnLayout', 'unknown']])).ok).toBe(false);
  });

  it('restricts /admin mutations to elevated roles and caps audit note length', () => {
    const valid = parseAdminMutationForm(
      toFormData([
        ['targetUserId', 'usr_01j9x7k0000000000000000001'],
        ['role', 'reviewer'],
        ['action', 'grant'],
        ['reason', 'Stage 1 math review panel'],
      ]),
    );
    expect(valid.ok).toBe(true);

    const nonElevated = parseAdminMutationForm(
      toFormData([
        ['targetUserId', 'usr_01j9x7k0000000000000000001'],
        ['role', 'learner'],
        ['action', 'revoke'],
      ]),
    );
    expect(nonElevated.ok).toBe(false);

    const oversizedReason = parseAdminMutationForm(
      toFormData([
        ['targetUserId', 'usr_01j9x7k0000000000000000001'],
        ['role', 'admin'],
        ['action', 'grant'],
        ['reason', 'x'.repeat(241)],
      ]),
    );
    expect(oversizedReason.ok).toBe(false);
  });
});
