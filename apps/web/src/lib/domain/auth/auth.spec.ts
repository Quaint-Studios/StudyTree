import { describe, expect, it } from 'vitest';
import {
  ADMIN_ONLY_ROLES,
  AGE_BANDS,
  CAPABILITIES,
  DEFAULT_POST_AUTH_ROUTE,
  LEARN_LAYOUTS,
  MAX_POST_AUTH_ROUTE_LENGTH,
  ROLE_CAPABILITIES,
  ROLES,
  SELF_ASSIGNABLE_ROLES,
  can,
  canSelfAssignRole,
  hasRole,
  isAdminOnlyRole,
  isAgeBand,
  isLearnLayout,
  isRole,
  normalizeRoles,
  resolvePostAuthRoute,
  validateRoleMutation,
  type Capability,
  type Role,
  type RoleMutationAction,
} from '#lib/domain/auth/index.ts';

const PROTOTYPE_KEYS = ['__proto__', 'constructor', 'toString', 'valueOf', 'hasOwnProperty'];

describe('auth domain roles and type guards', () => {
  it('validates canonical roles, age bands, and learn layouts while rejecting prototype keys', () => {
    for (const role of ROLES) {
      expect(isRole(role)).toBe(true);
    }
    for (const band of AGE_BANDS) {
      expect(isAgeBand(band)).toBe(true);
    }
    for (const layout of LEARN_LAYOUTS) {
      expect(isLearnLayout(layout)).toBe(true);
    }

    for (const badKey of [...PROTOTYPE_KEYS, 'superadmin', 'ADMIN', '', null, undefined, 0, {}]) {
      expect(isRole(badKey)).toBe(false);
      expect(isAgeBand(badKey)).toBe(false);
      expect(isLearnLayout(badKey)).toBe(false);
    }
  });

  it('normalizes untrusted role arrays deterministically and safely without mutating input', () => {
    const rawInput: unknown[] = [
      'admin',
      ...PROTOTYPE_KEYS,
      'moderator',
      'learner',
      'admin',
      'unknown',
      'LEARNER',
      null,
      undefined,
      42,
      { role: 'admin' },
    ];
    const snapshot = [...rawInput];

    const normalized = normalizeRoles(rawInput);

    expect(normalized).toEqual(['learner', 'moderator', 'admin']);
    expect(rawInput).toEqual(snapshot);
    expect(normalizeRoles([])).toEqual([]);
    expect(normalizeRoles(null as unknown as readonly unknown[])).toEqual([]);
    expect(normalizeRoles({} as unknown as readonly unknown[])).toEqual([]);
  });

  it('enforces exact self-assignable and admin-only role boundaries', () => {
    expect(SELF_ASSIGNABLE_ROLES).toEqual(['parent', 'instructor']);
    expect(ADMIN_ONLY_ROLES).toEqual(['reviewer', 'moderator', 'admin']);

    for (const role of SELF_ASSIGNABLE_ROLES) {
      expect(canSelfAssignRole(role)).toBe(true);
      expect(isAdminOnlyRole(role)).toBe(false);
    }
    for (const role of ADMIN_ONLY_ROLES) {
      expect(canSelfAssignRole(role)).toBe(false);
      expect(isAdminOnlyRole(role)).toBe(true);
    }

    expect(canSelfAssignRole('learner')).toBe(false);
    expect(isAdminOnlyRole('learner')).toBe(false);

    for (const key of PROTOTYPE_KEYS) {
      expect(canSelfAssignRole(key as Role)).toBe(false);
      expect(isAdminOnlyRole(key as Role)).toBe(false);
    }
  });
});

describe('auth domain capabilities and role mutation rules', () => {
  it('verifies ROLE_CAPABILITIES exhaustively across every role and capability', () => {
    const expectedByRole: Record<Role, readonly Capability[]> = {
      learner: ['learn:access', 'profile:edit_self'],
      parent: ['parent:dashboard'],
      instructor: ['instructor:classroom'],
      reviewer: ['curriculum:review'],
      moderator: ['community:moderate'],
      admin: ['admin:roles', 'admin:audit_read', 'admin:feedback'],
    };

    expect(Object.keys(ROLE_CAPABILITIES).sort()).toEqual([...ROLES].sort());

    for (const role of ROLES) {
      expect(ROLE_CAPABILITIES[role]).toEqual(expectedByRole[role]);
      for (const capability of CAPABILITIES) {
        expect(can([role], capability)).toBe(expectedByRole[role].includes(capability));
      }
    }

    expect(can([], 'learn:access')).toBe(false);
    expect(can(['learner', 'instructor'], 'learn:access')).toBe(true);
    expect(can(['learner', 'instructor'], 'instructor:classroom')).toBe(true);
    expect(can(['learner', 'instructor'], 'admin:roles')).toBe(false);
    expect(can(null as unknown as readonly Role[], 'learn:access')).toBe(false);
    expect(can(PROTOTYPE_KEYS as unknown as readonly Role[], 'admin:roles')).toBe(false);

    expect(hasRole(['learner', 'instructor'], 'instructor')).toBe(true);
    expect(hasRole(['learner'], 'admin')).toBe(false);
    expect(hasRole(['learner'], '__proto__' as Role)).toBe(false);
    expect(hasRole(null as unknown as readonly Role[], 'learner')).toBe(false);
  });

  it('blocks privilege escalation and cross-user mutations by non-admins', () => {
    for (const role of SELF_ASSIGNABLE_ROLES) {
      expect(
        validateRoleMutation({
          action: 'grant',
          actorRoles: ['learner'],
          targetRole: role,
          isSelfTarget: true,
        }),
      ).toEqual({ ok: true });

      expect(
        validateRoleMutation({
          action: 'revoke',
          actorRoles: ['learner', role],
          targetRole: role,
          isSelfTarget: true,
        }),
      ).toEqual({ ok: true });

      expect(
        validateRoleMutation({
          action: 'grant',
          actorRoles: ['learner', 'moderator', 'reviewer'],
          targetRole: role,
          isSelfTarget: false,
        }),
      ).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE_MUTATION' });
    }

    for (const forbiddenRole of ['learner', ...ADMIN_ONLY_ROLES] as const) {
      expect(
        validateRoleMutation({
          action: 'grant',
          actorRoles: ['learner', 'parent', 'instructor', 'reviewer', 'moderator'],
          targetRole: forbiddenRole,
          isSelfTarget: true,
        }),
      ).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE_MUTATION' });
    }

    for (const adminRole of ADMIN_ONLY_ROLES) {
      expect(
        validateRoleMutation({
          action: 'revoke',
          actorRoles: ['learner', 'reviewer', 'moderator'],
          targetRole: adminRole,
          isSelfTarget: true,
        }),
      ).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE_MUTATION' });
    }
  });

  it('protects baseline learner role and rejects invalid roles or actions', () => {
    for (const actorRoles of [['learner'] as const, ['learner', 'admin'] as const]) {
      for (const isSelfTarget of [true, false]) {
        expect(
          validateRoleMutation({
            action: 'revoke',
            actorRoles,
            targetRole: 'learner',
            isSelfTarget,
            activeAdminCount: 5,
          }),
        ).toMatchObject({ ok: false, code: 'BASELINE_ROLE_PROTECTED' });
      }
    }

    for (const invalidRole of [...PROTOTYPE_KEYS, 'superadmin', '']) {
      expect(
        validateRoleMutation({
          action: 'grant',
          actorRoles: ['learner', 'admin'],
          targetRole: invalidRole as Role,
          isSelfTarget: false,
        }),
      ).toMatchObject({ ok: false, code: 'INVALID_ROLE' });
    }

    expect(
      validateRoleMutation({
        action: 'promote' as RoleMutationAction,
        actorRoles: ['learner', 'admin'],
        targetRole: 'reviewer',
        isSelfTarget: false,
      }),
    ).toMatchObject({ ok: false, code: 'FORBIDDEN_ROLE_MUTATION' });
  });

  it('enforces last-admin protection while allowing the sole admin to revoke non-admin roles', () => {
    const blockedAdminCounts = [
      undefined,
      1,
      0,
      -1,
      -10,
      1.5,
      2.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];

    for (const count of blockedAdminCounts) {
      for (const isSelfTarget of [true, false]) {
        expect(
          validateRoleMutation({
            action: 'revoke',
            actorRoles: ['learner', 'admin'],
            targetRole: 'admin',
            isSelfTarget,
            activeAdminCount: count,
          }),
        ).toMatchObject({ ok: false, code: 'LAST_ADMIN_PROTECTED' });
      }
    }

    expect(
      validateRoleMutation({
        action: 'revoke',
        actorRoles: ['learner', 'admin'],
        targetRole: 'admin',
        isSelfTarget: true,
        activeAdminCount: 2,
      }),
    ).toEqual({ ok: true });

    for (const role of ['parent', 'instructor', 'reviewer', 'moderator'] as const) {
      expect(
        validateRoleMutation({
          action: 'revoke',
          actorRoles: ['learner', 'parent', 'instructor', 'reviewer', 'moderator', 'admin'],
          targetRole: role,
          isSelfTarget: true,
          activeAdminCount: 1,
        }),
      ).toEqual({ ok: true });
    }

    for (const role of ROLES) {
      expect(
        validateRoleMutation({
          action: 'grant',
          actorRoles: ['learner', 'admin'],
          targetRole: role,
          isSelfTarget: false,
          activeAdminCount: 1,
        }),
      ).toEqual({ ok: true });
    }
  });
});

describe('resolvePostAuthRoute', () => {
  it('preserves safe internal paths including query strings, hashes, and max-length boundary', () => {
    const exactMaxPath = `/${'a'.repeat(MAX_POST_AUTH_ROUTE_LENGTH - 1)}`;

    expect(resolvePostAuthRoute('/')).toBe('/');
    expect(resolvePostAuthRoute('/learn')).toBe('/learn');
    expect(resolvePostAuthRoute('/learn?subject=math&stage=2#stage-1')).toBe(
      '/learn?subject=math&stage=2#stage-1',
    );
    expect(resolvePostAuthRoute('/admin/audit?page=2&role=admin')).toBe(
      '/admin/audit?page=2&role=admin',
    );
    expect(resolvePostAuthRoute(exactMaxPath)).toBe(exactMaxPath);
  });

  it('blocks open-redirect bypass vectors, header injection, encoded slashes, and oversized URLs', () => {
    const payloads: unknown[] = [
      'https://untrusted.example',
      'http://untrusted.example/learn',
      'ftp://untrusted.example/file',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'JAVASCRIPT:alert(1)',
      '/javascript:alert(1)',
      '/https://untrusted.example',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '//untrusted.example',
      '///untrusted.example',
      '/learn//untrusted.example',
      '/\\untrusted.example',
      '\\/untrusted.example',
      '\\untrusted.example',
      '/learn\\untrusted',
      '%2f%2funtrusted.example',
      '/%2f/untrusted.example',
      '/%2Funtrusted.example',
      '/%5cuntrusted.example',
      '/%5Cuntrusted.example',
      '/learn%0d%0aSet-Cookie:a=1',
      '/learn%0aLocation:https://untrusted.example',
      '/learn%00',
      ' https://untrusted.example',
      ' /learn',
      '/learn ',
      '/learn\t',
      '/learn\r\nSet-Cookie: a=1',
      '/learn\nLocation: https://untrusted.example',
      '/learn\u0000',
      '/learn\u007f',
      '/learn\u0085',
      '/learn\u00a0',
      '/learn\ufeff',
      `/${'a'.repeat(MAX_POST_AUTH_ROUTE_LENGTH)}`,
      '',
      null,
      undefined,
      123,
      {},
      ['/learn'],
    ];

    for (const payload of payloads) {
      expect(resolvePostAuthRoute(payload)).toBe(DEFAULT_POST_AUTH_ROUTE);
    }

    expect(resolvePostAuthRoute('https://untrusted.example', '/dashboard')).toBe('/dashboard');
    expect(resolvePostAuthRoute('https://untrusted.example', '//untrusted.example')).toBe(
      DEFAULT_POST_AUTH_ROUTE,
    );
    expect(resolvePostAuthRoute('https://untrusted.example', '/bad\r\nheader')).toBe(
      DEFAULT_POST_AUTH_ROUTE,
    );
  });
});
