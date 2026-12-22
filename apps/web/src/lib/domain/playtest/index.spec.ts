import { describe, expect, it } from 'vitest';
import {
  buildPlaytestMailtoHref,
  buildPlaytestNoteMessage,
  TRY_CONTACT_EMAIL,
  TRY_MAILTO_HREF,
  TRY_MAILTO_MAX_LENGTH,
  TRY_MAILTO_SUBJECT,
  TRY_OBSERVATION_PROMPTS,
  TRY_PREVIEW_CARDS,
  TRY_THANK_YOU_OPTIONS,
} from './index.ts';

function isPureAscii(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    if (value.charCodeAt(i) > 0x7f) {
      return false;
    }
  }
  return true;
}

describe('playtest observation prompts and preview cards', () => {
  it('exposes 5 plain-English parent observation prompts without technical frame or millisecond jargon', () => {
    expect(TRY_OBSERVATION_PROMPTS).toHaveLength(5);

    const ids = new Set(TRY_OBSERVATION_PROMPTS.map((prompt) => prompt.id));
    expect(ids.size).toBe(5);

    expect(TRY_OBSERVATION_PROMPTS.map((prompt) => prompt.title)).toEqual([
      'Dot flash speed',
      'Doing it without reading',
      'Peek Again & Steady View hint',
      'Lesson length (8 rounds)',
      'Any confusing tap - and what grade to build next',
    ]);

    const combinedText = TRY_OBSERVATION_PROMPTS.map(
      (prompt) => `${prompt.title} ${prompt.detail}`,
    ).join('\n');

    expect(combinedText).not.toContain('1,200 ms');
    expect(combinedText).not.toContain('600 ms');
    expect(combinedText).not.toMatch(/five-frames|ten-frames/i);
    expect(combinedText).toContain('about 1 second');
    expect(combinedText).toContain('half a second');
    expect(combinedText).toContain('5-box and 10-box dot trays');
    expect(isPureAscii(combinedText)).toBe(true);
  });

  it('defines all 3 lightweight 720x450 WebP preview cards with locked canonical asset URLs', () => {
    expect(TRY_PREVIEW_CARDS).toHaveLength(3);

    expect(TRY_PREVIEW_CARDS.map((card) => card.url)).toEqual([
      'https://assets.studytree.org/press/stills/preview-subitizing-720w.webp',
      'https://assets.studytree.org/press/stills/preview-math-catalog-720w.webp',
      'https://assets.studytree.org/press/stills/preview-family-720w.webp',
    ]);

    expect(TRY_PREVIEW_CARDS.map((card) => card.previewKind)).toEqual([
      'subitizing-feedback',
      'math-catalog',
      'family-dashboard',
    ]);

    expect(TRY_PREVIEW_CARDS.map((card) => card.title)).toEqual([
      '1. Calm, untimed practice',
      '2. Math for every age',
      '3. Optional parent controls',
    ]);

    for (const card of TRY_PREVIEW_CARDS) {
      expect(card.width).toBe(720);
      expect(card.height).toBe(450);
      expect(card.url.toLowerCase()).not.toContain('try');
      expect(card.altText.trim().length).toBeGreaterThan(20);
      expect(card.description.trim().length).toBeGreaterThan(15);
      expect(isPureAscii(`${card.title} ${card.description} ${card.altText}`)).toBe(true);
    }
  });
});

describe('playtest note message and mailto URL builders', () => {
  it('formats default placeholders and populated parent note fields cleanly', () => {
    expect(buildPlaytestNoteMessage()).toBe(
      'Hi Kris,\n\n' +
        'Child age / grade: (not entered yet)\n' +
        'Invited by: None\n' +
        `Thank-you preference: ${TRY_THANK_YOU_OPTIONS[0]}\n` +
        'What we noticed / topic we would love next:\n' +
        '(your notes here)',
    );

    expect(
      buildPlaytestNoteMessage({
        childAgeOrGrade: '  5 years old  ',
        invitedBy: '  Maya  ',
        thankYouPreference: 'Volunteer ($0)',
        notes: 'Round 4 felt quick.\nMy 6th grader wants fractions.',
      }),
    ).toBe(
      'Hi Kris,\n\n' +
        'Child age / grade: 5 years old\n' +
        'Invited by: Maya\n' +
        'Thank-you preference: Volunteer ($0)\n' +
        'What we noticed / topic we would love next:\n' +
        'Round 4 felt quick.\nMy 6th grader wants fractions.',
    );
  });

  it('strips ASCII and C1 control characters, neutralizes single-line breaks, and normalizes multiline notes', () => {
    const message = buildPlaytestNoteMessage({
      childAgeOrGrade: '6\u0000 years\r\nold\u0007\t(K)\u007f\u009f',
      invitedBy: 'Alex\nBcc: evil@example.com\u001b',
      thankYouPreference: 'Volunteer\r\n($0)\u0008',
      notes: 'Line 1\u0000\u001b\r\nLine 2\twith tab\r\n\r\n\r\n\r\nLine 3\u007f\u0085  ',
    });

    expect(message).toContain('Child age / grade: 6 years old (K)\n');
    expect(message).toContain('Invited by: Alex Bcc: evil@example.com\n');
    expect(message).toContain('Thank-you preference: Volunteer ($0)\n');
    expect(message).toContain('Line 1\nLine 2 with tab\n\nLine 3');

    for (let i = 0; i < message.length; i += 1) {
      const code = message.charCodeAt(i);
      const allowed =
        code === 0x0a || (code >= 0x20 && code !== 0x7f && (code < 0x80 || code > 0x9f));
      expect(allowed, `unexpected control code ${code}`).toBe(true);
    }
  });

  it('bounds oversized inputs, handles lone UTF-16 surrogates, and keeps mailto URLs safely under the cap without broken percent escapes', () => {
    const denseSpecialNotes = ('100% & ? # = \u20AC / ' + '\uD800' + '\uDC00').repeat(120);
    const href = buildPlaytestMailtoHref({
      childAgeOrGrade: 'A'.repeat(200),
      invitedBy: 'B'.repeat(200),
      thankYouPreference: TRY_THANK_YOU_OPTIONS[0],
      notes: denseSpecialNotes,
    });

    expect(href.startsWith(`mailto:${TRY_CONTACT_EMAIL}?subject=`)).toBe(true);
    expect(href.length).toBeLessThanOrEqual(TRY_MAILTO_MAX_LENGTH);

    // Every percent sign must start a complete two-hex-digit escape sequence.
    const percentMatches = [...href.matchAll(/%([0-9A-Fa-f]{0,2})/g)];
    expect(percentMatches.length).toBeGreaterThan(0);
    for (const match of percentMatches) {
      expect(match[1]).toMatch(/^[0-9A-Fa-f]{2}$/);
    }

    const queryString = href.slice(href.indexOf('?') + 1);
    const params = new URLSearchParams(queryString);
    expect(params.get('subject')).toBe(TRY_MAILTO_SUBJECT);

    const decodedBody = params.get('body');
    expect(decodedBody).not.toBeNull();
    expect(decodedBody?.startsWith('Hi Kris,\n\n')).toBe(true);
    expect(decodedBody?.endsWith('\n...')).toBe(true);

    // Default exported TRY_MAILTO_HREF stays aligned with buildPlaytestMailtoHref().
    expect(TRY_MAILTO_HREF).toBe(buildPlaytestMailtoHref());
    expect(TRY_MAILTO_HREF.length).toBeLessThanOrEqual(TRY_MAILTO_MAX_LENGTH);
  });
});
