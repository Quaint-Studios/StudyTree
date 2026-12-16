export const FEEDBACK_TOPICS = ['feedback', 'bug', 'curriculum', 'hello'] as const;
export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number];

export const FEEDBACK_TOPIC_LABELS: Readonly<Record<FeedbackTopic, string>> = Object.freeze({
  feedback: 'Feedback',
  bug: 'Bug or issue',
  curriculum: 'Curriculum idea',
  hello: 'Just saying hi',
});

export const FEEDBACK_THREAD_STATUSES = ['open', 'closed'] as const;
export type FeedbackThreadStatus = (typeof FEEDBACK_THREAD_STATUSES)[number];

export const FEEDBACK_SENDER_ROLES = ['user', 'admin'] as const;
export type FeedbackSenderRole = (typeof FEEDBACK_SENDER_ROLES)[number];

export const FEEDBACK_TEAM_DISPLAY_NAME = 'StudyTree Team' as const;

export const MAX_OPEN_FEEDBACK_THREADS = 3;
export const MAX_TOTAL_FEEDBACK_THREADS = 20;
export const MAX_MESSAGES_PER_THREAD = 50;
export const MAX_FEEDBACK_MESSAGE_LENGTH = 2000;

export const FEEDBACK_RETENTION_DAYS = 365;
export const FEEDBACK_REPLY_EMAIL_COOLDOWN_MS = 15 * 60 * 1000;

export const REDACTED_MESSAGE_PLACEHOLDER =
  '[Message removed by admin to protect personal information]';

export const FEEDBACK_AUTO_PURGE_SETTING_KEY = 'feedback_auto_purge_enabled' as const;

export interface CreateFeedbackThreadInput {
  readonly topic: FeedbackTopic;
  readonly body: string;
  readonly notifyByEmail: boolean;
}

export interface FeedbackMessageInput {
  readonly body: string;
}

export type SanitizeFeedbackBodyResult =
  { readonly ok: true; readonly body: string } | { readonly ok: false; readonly error: string };

export type ParseCreateThreadResult =
  | { readonly ok: true; readonly data: CreateFeedbackThreadInput }
  | { readonly ok: false; readonly error: string };

export type ParseFeedbackMessageResult =
  | { readonly ok: true; readonly data: FeedbackMessageInput }
  | { readonly ok: false; readonly error: string };

const FEEDBACK_TOPIC_SET: ReadonlySet<string> = new Set(FEEDBACK_TOPICS);
const FEEDBACK_THREAD_STATUS_SET: ReadonlySet<string> = new Set(FEEDBACK_THREAD_STATUSES);
const FEEDBACK_SENDER_ROLE_SET: ReadonlySet<string> = new Set(FEEDBACK_SENDER_ROLES);

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const ALLOWED_CREATE_THREAD_KEYS: ReadonlySet<string> = new Set(['topic', 'body', 'notifyByEmail']);

const ALLOWED_MESSAGE_KEYS: ReadonlySet<string> = new Set(['body']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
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

function isStrippedControlOrBidiCode(code: number): boolean {
  if (code === 0x0a) {
    return false;
  }
  if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
    return true;
  }
  if (
    code === 0x061c ||
    code === 0x200e ||
    code === 0x200f ||
    (code >= 0x202a && code <= 0x202e) ||
    (code >= 0x2066 && code <= 0x2069) ||
    code === 0xfeff
  ) {
    return true;
  }
  return false;
}

export function isFeedbackTopic(value: unknown): value is FeedbackTopic {
  return typeof value === 'string' && FEEDBACK_TOPIC_SET.has(value);
}

export function isFeedbackThreadStatus(value: unknown): value is FeedbackThreadStatus {
  return typeof value === 'string' && FEEDBACK_THREAD_STATUS_SET.has(value);
}

export function isFeedbackSenderRole(value: unknown): value is FeedbackSenderRole {
  return typeof value === 'string' && FEEDBACK_SENDER_ROLE_SET.has(value);
}

/**
 * Normalizes and validates plain-text feedback message content.
 * Collapses CRLF/CR to LF, replaces tabs with spaces, strips C0/C1 control characters
 * (except LF) and Unicode BiDi override/isolate controls, trims surrounding whitespace,
 * and enforces a 1..2000 character bound.
 */
export function sanitizeFeedbackBody(raw: unknown): SanitizeFeedbackBodyResult {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Please write a short message before sending.' };
  }

  const normalizedNewlines = raw.normalize('NFC').replace(/\r\n?/g, '\n');
  let cleaned = '';
  for (let i = 0; i < normalizedNewlines.length; i += 1) {
    const code = normalizedNewlines.charCodeAt(i);
    if (code === 0x09) {
      cleaned += ' ';
      continue;
    }
    if (isStrippedControlOrBidiCode(code)) {
      continue;
    }
    cleaned += normalizedNewlines[i];
  }

  const trimmed = cleaned.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'Please write a short message before sending.' };
  }

  if (trimmed.length > MAX_FEEDBACK_MESSAGE_LENGTH) {
    return {
      ok: false,
      error: 'Please keep your message under 2,000 characters.',
    };
  }

  return { ok: true, body: trimmed };
}

/**
 * Strictly validates an untrusted feedback thread creation payload against an allowlisted schema.
 */
export function parseCreateThreadInput(raw: unknown): ParseCreateThreadResult {
  const checked = checkPlainObjectKeys(raw, ALLOWED_CREATE_THREAD_KEYS);
  if (!checked.ok) {
    return checked;
  }

  const record = checked.record;
  const rawTopic = Object.prototype.hasOwnProperty.call(record, 'topic') ? record.topic : undefined;
  const topic: FeedbackTopic = rawTopic === undefined ? 'feedback' : (rawTopic as FeedbackTopic);
  if (!isFeedbackTopic(topic)) {
    return { ok: false, error: 'Please choose a valid topic.' };
  }

  const rawBody = Object.prototype.hasOwnProperty.call(record, 'body') ? record.body : undefined;
  const bodyResult = sanitizeFeedbackBody(rawBody);
  if (!bodyResult.ok) {
    return bodyResult;
  }

  const rawNotify = Object.prototype.hasOwnProperty.call(record, 'notifyByEmail')
    ? record.notifyByEmail
    : undefined;
  if (rawNotify !== undefined && typeof rawNotify !== 'boolean') {
    return { ok: false, error: 'Email notification preference must be a boolean.' };
  }

  return {
    ok: true,
    data: {
      topic,
      body: bodyResult.body,
      notifyByEmail: rawNotify ?? false,
    },
  };
}

/**
 * Strictly validates an untrusted feedback message payload against an allowlisted schema.
 */
export function parseFeedbackMessageInput(raw: unknown): ParseFeedbackMessageResult {
  const checked = checkPlainObjectKeys(raw, ALLOWED_MESSAGE_KEYS);
  if (!checked.ok) {
    return checked;
  }

  const record = checked.record;
  const rawBody = Object.prototype.hasOwnProperty.call(record, 'body') ? record.body : undefined;
  const bodyResult = sanitizeFeedbackBody(rawBody);
  if (!bodyResult.ok) {
    return bodyResult;
  }

  return {
    ok: true,
    data: {
      body: bodyResult.body,
    },
  };
}
