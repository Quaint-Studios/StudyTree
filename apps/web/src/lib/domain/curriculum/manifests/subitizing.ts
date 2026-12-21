/**
 * Lazy-loaded Course -> Unit -> Lesson manifest for Stage 1 Course 01: Subitizing.
 */

import { SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
import {
  getMathCourseBySlug,
  getMathCourseHref,
  getMathLessonHref,
  getMathLessonPracticeHref,
  type MathCourseReviewStatus,
} from '#lib/domain/curriculum/math-courses.ts';
import type {
  CurriculumCourseManifest,
  CurriculumUnit,
} from '#lib/domain/curriculum/math-manifests.ts';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import type { SubitizingReviewStatus } from '#lib/domain/exercises/subitizing/types.ts';

function mapReviewStatus(status: SubitizingReviewStatus): MathCourseReviewStatus {
  return status === 'in-review' ? 'in-review' : 'reviewed';
}

const subitizingCourse = getMathCourseBySlug('subitizing');
if (!subitizingCourse) {
  throw new Error('Missing canonical Subitizing course summary in MATH_COURSES.');
}

const COURSE_SLUG = subitizingCourse.slug;
const FEATURED_LESSON_SLUG = 'flash-and-five-frames';

const SUBITIZING_UNITS: readonly CurriculumUnit[] = [
  {
    id: 'math-c01-u1',
    unitNumber: 1,
    label: 'Unit 1',
    title: 'Seeing small groups at a glance (1 to 4)',
    description:
      'Recognize small quantities of 1 to 4 immediately without counting one by one, then connect them to structured frames.',
    status: 'ready',
    lessons: [
      {
        id: SUBITIZING_DEFAULT_SPEC.id,
        progressLessonId: SUBITIZING_DEFAULT_SPEC.id,
        slug: FEATURED_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 1,
        lessonNumber: 1,
        title: 'Flash & Five-Frames (1 to 8)',
        subtitle: '8 untimed rounds',
        description:
          'Recognize small quantities of 1 to 8 at a glance using quick visual flashes, five-frames, and ten-frames.',
        status: 'ready',
        engine: 'subitizing',
        overviewHref: getMathLessonHref(COURSE_SLUG, FEATURED_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, FEATURED_LESSON_SLUG),
        updatedAt: '2026-12-20',
        ogImageKey: 'subitizing',
        timeRequired: 'PT5M',
        reviewStatus: mapReviewStatus(SUBITIZING_DEFAULT_SPEC.reviewStatus),
        reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
        educationalLevel: 'Pre-K to Grade 1',
        teaches: [
          'Perceptual subitizing (1 to 4)',
          'Conceptual subitizing and groupitizing (5 to 8)',
          'Five-frames and ten-frames',
        ],
        overviewContent: SUBITIZING_OVERVIEW_CONTENT,
      },
      {
        id: 'math-s1-01-u1-scattered-vs-dice-patterns',
        progressLessonId: 'math-s1-01-u1-scattered-vs-dice-patterns',
        slug: 'scattered-vs-dice-patterns',
        courseSlug: COURSE_SLUG,
        unitNumber: 1,
        lessonNumber: 2,
        title: 'Scattered vs. dice patterns (1 to 4)',
        subtitle: 'Recognizing quantity even when dots move',
        description:
          'See that a small group keeps the same quantity whether counters sit in dice rows or irregular clusters.',
        status: 'upcoming',
        engine: null,
        overviewHref: null,
        practiceHref: null,
      },
    ],
  },
  {
    id: 'math-c01-u2',
    unitNumber: 2,
    label: 'Unit 2',
    title: 'Structured frames (five-frames & ten-frames)',
    description:
      'Anchor larger quantities visually around 5 and 10 using two-color counters inside calm frames.',
    status: 'upcoming',
    lessons: [
      {
        id: 'math-s1-01-u2-seeing-five-as-parts',
        progressLessonId: 'math-s1-01-u2-seeing-five-as-parts',
        slug: 'seeing-five-as-parts',
        courseSlug: COURSE_SLUG,
        unitNumber: 2,
        lessonNumber: 1,
        title: 'Seeing 5 as 3 and 2',
        subtitle: 'Two-color five-frame grouping',
        description:
          'Notice how two smaller visual groups combine inside a five-frame to make 5 without counting.',
        status: 'upcoming',
        engine: null,
        overviewHref: null,
        practiceHref: null,
      },
      {
        id: 'math-s1-01-u2-building-six-to-ten-ten-frame',
        progressLessonId: 'math-s1-01-u2-building-six-to-ten-ten-frame',
        slug: 'building-six-to-ten-ten-frame',
        courseSlug: COURSE_SLUG,
        unitNumber: 2,
        lessonNumber: 2,
        title: 'Building 6 to 10 on a ten-frame',
        subtitle: 'Anchoring numbers around 5 and 10',
        description:
          'Use a full top row of 5 to recognize 6 through 10 at a glance and see how many spaces remain to 10.',
        status: 'upcoming',
        engine: null,
        overviewHref: null,
        practiceHref: null,
      },
    ],
  },
  {
    id: 'math-c01-u3',
    unitNumber: 3,
    label: 'Unit 3',
    title: 'Finger patterns & rhythm groups',
    description:
      'Connect visual quantity recognition with finger patterns and short rhythmic beats.',
    status: 'upcoming',
    lessons: [
      {
        id: 'math-s1-01-u3-finger-patterns-one-two-hands',
        progressLessonId: 'math-s1-01-u3-finger-patterns-one-two-hands',
        slug: 'finger-patterns-one-two-hands',
        courseSlug: COURSE_SLUG,
        unitNumber: 3,
        lessonNumber: 1,
        title: 'Showing numbers on one or two hands',
        subtitle: 'Connecting sight to hands',
        description:
          'Match small visual quantities to familiar finger configurations on one hand and across two hands.',
        status: 'upcoming',
        engine: null,
        overviewHref: null,
        practiceHref: null,
      },
    ],
  },
  {
    id: 'math-c01-u4',
    unitNumber: 4,
    label: 'Unit 4',
    title: 'Breaking groups apart (early addition)',
    description:
      'See how one quantity splits into different partner pairs, laying intuitive groundwork for addition.',
    status: 'upcoming',
    lessons: [
      {
        id: 'math-s1-01-u4-parts-that-make-the-same-whole',
        progressLessonId: 'math-s1-01-u4-parts-that-make-the-same-whole',
        slug: 'parts-that-make-the-same-whole',
        courseSlug: COURSE_SLUG,
        unitNumber: 4,
        lessonNumber: 1,
        title: 'Parts that make the same whole',
        subtitle: '2 and 2 make 4; 3 and 1 make 4',
        description:
          'Compare different visual decompositions that form the same total quantity before formal symbols.',
        status: 'upcoming',
        engine: null,
        overviewHref: null,
        practiceHref: null,
      },
    ],
  },
] as const;

let readyLessonCount = 0;
let totalLessonCount = 0;
for (const unit of SUBITIZING_UNITS) {
  totalLessonCount += unit.lessons.length;
  for (const lesson of unit.lessons) {
    if (lesson.status === 'ready') {
      readyLessonCount += 1;
    }
  }
}

export const SUBITIZING_MANIFEST: CurriculumCourseManifest = {
  course: subitizingCourse,
  isSynthesized: false,
  hasRichSyllabus: false,
  updatedAt: '2026-12-20',
  ogImageKey: 'subitizing',
  typicalAgeRange: '2-6',
  courseWorkload: 'PT15M',
  seoTitle: 'Subitizing: Free Interactive Early Math Course | StudyTree',
  seoDescription:
    'Build instant quantity recognition for ages 2 to 6 with free interactive dot patterns, five-frames, and ten-frames. No account required.',
  excerpt:
    'Before children count one by one, they can often tell at a glance when there are two, three, or four objects in front of them. This course builds instant visual quantity recognition and connects it to structured five-frames and ten-frames.',
  educationalLevel: 'Pre-K to Grade 1',
  courseHref: getMathCourseHref(COURSE_SLUG),
  featuredLessonSlug: FEATURED_LESSON_SLUG,
  readyLessonCount,
  totalLessonCount,
  units: SUBITIZING_UNITS,
  prerequisiteBridgeNotes: {
    'math-c03-counting-cardinality':
      'Connects instant sight of small groups with one-to-one counting.',
    'math-c04-pattern-recognition':
      'Extends grouping by eye into spotting repeating quantity rules.',
    'math-c07-number-sense-place-value':
      'Builds directly on ten-frame groups of 5 and 10 to form tens and ones.',
  },
};

export default SUBITIZING_MANIFEST;
