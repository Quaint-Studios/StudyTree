import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { STAGE_1_MATH_LESSONS } from '#lib/domain/curriculum/catalog.ts';
import LessonLaunchCard from '#lib/components/molecules/LessonLaunchCard.svelte';
import QuickPreferencesPopover from '#lib/components/molecules/QuickPreferencesPopover.svelte';
import TrackStepCard from '#lib/components/molecules/TrackStepCard.svelte';
import LearnPage from './+page.svelte';

const SUBITIZING_REVIEW_URL = 'https://github.com/Quaint-Studios/StudyTree/issues/1';

const baseGuestData = {
  user: null,
  roles: [] as Role[],
  isAdmin: false,
  initialTheme: 'system' as const,
  initialLayout: 'default' as const,
  learnLayout: 'default' as const,
};

describe('/learn molecules and 3-layout SSR contracts', () => {
  it('LessonLaunchCard renders banner, split, and centered variants with unnumbered titles', () => {
    const readyLesson = STAGE_1_MATH_LESSONS[0];
    const upcomingLesson = STAGE_1_MATH_LESSONS[1];

    const banner = render(LessonLaunchCard, {
      props: { lesson: readyLesson, variant: 'banner' },
    });
    expect(banner.body).toContain('Foundations of Mathematics | Stage 1 | Lesson 1');
    expect(banner.body).toContain('Subitizing');
    expect(banner.body).not.toMatch(/>\s*Ready\s*</);
    expect(banner.body).toContain('In Review');
    expect(banner.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(banner.body).toContain('target="_blank"');
    expect(banner.body).toContain('rel="noopener"');
    expect(banner.body).not.toContain('noreferrer');
    expect(banner.body).toContain('aria-label="Lesson curriculum note is in review on GitHub"');
    expect(banner.body).toContain('Start Lesson');
    expect(banner.body).toContain('href="/learn/math/subitizing"');

    const splitReady = render(LessonLaunchCard, {
      props: { lesson: readyLesson, variant: 'split' },
    });
    expect(splitReady.body).toContain('launch-split');
    expect(splitReady.body).not.toMatch(/>\s*Ready\s*</);
    expect(splitReady.body).toContain('In Review');
    expect(splitReady.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(splitReady.body).toContain('target="_blank"');
    expect(splitReady.body).toContain('rel="noopener"');
    expect(splitReady.body).not.toContain('noreferrer');

    const splitUpcoming = render(LessonLaunchCard, {
      props: { lesson: upcomingLesson, variant: 'split' },
    });
    expect(splitUpcoming.body).toContain('launch-split');
    expect(splitUpcoming.body).toContain('Stage 1 | Lesson 2');
    expect(splitUpcoming.body).toContain('Counting &amp; One-to-One Correspondence');
    expect(splitUpcoming.body).toContain('Soon');
    expect(splitUpcoming.body).not.toMatch(/>\s*Ready\s*</);
    expect(splitUpcoming.body).not.toContain('In Review');
    expect(splitUpcoming.body).not.toContain('Start Lesson');

    const centered = render(LessonLaunchCard, {
      props: { lesson: readyLesson, variant: 'centered' },
    });
    expect(centered.body).toContain('launch-centered');
    expect(centered.body).toContain('Subitizing');
    expect(centered.body).not.toMatch(/>\s*Ready\s*</);
    expect(centered.body).toContain('In Review');
    expect(centered.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(centered.body).toContain('Start Lesson');
  });

  it('TrackStepCard renders all 3 unnumbered Stage 1 Math steps with vertical squircle rail', () => {
    const { body } = render(TrackStepCard, {
      props: { steps: STAGE_1_MATH_LESSONS },
    });

    expect(body).toContain('track-ol');
    expect(body).toContain('Stage 1 | Lesson 1');
    expect(body).toContain('Stage 1 | Lesson 2');
    expect(body).toContain('Stage 1 | Lesson 3');
    expect(body).toContain('Subitizing');
    expect(body).toContain('Counting &amp; One-to-One Correspondence');
    expect(body).toContain('Comparing Quantities');
    expect(body).toContain('Start Lesson');
    expect(body).toContain('href="/learn/math/subitizing"');
    expect(body).not.toMatch(/>\s*Ready\s*</);
    expect(body).toContain('In Review');
    expect(body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(body).toContain('target="_blank"');
    expect(body).toContain('rel="noopener"');
    expect(body).not.toContain('noreferrer');
    expect(body).toContain('aria-label="Lesson curriculum note is in review on GitHub"');
    expect(body).toContain('Soon');
    expect(body).toContain('aria-label="Locked"');
  });

  it('QuickPreferencesPopover shows All Account Settings only when signed in and omits mono echoes', () => {
    const guest = render(QuickPreferencesPopover, {
      props: {
        layout: 'default',
        isSignedIn: false,
        open: true,
        layoutAction: '?/setLayout',
      },
    });

    expect(guest.body).toContain('Quick preferences');
    expect(guest.body).toContain('Layout');
    expect(guest.body).toContain('Default');
    expect(guest.body).toContain('Compact');
    expect(guest.body).toContain('Browse');
    expect(guest.body).toContain('Theme');
    expect(guest.body).toContain('System');
    expect(guest.body).toContain('Light');
    expect(guest.body).toContain('Dark');
    expect(guest.body).toContain('?/setLayout');
    expect(guest.body).not.toContain('All Account Settings');
    expect(guest.body).not.toContain('/account');

    const signedIn = render(QuickPreferencesPopover, {
      props: {
        layout: 'compact',
        isSignedIn: true,
        open: true,
        layoutAction: '?/setLayout',
      },
    });

    expect(signedIn.body).toContain('All Account Settings');
    expect(signedIn.body).toContain('/account');
  });

  it('/learn renders Default, Compact, and Browse SSR layouts cleanly for guests and signed-in users', () => {
    const guestDefault = render(LearnPage, {
      props: {
        data: baseGuestData,
        form: null,
      },
    });
    expect(guestDefault.body).toContain('Start learning');
    expect(guestDefault.body).toContain('What would you like to learn today?');
    expect(guestDefault.body).toContain('Exploring as a guest');
    expect(guestDefault.body).toContain('Create Account');
    expect(guestDefault.body).toContain('Start here');
    expect(guestDefault.body).toContain('Foundations of Mathematics');
    expect(guestDefault.body).toContain('More subjects coming soon');
    expect(guestDefault.body).toContain('Expanding as curriculum grows');
    expect(guestDefault.body).toContain('data-layout="default"');
    expect(guestDefault.body).not.toMatch(/>\s*Ready\s*</);
    expect(guestDefault.body).toContain('In Review');
    expect(guestDefault.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(guestDefault.body).toContain('target="_blank"');
    expect(guestDefault.body).toContain('rel="noopener"');
    expect(guestDefault.body).not.toContain('noreferrer');

    const signedInCompact = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
          initialLayout: 'compact' as const,
          learnLayout: 'compact' as const,
        },
        form: null,
      },
    });
    expect(signedInCompact.body).toContain('Welcome back, Maya Chen');
    expect(signedInCompact.body).not.toContain('Exploring as a guest');
    expect(signedInCompact.body).toContain('data-layout="compact"');
    expect(signedInCompact.body).toContain('role="tablist"');
    expect(signedInCompact.body).toContain('Mathematics');
    expect(signedInCompact.body).toContain('Science');
    expect(signedInCompact.body).toContain('Reading &amp; Literacy');
    expect(signedInCompact.body).toContain('Languages');
    expect(signedInCompact.body).toContain('The Arts &amp; Music');
    expect(signedInCompact.body).not.toMatch(/>\s*Ready\s*</);
    expect(signedInCompact.body).toContain('In Review');
    expect(signedInCompact.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);

    const guestBrowse = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          initialLayout: 'browse' as const,
          learnLayout: 'browse' as const,
        },
        form: null,
      },
    });
    expect(guestBrowse.body).toContain('data-layout="browse"');
    expect(guestBrowse.body).toContain('Subjects');
    expect(guestBrowse.body).toContain('1 available');
    expect(guestBrowse.body).toContain('4 coming soon');
    expect(guestBrowse.body).toContain('Viewing track below');
    expect(guestBrowse.body).toContain('Foundations of Mathematics');
    expect(guestBrowse.body).not.toMatch(/>\s*Ready\s*</);
    expect(guestBrowse.body).toContain('In Review');
    expect(guestBrowse.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
  });
});
