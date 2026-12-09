export const ROLES = ['learner', 'parent', 'instructor', 'reviewer', 'moderator', 'admin'] as const;

export type Role = (typeof ROLES)[number];

export const SELF_ASSIGNABLE_ROLES = ['parent', 'instructor'] as const;
export type SelfAssignableRole = (typeof SELF_ASSIGNABLE_ROLES)[number];

export const ADMIN_ONLY_ROLES = ['reviewer', 'moderator', 'admin'] as const;
export type AdminOnlyRole = (typeof ADMIN_ONLY_ROLES)[number];

export const AGE_BANDS = ['under_13', '13_to_17', '18_plus'] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

export const LEARN_LAYOUTS = ['default', 'compact', 'browse'] as const;
export type LearnLayout = (typeof LEARN_LAYOUTS)[number];

const ROLE_SET: ReadonlySet<string> = new Set(ROLES);
const AGE_BAND_SET: ReadonlySet<string> = new Set(AGE_BANDS);
const LEARN_LAYOUT_SET: ReadonlySet<string> = new Set(LEARN_LAYOUTS);

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && ROLE_SET.has(value);
}

export function isAgeBand(value: unknown): value is AgeBand {
  return typeof value === 'string' && AGE_BAND_SET.has(value);
}

export function isLearnLayout(value: unknown): value is LearnLayout {
  return typeof value === 'string' && LEARN_LAYOUT_SET.has(value);
}

/**
 * Filters and deduplicates untrusted role lists into canonical role order.
 * Safe against non-strings, unknown roles, duplicates, and prototype-pollution keys.
 */
export function normalizeRoles(input: readonly unknown[]): readonly Role[] {
  if (!Array.isArray(input)) {
    return [];
  }
  const seen = new Set<Role>();
  for (const candidate of input) {
    if (isRole(candidate)) {
      seen.add(candidate);
    }
  }
  return ROLES.filter((role) => seen.has(role));
}
