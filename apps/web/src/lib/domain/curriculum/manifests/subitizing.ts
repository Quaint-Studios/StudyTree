/**
 * Lazy-loaded Course -> Unit -> Lesson manifest for Stage 1 Course 01: Subitizing.
 */

import {
  BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT,
  PARTS_SAME_WHOLE_OVERVIEW_CONTENT,
  SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT,
  SUBITIZING_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/catalog.ts';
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
const SEEING_FIVE_LESSON_SLUG = 'seeing-five-as-parts';
const BUILDING_SIX_TO_TEN_LESSON_SLUG = 'building-six-to-ten-ten-frame';
const PARTS_SAME_WHOLE_LESSON_SLUG = 'parts-that-make-the-same-whole';

const SUBITIZING_UNITS: readonly CurriculumUnit[] = [
  {
    id: 'math-c01-u1',
    unitNumber: 1,
    label: 'Unit 1',
    title: 'First look: groups and frames',
    description:
      'Recognize small quantities immediately without counting one by one, and get a first look at five-frames and ten-frames.',
    status: 'ready',
    lessons: [
      {
        id: SUBITIZING_DEFAULT_SPEC.id,
        progressLessonId: SUBITIZING_DEFAULT_SPEC.id,
        slug: FEATURED_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 1,
        lessonNumber: 1,
        title: 'Flash & Five-Frames (2 to 8)',
        subtitle: '9 untimed rounds',
        description:
          'Recognize small quantities of 2 to 8 at a glance using quick visual flashes, five-frames, and ten-frames.',
        status: 'ready',
        engine: 'subitizing',
        specId: 'flash-and-five-frames',
        overviewHref: getMathLessonHref(COURSE_SLUG, FEATURED_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, FEATURED_LESSON_SLUG),
        updatedAt: '2026-12-20',
        ogImageKey: 'subitizing',
        timeRequired: 'PT5M',
        reviewStatus: mapReviewStatus(SUBITIZING_DEFAULT_SPEC.reviewStatus),
        reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
        educationalLevel: 'Pre-K to Grade 1',
        teaches: [
          'Perceptual subitizing (2 to 4)',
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
      'Anchor larger quantities visually around 5 and 10 using two-color counters inside structured frames.',
    status: 'ready',
    lessons: [
      {
        id: 'math-s1-01-u2-seeing-five-as-parts',
        progressLessonId: 'math-s1-01-u2-seeing-five-as-parts',
        slug: SEEING_FIVE_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 2,
        lessonNumber: 1,
        title: 'Seeing 5 as Parts',
        subtitle: '8 untimed rounds',
        description:
          'See how smaller parts like 3 and 2 or 4 and 1 fill a five-frame to make 5, and tap to complete the missing part.',
        status: 'ready',
        engine: 'subitizing',
        specId: 'seeing-five-as-parts',
        overviewHref: getMathLessonHref(COURSE_SLUG, SEEING_FIVE_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, SEEING_FIVE_LESSON_SLUG),
        updatedAt: '2026-12-25',
        ogImageKey: 'subitizing',
        timeRequired: 'PT5M',
        reviewStatus: mapReviewStatus(SUBITIZING_DEFAULT_SPEC.reviewStatus),
        reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
        educationalLevel: 'Pre-K to Grade 1',
        teaches: [
          'Part-part-whole combinations for 5 (3 and 2, 4 and 1, 2 and 3, 1 and 4)',
          'Finding missing partners to fill a five-frame',
          'Checking full five-frames of 5 against 1-spot-open frames of 4 across colors, clusters, and shapes',
        ],
        overviewContent: SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT,
      },
      {
        id: 'math-s1-01-u2-building-six-to-ten-ten-frame',
        progressLessonId: 'math-s1-01-u2-building-six-to-ten-ten-frame',
        slug: BUILDING_SIX_TO_TEN_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 2,
        lessonNumber: 2,
        title: 'Building 6 to 10 on a Ten-Frame',
        subtitle: '8 untimed rounds',
        description:
          'Use a full top row of 5 to recognize 6 through 10 at a glance and see how many spaces remain to 10.',
        status: 'ready',
        engine: 'subitizing',
        specId: 'building-six-to-ten-ten-frame',
        overviewHref: getMathLessonHref(COURSE_SLUG, BUILDING_SIX_TO_TEN_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, BUILDING_SIX_TO_TEN_LESSON_SLUG),
        updatedAt: '2026-12-25',
        ogImageKey: 'subitizing',
        timeRequired: 'PT5M',
        reviewStatus: mapReviewStatus(SUBITIZING_DEFAULT_SPEC.reviewStatus),
        reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
        educationalLevel: 'Pre-K to Grade 1',
        teaches: [
          'Anchoring 6 to 10 on a full top row of 5',
          'Using empty ten-frame wells to spot 8 and 9 relative to 10',
          'Recognizing 6 to 10 across uniform colors and shapes',
        ],
        overviewContent: BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT,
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
    status: 'ready',
    lessons: [
      {
        id: 'math-s1-01-u4-parts-that-make-the-same-whole',
        progressLessonId: 'math-s1-01-u4-parts-that-make-the-same-whole',
        slug: PARTS_SAME_WHOLE_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 4,
        lessonNumber: 1,
        title: 'Parts That Make the Same Whole',
        subtitle: '8 untimed rounds',
        description:
          'Compare two trays with different parts that make the same total, then build the same whole a new way.',
        status: 'ready',
        engine: 'subitizing',
        specId: 'parts-that-make-the-same-whole',
        overviewHref: getMathLessonHref(COURSE_SLUG, PARTS_SAME_WHOLE_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, PARTS_SAME_WHOLE_LESSON_SLUG),
        updatedAt: '2026-12-25',
        ogImageKey: 'subitizing',
        timeRequired: 'PT5M',
        reviewStatus: mapReviewStatus(SUBITIZING_DEFAULT_SPEC.reviewStatus),
        reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
        educationalLevel: 'Pre-K to Grade 1',
        teaches: [
          'Comparing different part-part-whole decompositions for the same total',
          'Building 4, 5, and 6 a new way inside five-frames and ten-frames',
          'Combining novel two-color parts across ten-frames and grouped clusters',
        ],
        overviewContent: PARTS_SAME_WHOLE_OVERVIEW_CONTENT,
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
  updatedAt: '2026-12-25',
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
  milestones: [
    'Recognizes small groups of 1 to 4 objects immediately at a glance, whether arranged in familiar dice patterns or scattered clusters.',
    'Identifies quantities from 5 to 10 quickly inside five-frames and ten-frames by anchoring on a full row of 5 and spotting the remaining dots.',
    'Matches visual quantities to familiar finger patterns on one or two hands and short rhythmic beats without counting each finger one by one.',
    'Splits small totals like 4, 5, and 6 into spatial sub-groups (such as 2 and 2, or 3 and 2) to build intuitive readiness for addition.',
  ],
  misconceptions: [
    {
      title: 'Counting 2 or 3 objects one by one instead of seeing the whole group',
      explanation:
        'Even after recognizing small groups by sight, young children often point and count "1, 2, 3" out of habit when counters stay visible. Showing a small set briefly and asking them to take a fast mental picture encourages instant recognition before counting takes over.',
    },
    {
      title: 'Recognizing 4 on a die but not in a line or scattered cluster',
      explanation:
        'A child who names a square of 4 dots right away may hesitate when the same 4 counters sit in a row or an uneven bunch. Moving the same 4 objects smoothly into a new layout while keeping them in view proves that rearranging changes the shape, not the quantity.',
    },
    {
      title: 'Getting distracted by colors or shapes instead of focusing on how many',
      explanation:
        'Brightly mixed toys or two-color counters can pull attention toward matching colors rather than the total count. Naming the whole group together first, then noticing that 2 blue blocks and 1 yellow block still make 3 blocks altogether, keeps quantity at the center.',
    },
    {
      title: 'Guessing on 6 to 8 items instead of spotting a group of 5 and extra ones',
      explanation:
        'Past 4 objects, the eye can no longer take in an unstructured scatter all at once, so learners either guess or lose track while counting. Placing counters into a ten-frame with a full top row of 5 lets children see 7 as 5 and 2 rather than seven loose dots.',
    },
  ],
  faqs: [
    {
      question: 'What is the difference between perceptual subitizing and conceptual subitizing?',
      answer:
        'Perceptual subitizing is seeing a very small quantity of 1 to 4 objects all at once without breaking it into parts. Conceptual subitizing handles larger sets up to 10 by spotting familiar sub-groups and combining them mentally, such as seeing 6 as 3 and 3 or seeing 7 on a ten-frame as a full row of 5 and 2 more.',
    },
    {
      question: 'Why does StudyTree teach Subitizing before Counting and Cardinality?',
      answer:
        'Infants and toddlers begin noticing small quantities of 1, 2, and 3 by sight before they can recite number names in order or coordinate pointing with counting. Starting with subitizing anchors early number words in quantities children already perceive, making one-to-one counting and cardinality more meaningful.',
    },
    {
      question:
        'How do five-frames and ten-frames in this course prepare children for mental addition?',
      answer:
        'Structured frames make part-whole relationships visible before children ever see a plus sign. When a learner regularly sees 5 filled with 3 counters of one color and 2 of another, or sees 8 as 5 with 3 more and 2 empty spaces to 10, facts like 3 + 2 = 5 and 8 + 2 = 10 grow out of a clear visual model.',
    },
    {
      question:
        'How does recognizing dot patterns in varied arrangements help prevent rote memorization?',
      answer:
        'If a child only sees 4 as a neat dice square, they may memorize that picture as a label without realizing any four objects share the same quantity. Mixing canonical patterns with lines, clusters, finger patterns, and frames helps children recognize "fourness" itself regardless of how items are placed.',
    },
  ],
};

export default SUBITIZING_MANIFEST;
