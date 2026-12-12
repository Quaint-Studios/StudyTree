import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  SUBITIZING_DEFAULT_SPEC,
  type SubitizingLessonSpec,
} from '#lib/domain/exercises/subitizing/index.ts';
import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';
import SubitizingPage from './+page.svelte';

const guestPageData = {
  user: null,
  roles: [] as Role[],
  isAdmin: false,
  initialTheme: 'system' as const,
  learnLayout: 'default' as const,
};

describe('/learn/math/subitizing SSR contracts', () => {
  it('renders guest markup with review pill, controls, keypad, and no raw scores', () => {
    const { body, head } = render(SubitizingPage, {
      props: { data: guestPageData },
    });

    expect(head).toContain('<title>Subitizing | StudyTree</title>');
    expect(head).toContain('Recognize small quantities at a glance without counting one by one.');

    expect(body).toContain('Subitizing');
    expect(body).toContain('Stage 1 | Lesson 1');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('aria-label="Back to Learn"');
    expect(body).toContain('Learn');

    expect(body).toContain('In Review');
    expect(body).toContain(`href="${SUBITIZING_DEFAULT_SPEC.reviewUrl}"`);
    expect(body).toContain('target="_blank"');
    expect(body).toContain('rel="noopener noreferrer"');
    expect(body).toContain('aria-label="Lesson curriculum note is in review on GitHub"');

    expect(body).toContain('role="radiogroup"');
    expect(body).toContain('Flash');
    expect(body).toContain('Steady');

    expect(body).toContain('role="progressbar"');
    expect(body).toContain('aria-valuenow="1"');
    expect(body).toContain(`aria-valuemax="${SUBITIZING_DEFAULT_SPEC.rounds.length}"`);
    expect(body).toContain(`1 of ${SUBITIZING_DEFAULT_SPEC.rounds.length}`);

    expect(body).toContain('Ready to see how many?');
    expect(body).toContain('Show Dots');

    for (let num = 1; num <= 5; num += 1) {
      expect(body).toContain(`aria-label="Choose ${num}"`);
    }
    expect(body).not.toContain('aria-label="Choose 6"');
    expect(body).not.toContain('Peek Again');

    const visibleText = body.replace(/<[^>]+>/g, ' ');
    expect(visibleText).not.toMatch(/\b\d+\s*%/);
    expect(visibleText).not.toMatch(/\b\d+\s*\/\s*8\b/);
    expect(visibleText).not.toContain('Untimed answering');
    expect(visibleText).not.toContain('Tap a number');
  });

  it('renders signed-in subitizing route markup cleanly with identical lesson chrome', () => {
    const { body } = render(SubitizingPage, {
      props: {
        data: {
          ...guestPageData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
        },
      },
    });

    expect(body).toContain('Subitizing');
    expect(body).toContain('Stage 1 | Lesson 1');
    expect(body).toContain('In Review');
    expect(body).toContain('Ready to see how many?');
    expect(body).toContain('Show Dots');
    expect(body).toContain(`1 of ${SUBITIZING_DEFAULT_SPEC.rounds.length}`);
    expect(body).toContain('aria-label="Choose 1"');
    expect(body).toContain('aria-label="Choose 5"');
  });

  it('omits In Review for released specs and renders frame SVGs accessibly', () => {
    const releasedFrameSpec: SubitizingLessonSpec = {
      ...SUBITIZING_DEFAULT_SPEC,
      reviewStatus: 'released',
      rounds: [
        {
          id: 'r1-five-frame-3-2',
          layout: 'five-frame',
          targetCount: 5,
          parts: [3, 2],
          maxKeys: 5,
          shape: 'cushion',
          flashMs: 800,
          band: 'conceptual',
        },
      ],
    };

    const { body } = render(SubitizingLesson, {
      props: {
        isGuest: false,
        initialSeed: 7,
        spec: releasedFrameSpec,
      },
    });

    expect(body).not.toContain('In Review');
    expect(body).toContain('Five-frame display');
    expect(body).toContain('role="img"');
    expect(body).toContain('1 of 1');
    expect(body).toContain('Show Dots');
  });
});
