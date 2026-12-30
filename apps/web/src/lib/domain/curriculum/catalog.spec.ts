import { describe, expect, it } from 'vitest';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import {
  BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT,
  DEVELOPMENTAL_STAGES,
  DRAWER_CURRICULUM_ITEMS,
  LANDING_FAQS,
  LANDING_PILLARS,
  LEARN_LAYOUT_OPTIONS,
  MATH_CURRICULUM_LESSONS,
  MATH_STAGE_DEFINITIONS,
  PARTS_SAME_WHOLE_OVERVIEW_CONTENT,
  SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT,
  STAGE_1_MATH_LESSONS,
  SUBJECTS,
  SUBITIZING_OVERVIEW_CONTENT,
  getActiveSubjects,
  getExternalLinkRel,
  getFeaturedLesson,
  getPrerequisiteBridgeNote,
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
    expect(active[0].href).toBe('/learn/math');
    expect(upcoming.map((subject) => subject.title)).toEqual([
      'Science',
      'Reading & Literacy',
      'Languages',
      'The Arts & Music',
    ]);
    expect(upcoming.every((subject) => subject.statusLabel === 'Soon')).toBe(true);
    expect(getSubjectById('math')?.trackTitle).toBe('Foundations of Mathematics');
    expect(getSubjectById('math')?.stages).toBe(
      'Pre-K to Advanced Level (77 courses; Stages 1 and 2 live)',
    );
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

  it('exposes Stage 1 and Stage 2 Math curriculum units with single-source Subitizing metadata', () => {
    expect(MATH_STAGE_DEFINITIONS).toEqual([
      { stageNumber: 1, title: 'Stage 1: Early Foundations', ageRange: 'Ages 2 to 6' },
      { stageNumber: 2, title: 'Stage 2: Elementary Foundations', ageRange: 'Ages 6 to 11' },
    ]);

    expect(MATH_CURRICULUM_LESSONS).toHaveLength(9);
    expect(STAGE_1_MATH_LESSONS).toHaveLength(6);
    expect(MATH_CURRICULUM_LESSONS.map((lesson) => lesson.id)).toEqual([
      'math-s1-01-subitizing',
      'math-s1-03-counting-cardinality',
      'math-s1-04-pattern-recognition',
      'math-s1-02-spatial-sense',
      'math-s1-06-shape-identification',
      'math-s1-05-comparative-measurement',
      'math-s2-07-number-sense-place-value',
      'math-s2-10-elementary-measurement',
      'math-s2-11-elementary-geometry',
    ]);
    expect(MATH_CURRICULUM_LESSONS.map((lesson) => lesson.slug)).toEqual([
      'subitizing',
      'counting-cardinality',
      'pattern-recognition',
      'spatial-sense',
      'shape-identification',
      'comparative-measurement',
      'number-sense-place-value',
      'elementary-measurement',
      'elementary-geometry',
    ]);
    expect(MATH_CURRICULUM_LESSONS.map((lesson) => lesson.num)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
      '06',
      '07',
      '11',
      '12',
    ]);

    for (const lesson of MATH_CURRICULUM_LESSONS) {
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
    expect(featured?.title).toBe('Subitizing');
    expect(featured?.featuredLessonTitle).toBe(SUBITIZING_DEFAULT_SPEC.title);
    expect(featured?.kicker).toBe('Stage 1 | Lesson 1');
    expect(featured?.meta).toBe('Foundations of Mathematics | Stage 1 | Lesson 1');
    expect(featured?.status).toBe('ready');
    expect(featured?.href).toBe('/learn/math/subitizing/flash-and-five-frames/practice');
    expect(featured?.courseHref).toBe('/learn/math/subitizing');
    expect(featured?.overviewHref).toBe('/learn/math/subitizing/flash-and-five-frames');
    expect(featured?.practiceHref).toBe('/learn/math/subitizing/flash-and-five-frames/practice');
    expect(featured?.prerequisiteIds).toEqual(SUBITIZING_DEFAULT_SPEC.prerequisites);
    expect(featured?.reviewStatus).toBe(
      SUBITIZING_DEFAULT_SPEC.reviewStatus === 'in-review' ? 'in-review' : 'reviewed',
    );
    expect(featured?.reviewUrl).toBe(SUBITIZING_DEFAULT_SPEC.reviewUrl);
    expect(featured?.reviewUrl).toBe(
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
    );

    const upcomingLessons = MATH_CURRICULUM_LESSONS.slice(1);
    for (const upcoming of upcomingLessons) {
      expect(upcoming.status).toBe('upcoming');
      expect(upcoming.href).toBeNull();
      expect(upcoming.overviewHref).toBeNull();
      expect(upcoming.practiceHref).toBeNull();
    }
  });

  it('exposes prototype-safe prerequisite bridge notes and Subitizing overview content', () => {
    const counting = MATH_CURRICULUM_LESSONS.find(
      (lesson) => lesson.id === 'math-s1-03-counting-cardinality',
    )!;
    const patterns = MATH_CURRICULUM_LESSONS.find(
      (lesson) => lesson.id === 'math-s1-04-pattern-recognition',
    )!;
    const placeValue = MATH_CURRICULUM_LESSONS.find(
      (lesson) => lesson.id === 'math-s2-07-number-sense-place-value',
    )!;

    expect(getPrerequisiteBridgeNote(counting, 'math-s1-01-subitizing')).toBe(
      'Connects instant sight of small groups with one-to-one counting.',
    );
    expect(getPrerequisiteBridgeNote(patterns, 'math-s1-01-subitizing')).toBe(
      'Extends grouping by eye into spotting repeating quantity rules.',
    );
    expect(getPrerequisiteBridgeNote(placeValue, 'math-s1-01-subitizing')).toBe(
      'Builds directly on ten-frame groups of 5 and 10 to form tens and ones.',
    );
    expect(getPrerequisiteBridgeNote(counting, '__proto__')).toBeNull();
    expect(getPrerequisiteBridgeNote(counting, 'constructor')).toBeNull();
    expect(getPrerequisiteBridgeNote(counting, 'toString')).toBeNull();
    expect(getPrerequisiteBridgeNote(STAGE_1_MATH_LESSONS[0], 'math-s1-01-subitizing')).toBeNull();

    expect(SUBITIZING_OVERVIEW_CONTENT.seoTitle).toBe(
      'What Is Subitizing? Flash & Five-Frames Lesson | StudyTree',
    );
    expect(SUBITIZING_OVERVIEW_CONTENT.seoTitle.length).toBeLessThanOrEqual(65);
    expect(SUBITIZING_OVERVIEW_CONTENT.seoDescription).toBe(
      'Learn what subitizing is and practice instant counter recognition across 9 interactive rounds with five-frames, ten-frames, and parent tips for ages 2 to 6.',
    );
    expect(SUBITIZING_OVERVIEW_CONTENT.facts).toHaveLength(3);
    expect(SUBITIZING_OVERVIEW_CONTENT.facts[0]).toEqual({
      label: 'Length',
      value: '9 interactive rounds (~5 min)',
    });
    expect(SUBITIZING_OVERVIEW_CONTENT.roundGroupsHeading).toBe('What happens in the 9 rounds');
    expect(SUBITIZING_OVERVIEW_CONTENT.roundGroups).toHaveLength(4);
    expect(SUBITIZING_OVERVIEW_CONTENT.roundGroups[0]?.tag).toBe('Rounds 1 to 4');
    expect(SUBITIZING_OVERVIEW_CONTENT.roundGroups[1]?.tag).toBe('Round 5');
    expect(SUBITIZING_OVERVIEW_CONTENT.roundGroups[2]).toEqual({
      tag: 'Rounds 6 to 8',
      title: 'Building 6, 7, and 8 with ten-frames',
      description:
        'A full top row of 5 anchors the eye while the second row adds 1, 2, or 3 more, laying clear visual groundwork for addition and place value.',
    });
    expect(SUBITIZING_OVERVIEW_CONTENT.roundGroups[3]?.tag).toBe('Round 9');
    expect(SUBITIZING_OVERVIEW_CONTENT.parentGuideParagraphs).toHaveLength(2);
    expect(SUBITIZING_OVERVIEW_CONTENT.faqs).toHaveLength(4);
    expect(
      SUBITIZING_OVERVIEW_CONTENT.faqs.some((faq) =>
        faq.question.toLowerCase().includes('account'),
      ),
    ).toBe(false);
    expect(SUBITIZING_OVERVIEW_CONTENT.ctaTitle).toBe('Ready to try Subitizing?');
    expect(SUBITIZING_OVERVIEW_CONTENT.ctaSubtitle).toBe(
      '9 untimed rounds, visual practice, jump right in.',
    );

    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.seoTitle).toBe(
      'Seeing 5 as Parts: Five-Frame Math Lesson | StudyTree',
    );
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.seoTitle.length).toBeLessThanOrEqual(65);
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.seoDescription.length).toBeGreaterThanOrEqual(110);
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.seoDescription.length).toBeLessThanOrEqual(160);
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.facts).toHaveLength(3);
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.facts[1]).toEqual({
      label: 'Range',
      value: 'Parts of 5 (with 4-spot checks)',
    });
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.roundGroupsHeading).toBe(
      'What happens in the 8 rounds',
    );
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.roundGroups).toHaveLength(3);
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.roundGroups[1]?.description).toContain(
      '2 or 3 green counters',
    );
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.roundGroups[2]?.description).toContain(
      '1-spot-open five-frames of 4',
    );
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.faqs).toHaveLength(3);
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.ctaTitle).toBe(
      'Ready to practice Seeing 5 as Parts?',
    );
    expect(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT.ctaSubtitle).toBe(
      '8 untimed rounds, visual practice, jump right in.',
    );

    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.seoTitle).toBe(
      'Building 6 to 10 on a Ten-Frame: Math Lesson | StudyTree',
    );
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.seoTitle.length).toBeLessThanOrEqual(65);
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.seoDescription.length).toBeGreaterThanOrEqual(110);
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.seoDescription.length).toBeLessThanOrEqual(160);
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.facts).toHaveLength(3);
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.roundGroupsHeading).toBe(
      'What happens in the 8 rounds',
    );
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.roundGroups).toHaveLength(3);
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.parentGuideParagraphs).toHaveLength(2);
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.faqs).toHaveLength(3);
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.ctaTitle).toBe(
      'Ready to practice Building 6 to 10?',
    );
    expect(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.ctaSubtitle).toBe(
      '8 untimed rounds, visual practice, jump right in.',
    );

    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.seoTitle).toBe(
      'Parts That Make the Same Whole: Math Lesson | StudyTree',
    );
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.seoTitle.length).toBeLessThanOrEqual(65);
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.seoDescription.length).toBeGreaterThanOrEqual(110);
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.seoDescription.length).toBeLessThanOrEqual(160);
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.facts).toHaveLength(3);
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.roundGroupsHeading).toBe(
      'What happens in the 8 rounds',
    );
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.roundGroups).toHaveLength(3);
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.parentGuideParagraphs).toHaveLength(2);
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.faqs).toHaveLength(3);
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.ctaTitle).toBe(
      'Ready to practice Parts That Make the Same Whole?',
    );
    expect(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.ctaSubtitle).toBe(
      '8 untimed rounds, visual practice, jump right in.',
    );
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
