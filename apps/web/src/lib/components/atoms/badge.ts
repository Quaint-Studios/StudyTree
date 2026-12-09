import type { Role } from '#lib/domain/auth/index.ts';

export type BadgeTone =
  'brand-solid' | 'brand-soft' | 'neutral' | 'info' | 'warning' | 'error' | 'success';

export const ROLE_BADGE_TONES: Record<Role, BadgeTone> = {
  learner: 'brand-soft',
  parent: 'info',
  instructor: 'brand-soft',
  reviewer: 'neutral',
  moderator: 'warning',
  admin: 'error',
};

export const ROLE_LABELS: Record<Role, string> = {
  learner: 'Learner',
  parent: 'Parent',
  instructor: 'Instructor',
  reviewer: 'Reviewer',
  moderator: 'Moderator',
  admin: 'Admin',
};
