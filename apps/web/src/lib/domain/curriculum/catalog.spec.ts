import { describe, expect, it } from 'vitest';
import {
  DEVELOPMENTAL_STAGES,
  DRAWER_CURRICULUM_ITEMS,
  LANDING_FAQS,
  LANDING_PILLARS,
  LEARN_LAYOUT_OPTIONS,
  STAGE_1_MATH_LESSONS,
  SUBJECTS,
  getActiveSubjects,
  getFeaturedLesson,
  getSubjectById,
  getUpcomingSubjects,
} from './catalog.ts';

describe('curriculum catalog', () => {
  it('exposes canonical M01 subjects with Mathematics In Progress and 4 upcoming subjects', () => {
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

  it('keeps Stage 1 math lesson titles unnumbered and metadata formatted cleanly', () => {
    expect(STAGE_1_MATH_LESSONS).toHaveLength(3);
    for (const lesson of STAGE_1_MATH_LESSONS) {
      expect(lesson.title).not.toMatch(/^\d+[\s.:-]/);
      expect(lesson.kicker).toBe(`${lesson.stageLabel} | ${lesson.lessonLabel}`);
      expect(lesson.meta).toBe(`${lesson.trackTitle} | ${lesson.kicker}`);
    }

    const featured = getFeaturedLesson('math');
    expect(featured?.title).toBe('Subitizing');
    expect(featured?.status).toBe('ready');
    expect(featured?.href).toBe('/learn/math/subitizing');
    expect(STAGE_1_MATH_LESSONS[1].title).toBe('Counting & One-to-One Correspondence');
    expect(STAGE_1_MATH_LESSONS[2].title).toBe('Comparing Quantities');
  });
});
