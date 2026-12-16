import { ADMIN_ONLY_ROLES, SELF_ASSIGNABLE_ROLES, isRole, type Role } from './roles.ts';

export const CAPABILITIES = [
  'learn:access',
  'profile:edit_self',
  'parent:dashboard',
  'instructor:classroom',
  'curriculum:review',
  'community:moderate',
  'admin:roles',
  'admin:audit_read',
  'admin:feedback',
] as const;

export type Capability = (typeof CAPABILITIES)[number];

export const ROLE_CAPABILITIES: Record<Role, readonly Capability[]> = {
  learner: ['learn:access', 'profile:edit_self'],
  parent: ['parent:dashboard'],
  instructor: ['instructor:classroom'],
  reviewer: ['curriculum:review'],
  moderator: ['community:moderate'],
  admin: ['admin:roles', 'admin:audit_read', 'admin:feedback'],
};

export type RoleMutationAction = 'grant' | 'revoke';

export interface RoleMutationCheck {
  readonly action: RoleMutationAction;
  readonly actorRoles: readonly Role[];
  readonly targetRole: Role;
  readonly isSelfTarget: boolean;
  readonly activeAdminCount?: number;
}

export type RoleMutationErrorCode =
  'INVALID_ROLE' | 'BASELINE_ROLE_PROTECTED' | 'FORBIDDEN_ROLE_MUTATION' | 'LAST_ADMIN_PROTECTED';

export interface RoleMutationFailure {
  readonly ok: false;
  readonly code: RoleMutationErrorCode;
  readonly message: string;
}

export type RoleMutationDecision = { readonly ok: true } | RoleMutationFailure;

export const DEFAULT_POST_AUTH_ROUTE = '/learn';
export const MAX_POST_AUTH_ROUTE_LENGTH = 2048;

const SELF_ASSIGNABLE_ROLE_SET: ReadonlySet<string> = new Set(SELF_ASSIGNABLE_ROLES);
const ADMIN_ONLY_ROLE_SET: ReadonlySet<string> = new Set(ADMIN_ONLY_ROLES);
const INTERNAL_ROUTE_ORIGIN = 'https://studytree.invalid';
const ENCODED_UNSAFE_PATTERN = /%(?:2f|5c|00|0a|0d)/i;
const LEADING_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

function hasControlOrWhitespaceChar(value: string): boolean {
  if (/\s/.test(value)) {
    return true;
  }
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function isSafeInternalRoute(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  if (value.length === 0 || value.length > MAX_POST_AUTH_ROUTE_LENGTH) {
    return false;
  }
  if (!value.startsWith('/') || value.startsWith('//')) {
    return false;
  }
  if (hasControlOrWhitespaceChar(value)) {
    return false;
  }
  if (value.includes('\\') || ENCODED_UNSAFE_PATTERN.test(value)) {
    return false;
  }

  const queryOrHashIndex = value.search(/[?#]/);
  const rawPath = queryOrHashIndex === -1 ? value : value.slice(0, queryOrHashIndex);
  if (rawPath.includes('//') || LEADING_SCHEME_PATTERN.test(rawPath.slice(1))) {
    return false;
  }

  try {
    const parsed = new URL(value, INTERNAL_ROUTE_ORIGIN);
    if (parsed.origin !== INTERNAL_ROUTE_ORIGIN) {
      return false;
    }
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function hasRole(roles: readonly Role[], role: Role): boolean {
  if (!Array.isArray(roles) || !isRole(role)) {
    return false;
  }
  return roles.includes(role);
}

export function can(roles: readonly Role[], capability: Capability): boolean {
  if (!Array.isArray(roles)) {
    return false;
  }
  for (const role of roles) {
    if (isRole(role) && Object.hasOwn(ROLE_CAPABILITIES, role)) {
      if (ROLE_CAPABILITIES[role].includes(capability)) {
        return true;
      }
    }
  }
  return false;
}

export function canSelfAssignRole(role: Role): boolean {
  return typeof role === 'string' && SELF_ASSIGNABLE_ROLE_SET.has(role);
}

export function isAdminOnlyRole(role: Role): boolean {
  return typeof role === 'string' && ADMIN_ONLY_ROLE_SET.has(role);
}

/**
 * Validates whether an actor may grant or revoke a role under RBAC and last-admin invariants.
 */
export function validateRoleMutation(input: RoleMutationCheck): RoleMutationDecision {
  if (input.action !== 'grant' && input.action !== 'revoke') {
    return {
      ok: false,
      code: 'FORBIDDEN_ROLE_MUTATION',
      message: 'Invalid role mutation action.',
    };
  }

  if (!isRole(input.targetRole)) {
    return {
      ok: false,
      code: 'INVALID_ROLE',
      message: 'Unknown target role.',
    };
  }

  if (input.action === 'revoke' && input.targetRole === 'learner') {
    return {
      ok: false,
      code: 'BASELINE_ROLE_PROTECTED',
      message: 'The baseline learner role cannot be revoked.',
    };
  }

  const actorIsAdmin = can(input.actorRoles, 'admin:roles');
  if (!actorIsAdmin) {
    const allowedSelfMutation = input.isSelfTarget && canSelfAssignRole(input.targetRole);
    if (!allowedSelfMutation) {
      return {
        ok: false,
        code: 'FORBIDDEN_ROLE_MUTATION',
        message: 'Only administrators may modify this role.',
      };
    }
    return { ok: true };
  }

  if (input.action === 'revoke' && input.targetRole === 'admin') {
    const count = input.activeAdminCount;
    if (typeof count !== 'number' || !Number.isInteger(count) || count <= 1) {
      return {
        ok: false,
        code: 'LAST_ADMIN_PROTECTED',
        message: 'Cannot revoke the admin role from the last active administrator.',
      };
    }
  }

  return { ok: true };
}

/**
 * Validates a post-authentication redirect target, allowing only safe internal relative paths.
 */
export function resolvePostAuthRoute(
  requested: unknown,
  fallback: string = DEFAULT_POST_AUTH_ROUTE,
): string {
  const safeFallback = isSafeInternalRoute(fallback) ? fallback : DEFAULT_POST_AUTH_ROUTE;
  return isSafeInternalRoute(requested) ? requested : safeFallback;
}
