import type { LearnLayout } from '#lib/domain/auth/index.ts';
import type { StageDefinition } from '#lib/domain/curriculum/dag.ts';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import type { SubitizingReviewStatus } from '#lib/domain/exercises/subitizing/types.ts';

export type SubjectId = 'math' | 'science' | 'reading' | 'languages' | 'arts';
export type SubjectStatus = 'active' | 'upcoming';
export type SubjectIconKey = 'pi' | 'flask' | 'book-open' | 'compass' | 'brush';
export type DrawerIconKey = SubjectIconKey | 'notebook-pen';
export type PillarIconKey = 'layers' | 'wrench' | 'graduation-cap' | 'book-check';
export type LessonStatus = 'ready' | 'upcoming';
export type LessonReviewStatus = 'in-review' | 'reviewed';

export interface CurriculumSubject {
  readonly id: SubjectId;
  readonly title: string;
  readonly description: string;
  readonly icon: SubjectIconKey;
  readonly status: SubjectStatus;
  readonly statusLabel: 'In Progress' | 'Soon';
  readonly stages: string;
  readonly previewCourses: readonly string[];
  readonly href: '/learn' | '/learn/math' | null;
  readonly trackTitle?: string;
}

export interface DrawerCurriculumItem {
  readonly id: string;
  readonly subjectId: SubjectId;
  readonly label: string;
  readonly icon: DrawerIconKey;
  readonly status: SubjectStatus;
  readonly statusLabel: 'In Progress' | 'Soon';
  readonly href: string;
}

export interface DevelopmentalStage {
  readonly stageNumber: number;
  readonly num: string;
  readonly stageLabel: string;
  readonly name: string;
  readonly fullLabel: string;
  readonly description: string;
}

export interface LandingPillar {
  readonly id: string;
  readonly icon: PillarIconKey;
  readonly tag: string;
  readonly title: string;
  readonly description: string;
  readonly highlight: string;
}

export interface LandingFaq {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export interface CurriculumLesson {
  readonly id: string;
  readonly slug: string;
  readonly subjectId: SubjectId;
  readonly trackTitle: string;
  readonly num: string;
  readonly stageNumber: number;
  readonly lessonNumber: number;
  readonly stageLabel: string;
  readonly lessonLabel: string;
  readonly kicker: string;
  readonly meta: string;
  readonly title: string;
  readonly description: string;
  readonly status: LessonStatus;
  readonly statusLabel: 'Ready' | 'Soon';
  readonly href: string | null;
  readonly courseHref?: string | null;
  readonly featuredLessonTitle?: string;
  readonly overviewHref: string | null;
  readonly practiceHref: string | null;
  readonly prerequisiteIds: readonly string[];
  readonly prerequisiteBridgeNotes?: Readonly<Record<string, string>>;
  readonly reviewStatus?: LessonReviewStatus;
  readonly reviewUrl?: string;
}

export interface LessonFactItem {
  readonly label: string;
  readonly value: string;
}

export interface LessonRoundGroup {
  readonly tag: string;
  readonly title: string;
  readonly description: string;
}

export interface LessonOverviewContent {
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly excerpt: string;
  readonly facts: readonly LessonFactItem[];
  readonly roundGroupsHeading: string;
  readonly roundGroups: readonly LessonRoundGroup[];
  readonly parentGuideHeading: string;
  readonly parentGuideParagraphs: readonly string[];
  readonly curriculumFitHeading: string;
  readonly curriculumFitNoPrereqsLead: string;
  readonly curriculumFitNoPrereqsBody: string;
  readonly curriculumFitFooter: string;
  readonly faqHeading: string;
  readonly faqs: readonly LandingFaq[];
  readonly ctaTitle: string;
  readonly ctaSubtitle: string;
}

export interface LearnLayoutOption {
  readonly value: LearnLayout;
  readonly label: string;
  readonly description: string;
}

export const OPEN_SOURCE_REPO_URL = 'https://github.com/Quaint-Studios/StudyTree';

export const SUBJECTS: readonly CurriculumSubject[] = [
  {
    id: 'math',
    title: 'Mathematics',
    description:
      'From early number sense and foundational arithmetic all the way to advanced calculus and topology.',
    icon: 'pi',
    status: 'active',
    statusLabel: 'In Progress',
    stages: 'Pre-K to Advanced Level (77 courses; Stages 1 and 2 live)',
    previewCourses: ['Number Sense', 'Algebra I & II', 'Calculus', 'Linear Algebra', 'Topology'],
    href: '/learn/math',
    trackTitle: 'Foundations of Mathematics',
  },
  {
    id: 'science',
    title: 'Science',
    description:
      'Explore the natural world through hands-on experiments, physical sciences, biology, and scientific computing.',
    icon: 'flask',
    status: 'upcoming',
    statusLabel: 'Soon',
    stages: 'Early Explorations to Research',
    previewCourses: ['Physics', 'Chemistry', 'Cell Biology', 'Astrophysics'],
    href: null,
  },
  {
    id: 'reading',
    title: 'Reading & Literacy',
    description:
      'Build strong reading habits, from basic phonics and reading fluency to advanced literary analysis and critical thinking.',
    icon: 'book-open',
    status: 'upcoming',
    statusLabel: 'Soon',
    stages: 'Phonics to Literature',
    previewCourses: [
      'Phonemic Awareness',
      'Reading Comprehension',
      'Literature',
      'Creative Writing',
    ],
    href: null,
  },
  {
    id: 'languages',
    title: 'Languages',
    description:
      'Master new languages through vocabulary building, grammar fundamentals, cultural context, and real-world conversation.',
    icon: 'compass',
    status: 'upcoming',
    statusLabel: 'Soon',
    stages: 'Beginner to Conversational Fluency',
    previewCourses: [
      'Vocabulary & Grammar',
      'Conversational Practice',
      'Linguistics',
      'Cultural Studies',
    ],
    href: null,
  },
  {
    id: 'arts',
    title: 'The Arts & Music',
    description:
      'Develop creative expression through visual arts, art history, music theory, and hands-on composition.',
    icon: 'brush',
    status: 'upcoming',
    statusLabel: 'Soon',
    stages: 'Fundamentals to Advanced Expression',
    previewCourses: ['Visual Arts', 'Art History', 'Music Theory', 'Composition'],
    href: null,
  },
] as const;

export const DRAWER_CURRICULUM_ITEMS: readonly DrawerCurriculumItem[] = [
  {
    id: 'mathematics',
    subjectId: 'math',
    label: 'Mathematics',
    icon: 'pi',
    status: 'active',
    statusLabel: 'In Progress',
    href: '/learn/math',
  },
  {
    id: 'science',
    subjectId: 'science',
    label: 'Science',
    icon: 'flask',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: '/#subjects',
  },
  {
    id: 'reading',
    subjectId: 'reading',
    label: 'Reading',
    icon: 'book-open',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: '/#subjects',
  },
  {
    id: 'writing',
    subjectId: 'reading',
    label: 'Writing',
    icon: 'notebook-pen',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: '/#subjects',
  },
  {
    id: 'languages',
    subjectId: 'languages',
    label: 'Languages',
    icon: 'compass',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: '/#subjects',
  },
  {
    id: 'arts',
    subjectId: 'arts',
    label: 'The Arts',
    icon: 'brush',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: '/#subjects',
  },
] as const;

export const DEVELOPMENTAL_STAGES: readonly DevelopmentalStage[] = [
  {
    stageNumber: 1,
    num: '01',
    stageLabel: 'Stage 1',
    name: 'Early Childhood',
    fullLabel: 'Stage 1: Early Childhood',
    description: 'Foundational number sense, spatial reasoning, phonics, and pattern recognition.',
  },
  {
    stageNumber: 2,
    num: '02',
    stageLabel: 'Stage 2',
    name: 'Elementary School',
    fullLabel: 'Stage 2: Elementary School',
    description:
      'Place value, arithmetic operations, fractions, basic geometry, and reading fluency.',
  },
  {
    stageNumber: 3,
    num: '03',
    stageLabel: 'Stage 3',
    name: 'Middle School',
    fullLabel: 'Stage 3: Middle School',
    description: 'Pre-algebra, rational numbers, ratios, linear equations, and critical reading.',
  },
  {
    stageNumber: 4,
    num: '04',
    stageLabel: 'Stage 4',
    name: 'High School',
    fullLabel: 'Stage 4: High School',
    description:
      'Algebra I & II, Euclidean geometry, trigonometry, precalculus, single-variable calculus, and literature.',
  },
  {
    stageNumber: 5,
    num: '05',
    stageLabel: 'Stage 5',
    name: 'Undergraduate',
    fullLabel: 'Stage 5: Undergraduate',
    description:
      'Multivariable calculus, linear algebra, differential equations, abstract algebra, real analysis, and linguistics.',
  },
  {
    stageNumber: 6,
    num: '06',
    stageLabel: 'Stage 6',
    name: 'Graduate',
    fullLabel: 'Stage 6: Graduate',
    description:
      'Measure theory, functional analysis, algebraic geometry, topology, and advanced theory.',
  },
] as const;

export const LANDING_PILLARS: readonly LandingPillar[] = [
  {
    id: 'mastery',
    icon: 'layers',
    tag: 'Course Structure',
    title: 'Learn concepts in order, not by cramming',
    description:
      'Every topic builds directly on the one before it. Instead of memorizing answers for a test, you move forward only when the core ideas actually click.',
    highlight: 'Clear prerequisites + No guessing where to start',
  },
  {
    id: 'gaps',
    icon: 'wrench',
    tag: 'Troubleshooting',
    title: 'Stuck on a hard topic? Find what you missed.',
    description:
      'When harder material feels out of reach, an earlier concept usually needs review. StudyTree is built around a prerequisite-tree roadmap so upcoming lessons and stages link back to the foundational skills they depend on.',
    highlight: 'Prerequisite-tree roadmap across stages',
  },
  {
    id: 'stages',
    icon: 'graduation-cap',
    tag: 'One Roadmap',
    title: 'From basic counting to graduate research',
    description:
      "You shouldn't have to jump between five different platforms as you grow. Everything lives on a single connected path: from elementary basics all the way to university-level lessons.",
    highlight: 'Pre-K to advanced research',
  },
  {
    id: 'open',
    icon: 'book-check',
    tag: 'Open Source',
    title: 'Free forever, built on how people actually learn',
    description:
      'No paywalls, subscriptions, or ads. StudyTree is open-source (AGPLv3 code, CC BY-SA 4.0 curriculum) and designed around cognitive research, not algorithms trying to keep you glued to a screen.',
    highlight: 'AGPLv3 + CC BY-SA 4.0 | Zero ads or paywalls',
  },
] as const;

export const LANDING_FAQS: readonly LandingFaq[] = [
  {
    id: 'faq-free',
    question: 'Is StudyTree really free?',
    answer:
      'Yes. There are no paywalls, subscriptions, or ads. Platform code is licensed under GNU AGPLv3 and curriculum content under CC BY-SA 4.0.',
  },
  {
    id: 'faq-account',
    question: 'Do I need an account to start learning?',
    answer:
      'No. You can try lessons right away as a guest. Older learners and adults can create a free account to save progress across devices, use Parent family tools for child learning profiles, or opt in early to upcoming Instructor tools.',
  },
  {
    id: 'faq-stuck',
    question: 'What happens if I get stuck on an advanced topic?',
    answer:
      'StudyTree is designed as a prerequisite tree. As new lessons and stages roll out beyond Stage 1, topics will link back to their earlier prerequisites so you can review the foundational concepts you need.',
  },
  {
    id: 'faq-safe',
    question: 'Is StudyTree safe for younger learners?',
    answer:
      'Yes. Learners under 13 can practice all lessons free as anonymous guests with no account required, or parents can set up parent-managed child learning profiles with preset botanical avatars and zero child analytics. Older learner accounts stay minimal with privacy-first initials avatars and no ad tracking or social feeds.',
  },
] as const;

const MATH_TRACK_TITLE = 'Foundations of Mathematics';

function mapSpecReviewStatus(status: SubitizingReviewStatus): LessonReviewStatus {
  return status === 'in-review' ? 'in-review' : 'reviewed';
}

export const MATH_STAGE_DEFINITIONS: readonly StageDefinition[] = [
  {
    stageNumber: 1,
    title: 'Stage 1: Early Foundations',
    ageRange: 'Ages 2 to 6',
  },
  {
    stageNumber: 2,
    title: 'Stage 2: Elementary Foundations',
    ageRange: 'Ages 6 to 11',
  },
] as const;

export const SUBITIZING_COURSE_SLUG = SUBITIZING_DEFAULT_SPEC.slug;
export const SUBITIZING_FEATURED_LESSON_SLUG = 'flash-and-five-frames';
export const SUBITIZING_COURSE_HREF = `/learn/math/${SUBITIZING_COURSE_SLUG}`;
export const SUBITIZING_OVERVIEW_HREF = `${SUBITIZING_COURSE_HREF}/${SUBITIZING_FEATURED_LESSON_SLUG}`;
export const SUBITIZING_PRACTICE_HREF = `${SUBITIZING_OVERVIEW_HREF}/practice`;

export const MATH_CURRICULUM_LESSONS: readonly CurriculumLesson[] = [
  {
    id: SUBITIZING_DEFAULT_SPEC.id,
    slug: SUBITIZING_DEFAULT_SPEC.slug,
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: String(SUBITIZING_DEFAULT_SPEC.lessonNumber).padStart(2, '0'),
    stageNumber: SUBITIZING_DEFAULT_SPEC.stage,
    lessonNumber: SUBITIZING_DEFAULT_SPEC.lessonNumber,
    stageLabel: `Stage ${SUBITIZING_DEFAULT_SPEC.stage}`,
    lessonLabel: `Lesson ${SUBITIZING_DEFAULT_SPEC.lessonNumber}`,
    kicker: `Stage ${SUBITIZING_DEFAULT_SPEC.stage} | Lesson ${SUBITIZING_DEFAULT_SPEC.lessonNumber}`,
    meta: `${MATH_TRACK_TITLE} | Stage ${SUBITIZING_DEFAULT_SPEC.stage} | Lesson ${SUBITIZING_DEFAULT_SPEC.lessonNumber}`,
    title: 'Subitizing',
    description:
      'Recognize small quantities of 2 to 8 at a glance using quick visual flashes, five-frames, and ten-frames.',
    status: 'ready',
    statusLabel: 'Ready',
    href: SUBITIZING_PRACTICE_HREF,
    courseHref: SUBITIZING_COURSE_HREF,
    featuredLessonTitle: 'Flash & Five-Frames',
    overviewHref: SUBITIZING_OVERVIEW_HREF,
    practiceHref: SUBITIZING_PRACTICE_HREF,
    prerequisiteIds: SUBITIZING_DEFAULT_SPEC.prerequisites,
    reviewStatus: mapSpecReviewStatus(SUBITIZING_DEFAULT_SPEC.reviewStatus),
    reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
  },
  {
    id: 'math-s1-03-counting-cardinality',
    slug: 'counting-cardinality',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '02',
    stageNumber: 1,
    lessonNumber: 2,
    stageLabel: 'Stage 1',
    lessonLabel: 'Lesson 2',
    kicker: 'Stage 1 | Lesson 2',
    meta: 'Foundations of Mathematics | Stage 1 | Lesson 2',
    title: 'Counting & Cardinality',
    description:
      'Count objects one-to-one, write numerals 0 to 20, compare quantities, and build 5, 10, and teen numbers with number bonds.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/counting-cardinality',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: ['math-s1-01-subitizing'],
    prerequisiteBridgeNotes: {
      'math-s1-01-subitizing': 'Connects instant sight of small groups with one-to-one counting.',
    },
  },
  {
    id: 'math-s1-04-pattern-recognition',
    slug: 'pattern-recognition',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '03',
    stageNumber: 1,
    lessonNumber: 3,
    stageLabel: 'Stage 1',
    lessonLabel: 'Lesson 3',
    kicker: 'Stage 1 | Lesson 3',
    meta: 'Foundations of Mathematics | Stage 1 | Lesson 3',
    title: 'Pattern Recognition',
    description:
      'Spot repeating and early growing rules across colors, shapes, and quantities, and predict what belongs next.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/pattern-recognition',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: ['math-s1-01-subitizing'],
    prerequisiteBridgeNotes: {
      'math-s1-01-subitizing': 'Extends grouping by eye into spotting repeating quantity rules.',
    },
  },
  {
    id: 'math-s1-02-spatial-sense',
    slug: 'spatial-sense',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '04',
    stageNumber: 1,
    lessonNumber: 4,
    stageLabel: 'Stage 1',
    lessonLabel: 'Lesson 4',
    kicker: 'Stage 1 | Lesson 4',
    meta: 'Foundations of Mathematics | Stage 1 | Lesson 4',
    title: 'Spatial Sense & Object Relations',
    description:
      'Notice position, direction, orientation, and how objects sit beside, inside, or behind one another.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/spatial-sense',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: [],
  },
  {
    id: 'math-s1-06-shape-identification',
    slug: 'shape-identification',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '05',
    stageNumber: 1,
    lessonNumber: 5,
    stageLabel: 'Stage 1',
    lessonLabel: 'Lesson 5',
    kicker: 'Stage 1 | Lesson 5',
    meta: 'Foundations of Mathematics | Stage 1 | Lesson 5',
    title: 'Shape Identification & Composition',
    description:
      'Recognize, compose, and split flat and solid shapes by corners, sides, faces, and equal parts.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/shape-identification',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: ['math-s1-02-spatial-sense'],
  },
  {
    id: 'math-s1-05-comparative-measurement',
    slug: 'comparative-measurement',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '06',
    stageNumber: 1,
    lessonNumber: 6,
    stageLabel: 'Stage 1',
    lessonLabel: 'Lesson 6',
    kicker: 'Stage 1 | Lesson 6',
    meta: 'Foundations of Mathematics | Stage 1 | Lesson 6',
    title: 'Comparative Measurement',
    description:
      'Compare length, height, weight, and capacity directly before measuring with standard units.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/comparative-measurement',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: ['math-s1-03-counting-cardinality', 'math-s1-02-spatial-sense'],
  },
  {
    id: 'math-s2-07-number-sense-place-value',
    slug: 'number-sense-place-value',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '07',
    stageNumber: 2,
    lessonNumber: 7,
    stageLabel: 'Stage 2',
    lessonLabel: 'Lesson 7',
    kicker: 'Stage 2 | Lesson 7',
    meta: 'Foundations of Mathematics | Stage 2 | Lesson 7',
    title: 'Number Sense & Place Value',
    description: 'Group tens and ones so multi-digit numbers feel structured instead of memorized.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/number-sense-place-value',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: [
      'math-s1-01-subitizing',
      'math-s1-03-counting-cardinality',
      'math-s1-04-pattern-recognition',
    ],
    prerequisiteBridgeNotes: {
      'math-s1-01-subitizing':
        'Builds directly on ten-frame groups of 5 and 10 to form tens and ones.',
    },
  },
  {
    id: 'math-s2-10-elementary-measurement',
    slug: 'elementary-measurement',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '11',
    stageNumber: 2,
    lessonNumber: 11,
    stageLabel: 'Stage 2',
    lessonLabel: 'Lesson 11',
    kicker: 'Stage 2 | Lesson 11',
    meta: 'Foundations of Mathematics | Stage 2 | Lesson 11',
    title: 'Elementary Measurement',
    description:
      'Measure length, mass, capacity, time, and 3D cubic volume with standard units and estimate with confidence.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/elementary-measurement',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: ['math-s1-05-comparative-measurement', 'math-s2-07-number-sense-place-value'],
  },
  {
    id: 'math-s2-11-elementary-geometry',
    slug: 'elementary-geometry',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '12',
    stageNumber: 2,
    lessonNumber: 12,
    stageLabel: 'Stage 2',
    lessonLabel: 'Lesson 12',
    kicker: 'Stage 2 | Lesson 12',
    meta: 'Foundations of Mathematics | Stage 2 | Lesson 12',
    title: 'Elementary Geometry',
    description:
      'Explore angles, polygons, symmetry, perimeter, area, and the first-quadrant coordinate plane.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
    courseHref: '/learn/math/elementary-geometry',
    overviewHref: null,
    practiceHref: null,
    prerequisiteIds: ['math-s1-06-shape-identification'],
  },
] as const;

export const STAGE_1_MATH_LESSONS: readonly CurriculumLesson[] = MATH_CURRICULUM_LESSONS.filter(
  (lesson) => lesson.stageNumber === 1,
);

export const SUBITIZING_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'What Is Subitizing? Flash & Five-Frames Lesson | StudyTree',
  seoDescription:
    'Learn what subitizing is and practice instant counter recognition across 9 interactive rounds with five-frames, ten-frames, and parent tips for ages 2 to 6.',
  excerpt:
    'Before children count one by one, they can often tell at a glance when there are two, three, or four objects in front of them. That direct recognition is called subitizing, and it anchors early number sense in something learners already perceive.',
  facts: [
    { label: 'Length', value: '9 interactive rounds (~5 min)' },
    { label: 'Range', value: 'Quantities 2 to 8' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 9 rounds',
  roundGroups: [
    {
      tag: 'Rounds 1 to 4',
      title: 'Spotting 2, 3, and 4 at a glance',
      description:
        'Counters flash briefly in clean and scattered arrangements so learners practice recognizing small groups right away without counting one by one.',
    },
    {
      tag: 'Round 5',
      title: 'Seeing 5 in a five-frame',
      description:
        'Two-color counters sit inside a five-frame so learners notice how smaller groups combine to make 5 (like 3 and 2).',
    },
    {
      tag: 'Rounds 6 to 8',
      title: 'Building 6, 7, and 8 with ten-frames',
      description:
        'A full top row of 5 anchors the eye while the second row adds 1, 2, or 3 more, laying clear visual groundwork for addition and place value.',
    },
    {
      tag: 'Round 9',
      title: 'Spotting 4 in a new shape',
      description:
        'Counters shift to hexagons in a fresh layout so learners confirm that quantity stays the same even when shapes and positions change.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'This lesson separates viewing time from answering time. Counters flash briefly to encourage instant recognition, while tapping an answer stays completely untimed so young hands never feel rushed.',
    'If a learner wants another look, Peek Again replays the flash anytime, and Steady view keeps the counters visible for relaxed counting and discussion with zero score penalty.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'No prerequisites.',
  curriculumFitNoPrereqsBody:
    'Subitizing is a Stage 1 starting point, so learners can begin right here.',
  curriculumFitFooter: 'Part of Stage 1: Early Foundations in Mathematics',
  faqHeading: 'Common questions about subitizing',
  faqs: [
    {
      id: 'subitizing-faq-what',
      question: 'What is subitizing, and how is it different from counting?',
      answer:
        'Subitizing is recognizing how many objects are in a small group (usually 1 to 4) immediately at a glance, without counting them one by one. For slightly larger groups like 5, 7, or 8, learners spot two smaller parts they already know (such as a full row of 5 plus 2 more) and combine them visually.',
    },
    {
      id: 'subitizing-faq-age',
      question: 'What age is Subitizing meant for?',
      answer:
        'Subitizing opens Stage 1 (typically ages 2 to 6), though older learners who still rely on counting small quantities one by one often benefit from a quick refresher.',
    },
    {
      id: 'subitizing-faq-flash',
      question: 'Why do the counters disappear before you tap an answer?',
      answer:
        'A short viewing window encourages the brain to take in the whole group at once instead of pointing and counting. Answering itself is never timed, and learners can tap Peek Again or turn on Steady view anytime with no penalty.',
    },
    {
      id: 'subitizing-faq-frames',
      question: 'How do five-frames and ten-frames help beyond this lesson?',
      answer:
        'Seeing counters inside a steady row of 5 or 10 builds a lasting mental picture of how numbers split and combine (like 3 and 2 making 5, or 5 and 3 making 8). That visual anchor carries straight into counting, addition, subtraction, and place value.',
    },
  ],
  ctaTitle: 'Ready to try Subitizing?',
  ctaSubtitle: '9 untimed rounds, visual practice, jump right in.',
};

export const SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Seeing 5 as Parts: Five-Frame Math Lesson | StudyTree',
  seoDescription:
    'Practice seeing 5 as smaller parts like 3 and 2 or 4 and 1 across 8 interactive five-frame rounds with direct well-tapping for ages 2 to 6.',
  excerpt:
    'Once learners recognize small groups of 1 to 4 at a glance, the next step is seeing how two smaller parts combine to fill a five-frame. Spotting full rows of 5 alongside 1-spot-open checks of 4 builds intuitive readiness for mental addition and subtraction.',
  facts: [
    { label: 'Length', value: '8 interactive rounds (~5 min)' },
    { label: 'Range', value: 'Parts of 5 (with 4-spot checks)' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 8 rounds',
  roundGroups: [
    {
      tag: 'Rounds 1 to 2',
      title: 'Spotting 3 and 2, then 4 and 1 inside a full five-frame',
      description:
        'Two-color counters flash briefly inside a steady five-frame so learners recognize a full row of 5 through its visual parts.',
    },
    {
      tag: 'Rounds 3 to 4',
      title: 'Tapping empty spots to fill 5',
      description:
        'The frame stays steady with 2 or 3 green counters already placed, and learners tap empty recessed wells directly to complete the row of 5.',
    },
    {
      tag: 'Rounds 5 to 8',
      title: 'Checking 1-spot-open 4s, fading color cues, and transferring beyond the tray',
      description:
        'Mixes full rows of 5 (all-green counters and outside-tray clusters) with 1-spot-open five-frames of 4 (including hexagon counters) so learners verify whether the row is full.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'This lesson pairs quick five-frame flashes with steady fill-to-5 rounds. On fill rounds, the counters stay visible so learners can tap empty spots directly without rushing or dragging.',
    'When a learner misses a full five-frame or adds the wrong number of blue counters, the frame stays visible afterward to show both parts filling all 5 spots together.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Builds on Lesson 1.',
  curriculumFitNoPrereqsBody:
    'Learners who completed Flash & Five-Frames are ready to explore all the partner pairs that combine to make 5.',
  curriculumFitFooter: 'Part of Stage 1: Early Foundations in Mathematics',
  faqHeading: 'Common questions about seeing 5 as parts',
  faqs: [
    {
      id: 'seeing-five-faq-why-parts',
      question: 'Why practice seeing 5 as 3 and 2 or 4 and 1 before formal addition?',
      answer:
        'Knowing the partner pairs that make 5 visually gives children a concrete mental picture before they ever see a plus sign. Later, when they meet 3 + 2 or 5 - 3, they already know how the pieces fit together inside a row of 5.',
    },
    {
      id: 'seeing-five-faq-fill-rounds',
      question: 'Why do Rounds 3 and 4 stay steady instead of flashing?',
      answer:
        'Completing a missing part asks learners to inspect how many spots are already full and how many empty wells remain. Keeping the tray steady lets children tap empty spots at their own pace and see the finished row of 5 take shape.',
    },
    {
      id: 'seeing-five-faq-single-color',
      question: 'Why does Round 6 switch from two colors to all green counters?',
      answer:
        'Two colors help learners notice partner groups at first, while a single-color five-frame fades that support so children recognize a full row of 5 even when every counter looks the same.',
    },
  ],
  ctaTitle: 'Ready to practice Seeing 5 as Parts?',
  ctaSubtitle: '8 untimed rounds, visual practice, jump right in.',
};

export const BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Building 6 to 10 on a Ten-Frame: Math Lesson | StudyTree',
  seoDescription:
    'Use a full top row of 5 to recognize 6 through 10 at a glance across 8 interactive ten-frame rounds for ages 2 to 6.',
  excerpt:
    'Once learners recognize a full row of 5 without counting, a ten-frame lets them spot 6 through 10 at a glance. Seeing 5 on top plus extra counters on the bottom row, while noticing how many empty spots remain to 10, builds clear visual number sense for addition and place value.',
  facts: [
    { label: 'Length', value: '8 interactive rounds (~5 min)' },
    { label: 'Range', value: 'Quantities 6 to 10' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 8 rounds',
  roundGroups: [
    {
      tag: 'Rounds 1 to 2',
      title: 'Anchoring 6 and 7 on a full top row of 5',
      description:
        'A full top row of 5 green counters anchors the eye while 1 or 2 blue counters on the bottom row show 6 and 7 at a glance.',
    },
    {
      tag: 'Rounds 3 to 5',
      title: 'Spotting 8, 9, and a full 10',
      description:
        'Empty bottom spaces make 8 and 9 stand out right away (just 2 or 1 away from 10), leading naturally to two full rows of 5 for 10.',
    },
    {
      tag: 'Rounds 6 to 8',
      title: 'Fading color cues and transferring shapes',
      description:
        'Single-color ten-frames for 6 and 9 plus hexagon counters for 8 confirm that the top row of 5 still anchors every total.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'This lesson helps children move past counting from 1 by treating the full top row as 5. Answering stays completely untimed, and Peek Again or Steady view are always available with zero score penalty.',
    'When 8 or 9 appears, notice the empty spaces on the bottom row together: seeing 9 as 5 and 4 (just 1 empty spot short of 10) gives learners an intuitive mental bridge to 10.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Builds on Seeing 5 as Parts.',
  curriculumFitNoPrereqsBody:
    'Learners who see 5 as a complete row are ready to anchor 6 through 10 on a ten-frame without counting from 1.',
  curriculumFitFooter: 'Part of Stage 1: Early Foundations in Mathematics',
  faqHeading: 'Common questions about building 6 to 10',
  faqs: [
    {
      id: 'ten-frame-faq-five-anchor',
      question: 'Why does a ten-frame fill the top row of 5 before starting the bottom row?',
      answer:
        'Filling the top row first turns 5 into a reliable visual anchor. Instead of counting eight loose counters one by one, learners spot a full top row of 5 and 3 more on the bottom to recognize 8 right away.',
    },
    {
      id: 'ten-frame-faq-empty-spaces',
      question: 'How do empty spaces on the bottom row help children recognize 8 and 9?',
      answer:
        'A nearly full ten-frame makes the distance to 10 visible at a glance. Seeing 1 empty space on the bottom row shows that 9 is 1 away from 10, while 2 empty spaces show that 8 is 2 away from 10.',
    },
    {
      id: 'ten-frame-faq-single-color',
      question: 'Why do later ten-frame rounds switch to all green counters and hexagon shapes?',
      answer:
        'Two colors highlight the 5-and-more structure early on, while single-color frames and hexagon counters fade those visual cues so children recognize 6 through 10 by row structure alone.',
    },
  ],
  ctaTitle: 'Ready to practice Building 6 to 10?',
  ctaSubtitle: '8 untimed rounds, visual practice, jump right in.',
};

export const PARTS_SAME_WHOLE_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Parts That Make the Same Whole: Math Lesson | StudyTree',
  seoDescription:
    'Compare two trays with different parts that make the same total, then build 4, 5, and 6 a new way across 8 interactive rounds for ages 2 to 6.',
  excerpt:
    'Once children spot quantities inside five-frames and ten-frames, the next big insight is that the same whole can be made in more than one way. Comparing 2 and 2 beside 3 and 1 for 4, then building new splits by tapping empty wells, builds flexible readiness for mental addition.',
  facts: [
    { label: 'Length', value: '8 interactive rounds (~5 min)' },
    { label: 'Range', value: 'Totals 4 to 7' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 8 rounds',
  roundGroups: [
    {
      tag: 'Rounds 1 to 2',
      title: 'Matching two trays with the same total',
      description:
        'Compare a steady reference tray against two visual choices to spot which tray makes the same whole using different parts.',
    },
    {
      tag: 'Rounds 3 to 5',
      title: 'Building 4, 5, and 6 a new way',
      description:
        'Tap empty wells to add blue counters until the second tray matches the reference total with a fresh combination of green and blue parts.',
    },
    {
      tag: 'Rounds 6 to 8',
      title: 'Transferring new part splits to ten-frames and clusters',
      description:
        'Quick flashes of 3 and 3, 4 and 3, and outside-tray hexagon clusters confirm that both parts combine to make the whole in any layout.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'This lesson opens with steady side-by-side tray comparisons before moving into quick flashes. Learners can inspect both trays at their own pace, tap matching cards or empty spots directly, and see the equals link light up when both sides share the same total.',
    'If a learner picks a different total or counts only one color on the final flash rounds, both parts stay visible afterward so you can name the green part, the blue part, and the whole together.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Builds on Building 6 to 10 on a Ten-Frame.',
  curriculumFitNoPrereqsBody:
    'Learners who can spot quantities inside five-frames and ten-frames are ready to see that one total can split into different partner pairs.',
  curriculumFitFooter: 'Part of Stage 1: Early Foundations in Mathematics',
  faqHeading: 'Common questions about parts that make the same whole',
  faqs: [
    {
      id: 'same-whole-faq-why-compare',
      question: 'Why compare two different splits for the same total before formal addition?',
      answer:
        'Seeing that 2 and 2 makes 4 and 3 and 1 also makes 4 shows children that a number is flexible rather than tied to one picture. That flexibility makes mental addition, subtraction, and regrouping much easier later on.',
    },
    {
      id: 'same-whole-faq-steady-build',
      question: 'Why do the matching and building rounds stay steady instead of flashing?',
      answer:
        'Comparing two trays and building a matching total invite careful visual inspection rather than a quick flash. Keeping those trays steady lets young hands tap empty wells at their own pace and check that both sides show the same whole.',
    },
    {
      id: 'same-whole-faq-both-parts',
      question: 'What if a learner counts only the green counters or only the blue counters?',
      answer:
        'Color contrast helps children notice the two parts quickly, though some learners focus on just one color at first. After every round, both colors stay visible together so you can name each part and the combined total side by side.',
    },
  ],
  ctaTitle: 'Ready to practice Parts That Make the Same Whole?',
  ctaSubtitle: '8 untimed rounds, visual practice, jump right in.',
};

export const LEARN_LAYOUT_OPTIONS: readonly LearnLayoutOption[] = [
  {
    value: 'default',
    label: 'Default',
    description:
      'Keeps your current lesson and track at the top, with upcoming subjects tucked below.',
  },
  {
    value: 'compact',
    label: 'Compact',
    description: 'Switches between subjects from a single compact tab bar with one track in view.',
  },
  {
    value: 'browse',
    label: 'Browse',
    description: 'Shows all subjects together in a browsable hub above your active lesson track.',
  },
] as const;

export function getSubjectById(id: SubjectId): CurriculumSubject | undefined {
  return SUBJECTS.find((subject) => subject.id === id);
}

export function getActiveSubjects(): readonly CurriculumSubject[] {
  return SUBJECTS.filter((subject) => subject.status === 'active');
}

export function getUpcomingSubjects(): readonly CurriculumSubject[] {
  return SUBJECTS.filter((subject) => subject.status === 'upcoming');
}

export function getFeaturedLesson(subjectId: SubjectId = 'math'): CurriculumLesson | undefined {
  return (
    MATH_CURRICULUM_LESSONS.find(
      (lesson) => lesson.subjectId === subjectId && lesson.status === 'ready',
    ) ?? MATH_CURRICULUM_LESSONS.find((lesson) => lesson.subjectId === subjectId)
  );
}

/**
 * Returns the prototype-safe bridge note explaining why a dependent lesson
 * follows a given prerequisite unit, or null when no specific note is defined.
 */
export function getPrerequisiteBridgeNote(
  lesson: Pick<CurriculumLesson, 'prerequisiteBridgeNotes'>,
  prerequisiteId: string,
): string | null {
  const notes = lesson.prerequisiteBridgeNotes;
  if (!notes || !Object.hasOwn(notes, prerequisiteId)) {
    return null;
  }
  const note = notes[prerequisiteId];
  return typeof note === 'string' && note.trim().length > 0 ? note : null;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

const OWNED_STUDYTREE_HOSTS = new Set([
  'studytree.org',
  'assets.studytree.org',
  'quaintstudios.com',
]);

/**
 * Returns a validated https review URL only when a lesson is actively in review.
 */
export function getSafeReviewUrl(
  lesson: Pick<CurriculumLesson, 'reviewStatus' | 'reviewUrl'>,
): string | null {
  if (lesson.reviewStatus !== 'in-review' || typeof lesson.reviewUrl !== 'string') {
    return null;
  }
  if (hasControlChars(lesson.reviewUrl)) {
    return null;
  }
  const trimmed = lesson.reviewUrl.trim();
  if (trimmed.length === 0 || !trimmed.startsWith('https://')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname.length === 0 ||
      parsed.username !== '' ||
      parsed.password !== ''
    ) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Returns true only for validated https URLs targeting owned StudyTree or
 * Quaint Studios destinations without embedded credentials or custom ports.
 */
export function isOwnedStudyTreeUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || hasControlChars(rawUrl)) {
    return false;
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || !trimmed.startsWith('https://')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      parsed.hostname.length === 0 ||
      parsed.username !== '' ||
      parsed.password !== '' ||
      parsed.port !== ''
    ) {
      return false;
    }
    if (OWNED_STUDYTREE_HOSTS.has(parsed.hostname)) {
      return true;
    }
    if (parsed.hostname === 'github.com') {
      const normalizedPath = parsed.pathname.toLowerCase();
      return normalizedPath === '/quaint-studios' || normalizedPath.startsWith('/quaint-studios/');
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Returns rel="noopener" for owned StudyTree destinations so origin-level referrer
 * attribution works, and rel="noopener noreferrer" for third-party or invalid URLs.
 */
export function getExternalLinkRel(rawUrl: string): 'noopener' | 'noopener noreferrer' {
  return isOwnedStudyTreeUrl(rawUrl) ? 'noopener' : 'noopener noreferrer';
}
