import {
  getSafeAssetUrl,
  type PressScreenshotPreviewKind,
} from '#lib/domain/press/press-kit-data.ts';

export interface PlaytestObservationPrompt {
  readonly id: string;
  readonly title: string;
  readonly detail: string;
}

export const TRY_THANK_YOU_OPTIONS = Object.freeze([
  '~$35 thank-you (PayPal / Cash App / cash)',
  'Volunteer ($0)',
] as const);

export type PlaytestThankYouOption = (typeof TRY_THANK_YOU_OPTIONS)[number];

export interface PlaytestNoteInput {
  readonly childAgeOrGrade?: string;
  readonly invitedBy?: string;
  readonly thankYouPreference?: string;
  readonly notes?: string;
}

export interface PlaytestPreviewCard {
  readonly id: string;
  readonly previewKind: PressScreenshotPreviewKind;
  readonly title: string;
  readonly description: string;
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly altText: string;
}

export const TRY_PAGE_URL = 'https://studytree.org/try';
export const TRY_CONTACT_EMAIL = 'contact@studytree.org';
export const TRY_MAILTO_SUBJECT = 'StudyTree Parent Playtest';
export const TRY_MAILTO_MAX_LENGTH = 1800;
export const TRY_VOICEMAIL_DISPLAY = '+1 (813) 773-3339';
export const TRY_VOICEMAIL_TEL_HREF = 'tel:+18137733339';
export const TRY_VOICEMAIL_NOTE =
  'Voicemail available anytime; live calls are not answered on Tuesdays and Thursdays.';

const MAX_SHORT_FIELD_LENGTH = 80;
const MAX_NOTES_FIELD_LENGTH = 1000;
const DEFAULT_AGE_PLACEHOLDER = '(not entered yet)';
const DEFAULT_INVITED_BY_PLACEHOLDER = 'None';
const DEFAULT_NOTES_PLACEHOLDER = '(your notes here)';
const MAILTO_TRUNCATION_SUFFIX = '\n...';

function stripLoneSurrogates(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += value[i] + value[i + 1];
        i += 1;
      }
      continue;
    }
    if (code >= 0xdc00 && code <= 0xdfff) {
      continue;
    }
    out += value[i];
  }
  return out;
}

function isDisallowedControlCode(code: number, allowNewline: boolean): boolean {
  if (allowNewline && code === 0x0a) {
    return false;
  }
  return code <= 0x1f || (code >= 0x7f && code <= 0x9f);
}

function sliceByCodePoints(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  const points = Array.from(value);
  return points.length <= maxLength ? value : points.slice(0, maxLength).join('');
}

function sanitizeSingleLine(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  const safe = stripLoneSurrogates(value);
  let out = '';
  for (let i = 0; i < safe.length; i += 1) {
    const code = safe.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d) {
      out += ' ';
    } else if (!isDisallowedControlCode(code, false)) {
      out += safe[i];
    }
  }
  const collapsed = out.replace(/ {2,}/g, ' ').trim();
  return sliceByCodePoints(collapsed, maxLength).trim();
}

function sanitizeMultiline(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  const normalized = stripLoneSurrogates(value).replace(/\r\n?/g, '\n');
  let out = '';
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code === 0x09) {
      out += ' ';
    } else if (!isDisallowedControlCode(code, true)) {
      out += normalized[i];
    }
  }
  const cleaned = out
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return sliceByCodePoints(cleaned, maxLength).trim();
}

/**
 * Formats a sanitized, length-bounded plain-text parent playtest note suitable
 * for copying into webmail or opening in a local email client.
 */
export function buildPlaytestNoteMessage(input: PlaytestNoteInput = {}): string {
  const childAge =
    sanitizeSingleLine(input.childAgeOrGrade, MAX_SHORT_FIELD_LENGTH) || DEFAULT_AGE_PLACEHOLDER;
  const invitedBy =
    sanitizeSingleLine(input.invitedBy, MAX_SHORT_FIELD_LENGTH) || DEFAULT_INVITED_BY_PLACEHOLDER;
  const thankYou =
    sanitizeSingleLine(input.thankYouPreference, MAX_SHORT_FIELD_LENGTH) ||
    TRY_THANK_YOU_OPTIONS[0];
  const notes = sanitizeMultiline(input.notes, MAX_NOTES_FIELD_LENGTH) || DEFAULT_NOTES_PLACEHOLDER;

  return (
    'Hi Kris,\n\n' +
    `Child age / grade: ${childAge}\n` +
    `Invited by: ${invitedBy}\n` +
    `Thank-you preference: ${thankYou}\n` +
    `What we noticed / topic we would love next:\n${notes}`
  );
}

/**
 * Builds a bounded `mailto:` href whose total length stays below common OS and
 * browser URL caps without ever cutting inside a percent-encoded sequence.
 */
export function buildPlaytestMailtoHref(input: PlaytestNoteInput = {}): string {
  const prefix =
    `mailto:${TRY_CONTACT_EMAIL}?subject=` + encodeURIComponent(TRY_MAILTO_SUBJECT) + '&body=';
  const message = buildPlaytestNoteMessage(input);
  const maxEncodedBodyLength = Math.max(0, TRY_MAILTO_MAX_LENGTH - prefix.length);
  const encodedFull = encodeURIComponent(message);

  if (encodedFull.length <= maxEncodedBodyLength) {
    return `${prefix}${encodedFull}`;
  }

  const encodedSuffix = encodeURIComponent(MAILTO_TRUNCATION_SUFFIX);
  const budget = Math.max(0, maxEncodedBodyLength - encodedSuffix.length);
  let acc = '';
  let encodedLen = 0;

  for (const cp of Array.from(message)) {
    const pieceLen = encodeURIComponent(cp).length;
    if (encodedLen + pieceLen > budget) {
      break;
    }
    acc += cp;
    encodedLen += pieceLen;
  }

  const bounded = `${acc.trimEnd()}${MAILTO_TRUNCATION_SUFFIX}`;
  return `${prefix}${encodeURIComponent(bounded)}`;
}

export const TRY_MAILTO_HREF = buildPlaytestMailtoHref();

export const TRY_OBSERVATION_PROMPTS: readonly PlaytestObservationPrompt[] = Object.freeze([
  {
    id: 'flash-window-pacing',
    title: 'Dot flash speed',
    detail:
      'The dots flash for about 1 second at first and speed up to half a second. Did that feel comfortable, too fast, or too slow?',
  },
  {
    id: 'pre-reader-independence',
    title: 'Doing it without reading',
    detail:
      'After Round 1, could a young child keep going without an adult reading the screen aloud?',
  },
  {
    id: 'peek-and-steady-nudge',
    title: 'Peek Again & Steady View hint',
    detail:
      'When a child tapped Peek Again a few times, did the hint to switch to Steady View help or get in the way?',
  },
  {
    id: 'session-length-frame-split',
    title: 'Lesson length (8 rounds)',
    detail:
      'Did 8 rounds (5-box and 10-box dot trays for numbers 1 to 8) hold attention, or would two shorter lessons feel better?',
  },
  {
    id: 'friction-and-next-topic',
    title: 'Any confusing tap - and what grade to build next',
    detail:
      'Where did you or your child hesitate? If your child is older, what math topic would help them most in the next 1 to 2 months?',
  },
]);

export const TRY_PREVIEW_CARDS: readonly PlaytestPreviewCard[] = Object.freeze([
  {
    id: 'preview-subitizing-720w',
    previewKind: 'subitizing-feedback',
    title: '1. Calm, untimed practice',
    description: 'Built for kids ages 3 to 7 with zero ads, timers, or pop-ups.',
    url: getSafeAssetUrl('press/stills/preview-subitizing-720w.webp'),
    width: 720,
    height: 450,
    altText:
      'StudyTree Stage 1 Subitizing practice screen showing dot counters inside a framed tray above a clean number keypad with zero ads or timers.',
  },
  {
    id: 'preview-math-catalog-720w',
    previewKind: 'math-catalog',
    title: '2. Math for every age',
    description: 'Parents of older kids can browse all 6 stages and tell us what to build next.',
    url: getSafeAssetUrl('press/stills/preview-math-catalog-720w.webp'),
    width: 720,
    height: 450,
    altText:
      'StudyTree 77-course Mathematics catalog spanning 6 developmental stages from early childhood through graduate study with stage filters and search.',
  },
  {
    id: 'preview-family-720w',
    previewKind: 'family-dashboard',
    title: '3. Optional parent controls',
    description: 'Free account unlocks child profiles and progress tracking across devices.',
    url: getSafeAssetUrl('press/stills/preview-family-720w.webp'),
    width: 720,
    height: 450,
    altText:
      'StudyTree Family and Child Profiles dashboard showing optional parent-managed child profiles, exit lock settings, and consent controls.',
  },
]);
