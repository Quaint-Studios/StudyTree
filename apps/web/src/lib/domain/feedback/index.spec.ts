import { describe, expect, it } from 'vitest';
import {
  FEEDBACK_AUTO_PURGE_SETTING_KEY,
  FEEDBACK_REPLY_EMAIL_COOLDOWN_MS,
  FEEDBACK_RETENTION_DAYS,
  FEEDBACK_SENDER_ROLES,
  FEEDBACK_TEAM_DISPLAY_NAME,
  FEEDBACK_THREAD_STATUSES,
  FEEDBACK_TOPICS,
  FEEDBACK_TOPIC_LABELS,
  MAX_FEEDBACK_MESSAGE_LENGTH,
  MAX_MESSAGES_PER_THREAD,
  MAX_OPEN_FEEDBACK_THREADS,
  MAX_TOTAL_FEEDBACK_THREADS,
  REDACTED_MESSAGE_PLACEHOLDER,
  isFeedbackSenderRole,
  isFeedbackThreadStatus,
  isFeedbackTopic,
  parseCreateThreadInput,
  parseFeedbackMessageInput,
  sanitizeFeedbackBody,
} from './index.ts';

const PROTOTYPE_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf'];

describe('feedback domain constants and type guards', () => {
  it('defines canonical constants, labels, and bounds', () => {
    expect(FEEDBACK_TOPICS).toEqual(['feedback', 'bug', 'curriculum', 'hello']);
    expect(FEEDBACK_TOPIC_LABELS).toEqual({
      feedback: 'Feedback',
      bug: 'Bug or issue',
      curriculum: 'Curriculum idea',
      hello: 'Just saying hi',
    });
    expect(FEEDBACK_THREAD_STATUSES).toEqual(['open', 'closed']);
    expect(FEEDBACK_SENDER_ROLES).toEqual(['user', 'admin']);
    expect(FEEDBACK_TEAM_DISPLAY_NAME).toBe('StudyTree Team');
    expect(MAX_OPEN_FEEDBACK_THREADS).toBe(3);
    expect(MAX_TOTAL_FEEDBACK_THREADS).toBe(20);
    expect(MAX_MESSAGES_PER_THREAD).toBe(50);
    expect(MAX_FEEDBACK_MESSAGE_LENGTH).toBe(2000);
    expect(FEEDBACK_RETENTION_DAYS).toBe(365);
    expect(FEEDBACK_REPLY_EMAIL_COOLDOWN_MS).toBe(15 * 60 * 1000);
    expect(REDACTED_MESSAGE_PLACEHOLDER).toBe(
      '[Message removed by admin to protect personal information]',
    );
    expect(FEEDBACK_AUTO_PURGE_SETTING_KEY).toBe('feedback_auto_purge_enabled');
  });

  it('validates topics, statuses, and sender roles while rejecting prototype keys', () => {
    for (const topic of FEEDBACK_TOPICS) {
      expect(isFeedbackTopic(topic)).toBe(true);
    }
    for (const status of FEEDBACK_THREAD_STATUSES) {
      expect(isFeedbackThreadStatus(status)).toBe(true);
    }
    for (const role of FEEDBACK_SENDER_ROLES) {
      expect(isFeedbackSenderRole(role)).toBe(true);
    }

    for (const bad of [...PROTOTYPE_KEYS, '', 'FEEDBACK', 'general', null, undefined, 123, {}]) {
      expect(isFeedbackTopic(bad)).toBe(false);
      expect(isFeedbackThreadStatus(bad)).toBe(false);
      expect(isFeedbackSenderRole(bad)).toBe(false);
    }
  });
});

describe('sanitizeFeedbackBody', () => {
  it('collapses CRLF/CR to LF, strips C0/C1 control and BiDi override characters, and preserves clean newlines', () => {
    const raw =
      '  Hello\u0000\u0007\tteam!\r\nLine\u202e two\u2066\u2069\rLine\u001f\u007f\u0085 three\ufeff  ';
    const result = sanitizeFeedbackBody(raw);
    expect(result).toEqual({
      ok: true,
      body: 'Hello team!\nLine two\nLine three',
    });
  });

  it('accepts exact 2000-character body and rejects empty, control-only, non-string, and 2001-character bodies', () => {
    const exactMax = 'a'.repeat(MAX_FEEDBACK_MESSAGE_LENGTH);
    expect(sanitizeFeedbackBody(exactMax)).toEqual({ ok: true, body: exactMax });

    const tooLong = 'a'.repeat(MAX_FEEDBACK_MESSAGE_LENGTH + 1);
    expect(sanitizeFeedbackBody(tooLong).ok).toBe(false);

    for (const bad of [
      '',
      '   \r\n\t  ',
      '\u0000\u202e\u2066\ufeff',
      null,
      undefined,
      42,
      { text: 'hi' },
      ['hi'],
    ]) {
      expect(sanitizeFeedbackBody(bad).ok).toBe(false);
    }
  });
});

describe('parseCreateThreadInput and parseFeedbackMessageInput', () => {
  it('parses valid thread creation and reply payloads and defaults optional fields', () => {
    expect(parseCreateThreadInput({ body: '  Great math lesson!  ' })).toEqual({
      ok: true,
      data: {
        topic: 'feedback',
        body: 'Great math lesson!',
        notifyByEmail: false,
      },
    });

    expect(
      parseCreateThreadInput({
        topic: 'curriculum',
        body: 'Could we add fractions next?\r\nThanks!',
        notifyByEmail: true,
      }),
    ).toEqual({
      ok: true,
      data: {
        topic: 'curriculum',
        body: 'Could we add fractions next?\nThanks!',
        notifyByEmail: true,
      },
    });

    const nullProtoPayload = Object.create(null) as Record<string, unknown>;
    nullProtoPayload.topic = 'bug';
    nullProtoPayload.body = 'Button overlap on small screen';
    expect(parseCreateThreadInput(nullProtoPayload)).toEqual({
      ok: true,
      data: {
        topic: 'bug',
        body: 'Button overlap on small screen',
        notifyByEmail: false,
      },
    });

    expect(parseFeedbackMessageInput({ body: '  Follow-up detail  ' })).toEqual({
      ok: true,
      data: { body: 'Follow-up detail' },
    });
  });

  it('rejects prototype pollution, unknown properties, symbol keys, non-plain objects, and bad field types', () => {
    const pollutedProto = JSON.parse('{"topic":"feedback","body":"Hello","__proto__":{"x":1}}');
    const pollutedCtor = { topic: 'feedback', body: 'Hello', constructor: 'evil' };
    const unknownKey = { topic: 'feedback', body: 'Hello', role: 'admin' };
    const symbolPayload: Record<PropertyKey, unknown> = { body: 'Hello' };
    symbolPayload[Symbol('extra')] = true;

    for (const hostile of [
      null,
      undefined,
      'string',
      ['body'],
      new Date(),
      pollutedProto,
      pollutedCtor,
      unknownKey,
      symbolPayload,
      { topic: 'invalid', body: 'Hello' },
      { topic: 'feedback', body: 'Hello', notifyByEmail: 'yes' },
      { topic: 'feedback', body: '   ' },
    ]) {
      expect(parseCreateThreadInput(hostile).ok).toBe(false);
    }

    const pollutedMessage = JSON.parse('{"body":"Hello","__proto__":{"admin":true}}');
    for (const hostile of [
      null,
      undefined,
      'Hello',
      ['Hello'],
      new Map(),
      pollutedMessage,
      { body: 'Hello', extra: 1 },
      symbolPayload,
      { body: '' },
      { body: 'x'.repeat(MAX_FEEDBACK_MESSAGE_LENGTH + 1) },
    ]) {
      expect(parseFeedbackMessageInput(hostile).ok).toBe(false);
    }
  });
});
