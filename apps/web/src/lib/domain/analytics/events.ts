export const PLAUSIBLE_GOAL_NAMES = [
  'Hero Preview Started',
  'Hero Preview Completed',
  'Hero CTA Click',
  'Lesson Launched',
  'Learn Layout Changed',
  'Theme Changed',
  'Press Kit Downloaded',
  'Press Copy Action',
  'Outbound Link Click',
  'Signup Completed',
  'Easter Egg Triggered',
] as const;

export type AnalyticsEventName = (typeof PLAUSIBLE_GOAL_NAMES)[number];

export type SignupRoleGroup = 'learner' | 'parent' | 'instructor' | 'parent_instructor';

export interface SignupRoleFlags {
  readonly parent: boolean;
  readonly instructor: boolean;
}

export interface AnalyticsEventPropsMap {
  readonly 'Hero Preview Started': {
    readonly subject: 'math';
  };
  readonly 'Hero Preview Completed': {
    readonly subject: 'math';
  };
  readonly 'Hero CTA Click': {
    readonly target: 'start_learning' | 'browse_subjects' | 'open_full_lesson';
  };
  readonly 'Lesson Launched': {
    readonly lesson: 'subitizing';
    readonly source: 'landing' | 'learn_banner' | 'learn_track';
  };
  readonly 'Learn Layout Changed': {
    readonly layout: 'default' | 'compact' | 'browse';
  };
  readonly 'Theme Changed': {
    readonly theme: 'light' | 'dark' | 'system';
  };
  readonly 'Press Kit Downloaded': {
    readonly asset:
      'master_zip' | 'wordmark_svg' | 'wordmark_png' | 'og_card' | 'still' | 'video' | 'icon_pack';
  };
  readonly 'Press Copy Action': {
    readonly item: 'boilerplate_short' | 'boilerplate_long' | 'color_swatch' | 'alt_text';
  };
  readonly 'Outbound Link Click': {
    readonly target: 'github_repo' | 'curriculum_review' | 'quaint_studios';
  };
  readonly 'Signup Completed': {
    readonly role_group: SignupRoleGroup;
  };
  readonly 'Easter Egg Triggered': {
    readonly variant: 'senior' | 'reset';
  };
}

export type AnalyticsEventProps<K extends AnalyticsEventName = AnalyticsEventName> =
  AnalyticsEventPropsMap[K];

type EventPropSchema = ReadonlyMap<string, ReadonlySet<string>>;

const EVENT_PROP_SCHEMAS: ReadonlyMap<AnalyticsEventName, EventPropSchema> = new Map<
  AnalyticsEventName,
  EventPropSchema
>([
  ['Hero Preview Started', new Map([['subject', new Set(['math'])]])],
  ['Hero Preview Completed', new Map([['subject', new Set(['math'])]])],
  [
    'Hero CTA Click',
    new Map([['target', new Set(['start_learning', 'browse_subjects', 'open_full_lesson'])]]),
  ],
  [
    'Lesson Launched',
    new Map([
      ['lesson', new Set(['subitizing'])],
      ['source', new Set(['landing', 'learn_banner', 'learn_track'])],
    ]),
  ],
  ['Learn Layout Changed', new Map([['layout', new Set(['default', 'compact', 'browse'])]])],
  ['Theme Changed', new Map([['theme', new Set(['light', 'dark', 'system'])]])],
  [
    'Press Kit Downloaded',
    new Map([
      [
        'asset',
        new Set([
          'master_zip',
          'wordmark_svg',
          'wordmark_png',
          'og_card',
          'still',
          'video',
          'icon_pack',
        ]),
      ],
    ]),
  ],
  [
    'Press Copy Action',
    new Map([
      ['item', new Set(['boilerplate_short', 'boilerplate_long', 'color_swatch', 'alt_text'])],
    ]),
  ],
  [
    'Outbound Link Click',
    new Map([['target', new Set(['github_repo', 'curriculum_review', 'quaint_studios'])]]),
  ],
  [
    'Signup Completed',
    new Map([['role_group', new Set(['learner', 'parent', 'instructor', 'parent_instructor'])]]),
  ],
  ['Easter Egg Triggered', new Map([['variant', new Set(['senior', 'reset'])]])],
]);

const FORBIDDEN_PROP_KEYS: ReadonlySet<string> = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function isAnalyticsEventName(value: unknown): value is AnalyticsEventName {
  return typeof value === 'string' && EVENT_PROP_SCHEMAS.has(value as AnalyticsEventName);
}

/**
 * Maps self-selected adult signup role checkboxes into a single coarse anonymous
 * cohort label without exposing individual account metadata.
 */
export function resolveSignupRoleGroup(flags: SignupRoleFlags): SignupRoleGroup {
  if (flags.parent && flags.instructor) {
    return 'parent_instructor';
  }
  if (flags.parent) {
    return 'parent';
  }
  if (flags.instructor) {
    return 'instructor';
  }
  return 'learner';
}

/**
 * Validates an event name and its property payload against the strict anonymous
 * allowlist. Rejects unknown events, extra or PII keys, prototype-pollution keys,
 * and out-of-domain property values. Returns a frozen allowlisted object or null.
 */
export function validateAnalyticsEvent(
  name: unknown,
  props: unknown,
): Readonly<Record<string, string>> | null {
  if (!isAnalyticsEventName(name)) {
    return null;
  }
  if (!isPlainObject(props)) {
    return null;
  }

  const schema = EVENT_PROP_SCHEMAS.get(name);
  if (!schema) {
    return null;
  }

  const ownKeys = Reflect.ownKeys(props);
  if (ownKeys.length !== schema.size) {
    return null;
  }

  const validated: Record<string, string> = {};
  for (const key of ownKeys) {
    if (typeof key !== 'string' || FORBIDDEN_PROP_KEYS.has(key)) {
      return null;
    }
    const allowedValues = schema.get(key);
    if (!allowedValues) {
      return null;
    }
    const rawValue = props[key];
    if (typeof rawValue !== 'string' || !allowedValues.has(rawValue)) {
      return null;
    }
    validated[key] = rawValue;
  }

  return Object.freeze(validated);
}
