import { describe, expect, it } from 'vitest';
import {
  ADULT_ONLY_ROLES_MESSAGE,
  TERMS_ACCEPTANCE_REQUIRED_MESSAGE,
  UNDER_13_SIGNUP_BLOCKED_MESSAGE,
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
      ['termsAccepted', 'on'],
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
      expect(res.data.termsAccepted).toBe(true);
    }
  });

  it('blocks under_13 signups with or without guardianConfirmed and rejects malformed ageBand values', () => {
    const withoutGuardian = parseSignupForm(
      toFormData([
        ['displayName', 'Sam'],
        ['email', 'sam@family.example'],
        ['password', 'safe-password-9'],
        ['ageBand', 'under_13'],
      ]),
    );
    expect(withoutGuardian.ok).toBe(false);
    if (!withoutGuardian.ok) {
      expect(withoutGuardian.status).toBe(400);
      expect(withoutGuardian.errors.ageBand).toBe(UNDER_13_SIGNUP_BLOCKED_MESSAGE);
      expect(withoutGuardian.values.guardianConfirmed).toBe(false);
      expect(withoutGuardian.values.ageBand).toBe('under_13');
    }

    const withGuardianCheckbox = parseSignupForm(
      toFormData([
        ['displayName', 'Sam'],
        ['email', 'sam@family.example'],
        ['password', 'safe-password-9'],
        ['ageBand', 'under_13'],
        ['guardianConfirmed', 'on'],
      ]),
    );
    expect(withGuardianCheckbox.ok).toBe(false);
    if (!withGuardianCheckbox.ok) {
      expect(withGuardianCheckbox.status).toBe(400);
      expect(withGuardianCheckbox.errors.ageBand).toBe(UNDER_13_SIGNUP_BLOCKED_MESSAGE);
      expect(withGuardianCheckbox.values.guardianConfirmed).toBe(false);
    }

    const paddedUnder13 = parseSignupForm(
      toFormData([
        ['displayName', 'Sam'],
        ['email', 'sam@family.example'],
        ['password', 'safe-password-9'],
        ['ageBand', ' under_13 '],
        ['guardianConfirmed', 'true'],
      ]),
    );
    expect(paddedUnder13.ok).toBe(false);
    if (!paddedUnder13.ok) {
      expect(paddedUnder13.status).toBe(400);
      expect(paddedUnder13.errors.ageBand).toBe(UNDER_13_SIGNUP_BLOCKED_MESSAGE);
    }

    const invalidBands = ['', 'UNDER_13', 'Under_13', 'under_13\0', 'x'.repeat(2048)];
    for (const band of invalidBands) {
      const invalid = parseSignupForm(
        toFormData([
          ['displayName', 'Sam'],
          ['email', 'sam@family.example'],
          ['password', 'safe-password-9'],
          ['ageBand', band],
        ]),
      );
      expect(invalid.ok).toBe(false);
      if (!invalid.ok) {
        expect(invalid.status).toBe(400);
        expect(invalid.errors.ageBand).toBe('Please select an age group.');
        expect(invalid.values.ageBand).toBe('');
      }
    }
  });

  it('rejects parent and instructor roles for under_13 and 13_to_17 signups while permitting plain 13_to_17 learner signup', () => {
    const teenRolePayloads: readonly [string, string][][] = [
      [['parent', 'on']],
      [['instructor', 'on']],
      [['roles', 'parent']],
      [['roles', 'instructor']],
      [
        ['parent', 'true'],
        ['instructor', '1'],
      ],
    ];

    for (const band of ['under_13', '13_to_17'] as const) {
      for (const extra of teenRolePayloads) {
        const res = parseSignupForm(
          toFormData([
            ['displayName', 'Jordan'],
            ['email', 'jordan@studytree.example'],
            ['password', 'strong-pass-123'],
            ['ageBand', band],
            ...extra,
          ]),
        );
        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.status).toBe(400);
          expect(res.errors.roles).toBe(ADULT_ONLY_ROLES_MESSAGE);
          expect(res.values.parent).toBe(false);
          expect(res.values.instructor).toBe(false);
          if (band === 'under_13') {
            expect(res.errors.ageBand).toBe(UNDER_13_SIGNUP_BLOCKED_MESSAGE);
          }
        }
      }
    }

    const validTeen = parseSignupForm(
      toFormData([
        ['displayName', 'Jordan'],
        ['email', 'jordan@studytree.example'],
        ['password', 'strong-pass-123'],
        ['ageBand', '13_to_17'],
        ['termsAccepted', 'on'],
        ['guardianConfirmed', 'on'],
      ]),
    );
    expect(validTeen.ok).toBe(true);
    if (validTeen.ok) {
      expect(validTeen.data.ageBand).toBe('13_to_17');
      expect(validTeen.data.guardianConfirmed).toBe(false);
      expect(validTeen.data.termsAccepted).toBe(true);
      expect(validTeen.data.optInRoles).toEqual([]);
    }
  });

  it('requires explicit termsAccepted=on for adult and teen signups and preserves form values on 400', () => {
    const missingTermsCases: readonly [string, string][][] = [
      [],
      [['termsAccepted', '']],
      [['termsAccepted', 'false']],
      [['termsAccepted', 'true']],
      [['termsAccepted', '1']],
    ];

    for (const band of ['18_plus', '13_to_17'] as const) {
      for (const extra of missingTermsCases) {
        const res = parseSignupForm(
          toFormData([
            ['displayName', 'Maya Chen'],
            ['email', 'maya@studytree.example'],
            ['password', 'strong-pass-123'],
            ['ageBand', band],
            ...(band === '18_plus' ? [['parent', 'on'] as [string, string]] : []),
            ['redirectTo', '/account'],
            ...extra,
          ]),
        );

        expect(res.ok).toBe(false);
        if (!res.ok) {
          expect(res.status).toBe(400);
          expect(res.errors.termsAccepted).toBe(TERMS_ACCEPTANCE_REQUIRED_MESSAGE);
          expect(res.values).toEqual({
            displayName: 'Maya Chen',
            email: 'maya@studytree.example',
            ageBand: band,
            guardianConfirmed: false,
            termsAccepted: false,
            parent: band === '18_plus',
            instructor: false,
            redirectTo: '/account',
          });
        }
      }
    }

    const under13MissingTerms = parseSignupForm(
      toFormData([
        ['displayName', 'Sam'],
        ['email', 'sam@family.example'],
        ['password', 'strong-pass-123'],
        ['ageBand', 'under_13'],
      ]),
    );
    expect(under13MissingTerms.ok).toBe(false);
    if (!under13MissingTerms.ok) {
      expect(under13MissingTerms.errors.ageBand).toBe(UNDER_13_SIGNUP_BLOCKED_MESSAGE);
      expect(under13MissingTerms.errors.termsAccepted).toBeUndefined();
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
