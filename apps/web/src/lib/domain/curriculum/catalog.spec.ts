import { describe, expect, it } from 'vitest';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import {
  DEVELOPMENTAL_STAGES,
  DRAWER_CURRICULUM_ITEMS,
  LANDING_FAQS,
  LANDING_PILLARS,
  LEARN_LAYOUT_OPTIONS,
  STAGE_1_MATH_LESSONS,
  SUBJECTS,
  getActiveSubjects,
  getExternalLinkRel,
  getFeaturedLesson,
  getSafeReviewUrl,
  getSubjectById,
  getUpcomingSubjects,
  isOwnedStudyTreeUrl,
} from './catalog.ts';

describe('curriculum catalog', () => {
  it('exposes canonical subjects with Mathematics In Progress and 4 upcoming subjects', () => {
    expect(SUBJECTS).toHaveLength(5);
    const active = getActiveSubjects();
    const upcoming = getUpcomingSubjects();

    expect(active).toHaveLength(1);
    expect(active[0].id).toBe('math');
    expect(active[0].title).toBe('Mathematics');
    expect(active[0].statusLabel).toBe('In Progress');
    expect(upcoming.map((subject) => subject.title)).toEqual([
      'Science',
      'Reading & Literacy',
      'Languages',
      'The Arts & Music',
    ]);
    expect(upcoming.every((subject) => subject.statusLabel === 'Soon')).toBe(true);
    expect(getSubjectById('math')?.trackTitle).toBe('Foundations of Mathematics');
  });

  it('exposes 6 sequential developmental stages, 4 pillars, 4 FAQs, and 3 layout options', () => {
    expect(DEVELOPMENTAL_STAGES).toHaveLength(6);
    expect(DEVELOPMENTAL_STAGES.map((stage) => stage.stageLabel)).toEqual([
      'Stage 1',
      'Stage 2',
      'Stage 3',
      'Stage 4',
      'Stage 5',
      'Stage 6',
    ]);
    expect(LANDING_PILLARS).toHaveLength(4);
    expect(LANDING_FAQS).toHaveLength(4);
    expect(LEARN_LAYOUT_OPTIONS.map((opt) => opt.value)).toEqual(['default', 'compact', 'browse']);
    expect(DRAWER_CURRICULUM_ITEMS[0].statusLabel).toBe('In Progress');
  });

  it('derives Subitizing catalog metadata from SUBITIZING_DEFAULT_SPEC with canonical DAG IDs and slugs', () => {
    expect(STAGE_1_MATH_LESSONS).toHaveLength(3);
    expect(STAGE_1_MATH_LESSONS.map((lesson) => lesson.id)).toEqual([
      'math-s1-01-subitizing',
      'math-s1-02-counting-one-to-one',
      'math-s1-03-comparing-quantities',
    ]);
    expect(STAGE_1_MATH_LESSONS.map((lesson) => lesson.slug)).toEqual([
      'subitizing',
      'counting-one-to-one',
      'comparing-quantities',
    ]);

    for (const lesson of STAGE_1_MATH_LESSONS) {
      expect(lesson.title).not.toMatch(/^\d+[\s.:-]/);
      expect(lesson.kicker).toBe(`${lesson.stageLabel} | ${lesson.lessonLabel}`);
      expect(lesson.meta).toBe(`${lesson.trackTitle} | ${lesson.kicker}`);
    }

    const featured = getFeaturedLesson('math');
    expect(featured).toBeDefined();
    expect(featured?.id).toBe(SUBITIZING_DEFAULT_SPEC.id);
    expect(featured?.slug).toBe(SUBITIZING_DEFAULT_SPEC.slug);
    expect(featured?.stageNumber).toBe(SUBITIZING_DEFAULT_SPEC.stage);
    expect(featured?.lessonNumber).toBe(SUBITIZING_DEFAULT_SPEC.lessonNumber);
    expect(featured?.title).toBe(SUBITIZING_DEFAULT_SPEC.title);
    expect(featured?.kicker).toBe(SUBITIZING_DEFAULT_SPEC.meta);
    expect(featured?.meta).toBe(`Foundations of Mathematics | ${SUBITIZING_DEFAULT_SPEC.meta}`);
    expect(featured?.status).toBe('ready');
    expect(featured?.href).toBe(`/learn/math/${SUBITIZING_DEFAULT_SPEC.slug}`);
    expect(featured?.href).toBe('/learn/math/subitizing');
    expect(featured?.reviewStatus).toBe(
      SUBITIZING_DEFAULT_SPEC.reviewStatus === 'in-review' ? 'in-review' : 'reviewed',
    );
    expect(featured?.reviewUrl).toBe(SUBITIZING_DEFAULT_SPEC.reviewUrl);
    expect(featured?.reviewUrl).toBe(
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
    );
    expect(STAGE_1_MATH_LESSONS[1].title).toBe('Counting & One-to-One Correspondence');
    expect(STAGE_1_MATH_LESSONS[2].title).toBe('Comparing Quantities');
  });

  it('validates https review URLs strictly and rejects unsafe schemes or control chars', () => {
    expect(getSafeReviewUrl(STAGE_1_MATH_LESSONS[0])).toBe(SUBITIZING_DEFAULT_SPEC.reviewUrl);
    expect(
      getSafeReviewUrl({
        reviewStatus: 'in-review',
        reviewUrl: '  https://github.com/Quaint-Studios/StudyTree/issues/42?tab=comments#top  ',
      }),
    ).toBe('https://github.com/Quaint-Studios/StudyTree/issues/42?tab=comments#top');

    expect(
      getSafeReviewUrl({
        reviewStatus: 'reviewed',
        reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
      }),
    ).toBeNull();
    expect(
      getSafeReviewUrl({
        reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
      }),
    ).toBeNull();
    expect(getSafeReviewUrl({ reviewStatus: 'in-review' })).toBeNull();

    const unsafeUrls = [
      '',
      '   ',
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      'http://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
      '//github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
      'HTTPS://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
      'https://',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\nLocation: evil',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\r\nX-Header: evil',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\u0000',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\tfoo',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\u001f',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\u007f',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\u0085',
      '\nhttps://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\r',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md\t',
      '\thttps://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
      '\u0000https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
      'https://user:pass@github.com/Quaint-Studios/StudyTree',
      'https://user@github.com/Quaint-Studios/StudyTree',
      'https://:pass@github.com/Quaint-Studios/StudyTree',
    ];

    for (const reviewUrl of unsafeUrls) {
      expect(getSafeReviewUrl({ reviewStatus: 'in-review', reviewUrl })).toBeNull();
    }
  });

  it('classifies owned StudyTree destinations for external link rel attribution', () => {
    const ownedUrls = [
      'https://studytree.org',
      'https://studytree.org/learn',
      'https://StudyTree.org/learn',
      'https://studytree.org:443/learn',
      'https://assets.studytree.org/og/home.png',
      'https://quaintstudios.com',
      'https://quaintstudios.com/contact',
      'https://github.com/Quaint-Studios',
      'https://github.com/quaint-studios',
      'https://github.com/Quaint-Studios/',
      'https://github.com/Quaint-Studios/StudyTree',
      SUBITIZING_DEFAULT_SPEC.reviewUrl,
    ];

    for (const url of ownedUrls) {
      expect(isOwnedStudyTreeUrl(url)).toBe(true);
      expect(getExternalLinkRel(url)).toBe('noopener');
    }

    const nonOwnedOrHostileUrls = [
      '',
      '   ',
      'http://studytree.org',
      'HTTPS://studytree.org',
      'javascript:alert(1)',
      'https://example.com',
      'https://github.com',
      'https://github.com/other-org/repo',
      'https://github.com/Quaint-Studios-evil/repo',
      'https://github.com/Quaint-Studios/../evil/repo',
      'https://github.com/Quaint-Studios/%2e%2e/evil/repo',
      'https://github.com/Quaint-Studios\\..\\evil/repo',
      'https://evil-studytree.org',
      'https://studytree.org.evil.com',
      'https://sub.studytree.org',
      'https://studytree.org:8443',
      'https://github.com:8443/Quaint-Studios/StudyTree',
      'https://user:pass@studytree.org',
      'https://user@github.com/Quaint-Studios/StudyTree',
      'https://:pass@quaintstudios.com',
      '\nhttps://studytree.org',
      'https://studytree.org\r',
      'https://studytree.org\t',
      'https://studytree.org\u0000',
    ];

    for (const url of nonOwnedOrHostileUrls) {
      expect(isOwnedStudyTreeUrl(url)).toBe(false);
      expect(getExternalLinkRel(url)).toBe('noopener noreferrer');
    }

    expect(isOwnedStudyTreeUrl(null as unknown as string)).toBe(false);
    expect(isOwnedStudyTreeUrl(undefined as unknown as string)).toBe(false);
    expect(getExternalLinkRel(null as unknown as string)).toBe('noopener noreferrer');
  });
});
