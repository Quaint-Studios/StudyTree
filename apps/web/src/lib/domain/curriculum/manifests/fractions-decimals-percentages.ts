/**
 * Lazy-loaded Course, Unit, and Lesson manifest for Stage 2 Course 09:
 * Fractions, Decimals & Percentages.
 */

import type { LessonOverviewContent } from '#lib/domain/curriculum/catalog.ts';
import {
  getMathCourseBySlug,
  getMathCourseHref,
  getMathLessonHref,
  getMathLessonPracticeHref,
} from '#lib/domain/curriculum/math-courses.ts';
import type {
  CurriculumCourseManifest,
  CurriculumUnit,
} from '#lib/domain/curriculum/math-manifests.ts';

const fractionsCourse = getMathCourseBySlug('fractions-decimals-percentages');
if (!fractionsCourse) {
  throw new Error(
    'Missing canonical Fractions, Decimals & Percentages course summary in MATH_COURSES.',
  );
}

const COURSE_SLUG = fractionsCourse.slug;
const MORE_CUTS_LESSON_SLUG = 'more-cuts-make-smaller-pieces';
const NUMBER_LINE_LESSON_SLUG = 'fractions-on-the-number-line';
const SAME_SIZE_LESSON_SLUG = 'same-size-different-cuts';
const BENCHMARK_COMPARING_LESSON_SLUG = 'benchmark-comparing';
const FRACTIONS_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-2/09-fractions-decimals-percentages/README.md';

export const MORE_CUTS_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Why More Cuts Shrink Each Piece: Fractions Lesson | StudyTree',
  seoDescription:
    'Discover why cutting a whole into more equal pieces shrinks each unit fraction across 6 visual bar puzzles for ages 6 to 11. Free with no login.',
  excerpt:
    'With whole numbers, 8 is always bigger than 4, so many learners expect $\\frac{1}{8}$ to be bigger than $\\frac{1}{4}$. Sharing one bar equally among more people flips that pattern: more equal cuts make every single piece smaller.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Unit fractions and equal cuts' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Predicting unit sizes and checking equal fourths',
      description:
        'Predict whether $\\frac{1}{4}$ or $\\frac{1}{8}$ is larger before veiled shutters slide open, then test whether shading 1 of 4 uneven pieces still equals $\\frac{1}{4}$.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Slicing mystery bars and fitting between bounds',
      description:
        'Pick equal cut counts and shade directly to match an unlabeled $\\frac{1}{3}$ target (or equivalent $\\frac{2}{6}$), then build a single unit piece strictly between $\\frac{1}{6}$ and $\\frac{1}{3}$.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Beating whole-number bias and ordering unit fractions',
      description:
        'Compare $\\frac{1}{9}$ against $\\frac{1}{5}$ without peeking first, then arrange $\\frac{1}{8}$, $\\frac{1}{5}$, and $\\frac{1}{3}$ from smallest to largest and verify with an aligned bar staircase.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'This lesson uses equal-width horizontal fraction bars flush at 0 rather than circular pies so piece widths compare cleanly along one line. Shutters stay closed while a learner thinks through $\\frac{1}{4}$ versus $\\frac{1}{8}$ or $\\frac{1}{9}$ versus $\\frac{1}{5}$, then sweep open to prove the size relationship visually.',
    'Every puzzle stays untimed. On a first miss, StudyTree offers a calm conceptual nudge and Try Again without spoiling the visual proof, revealing aligned bars and equal-fourths references once solved or after a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Opens Stage 2 Fractions.',
  curriculumFitNoPrereqsBody:
    'Builds on equal-group arithmetic to establish equal partitioning and unit-fraction size before number lines and fraction equivalence.',
  curriculumFitFooter: 'Part of Stage 2: Elementary School in Mathematics',
  faqHeading: 'Common questions about unit fractions',
  faqs: [
    {
      id: 'more-cuts-faq-inverse',
      question: 'Why is 1/4 larger than 1/8 when 8 is greater than 4?',
      answer:
        'The bottom number (denominator) counts how many equal pieces share one whole. Cutting the same bar into 8 equal parts makes each piece half as wide as cutting it into 4 parts, so two $\\frac{1}{8}$ pieces fit inside one $\\frac{1}{4}$ piece.',
    },
    {
      id: 'more-cuts-faq-bars',
      question: 'Why does StudyTree use horizontal fraction bars instead of circular pizza pies?',
      answer:
        'Aligned horizontal bars keep every whole the exact same length from 0 to 1, making odd denominators like $\\frac{1}{3}$, $\\frac{1}{5}$, and $\\frac{1}{9}$ easy to compare side by side and connecting straight into number lines.',
    },
    {
      id: 'more-cuts-faq-veiled',
      question: 'Why do some puzzles hide the fraction bars until a learner answers?',
      answer:
        'Hiding the bars during prediction encourages children to reason about what the denominator means instead of glancing at the longest shaded rectangle first. As soon as they commit, the shutters open to show why $\\frac{1}{5}$ is wider than $\\frac{1}{9}$.',
    },
  ],
  ctaTitle: 'Ready to try Why More Cuts Shrink Each Piece?',
  ctaSubtitle: '6 untimed visual puzzles, calm proof reveals, jump right in.',
};

export const NUMBER_LINE_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Fractions on the Number Line: Stage 2 Lesson | StudyTree',
  seoDescription:
    'Count equal spaces to place fractions on 0 to 1 and 0 to 2 number lines across 6 interactive puzzles for ages 6 to 11. Free with no login.',
  excerpt:
    'Every fraction names an exact point on a number line, not just a shaded piece of a bar. Counting equal spaces from 0 instead of tick marks lets you place $\\frac{1}{2}$, $\\frac{3}{4}$, and $\\frac{2}{5}$ between 0 and 1, and continue smoothly past 1 to $\\frac{5}{4}$ and $\\frac{3}{2}$.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Number lines (0 to 1 and 0 to 2)' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Warming up with halves and spotting tick-mark traps',
      description:
        'Place $\\frac{1}{2}$ on a bare 0 to 1 line without pre-drawn tick marks, then check whether drawing 4 interior ticks really marks $\\frac{1}{4}$ or creates 5 equal spaces ending at $\\frac{4}{5}$.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Estimating fourths and fifths between 0 and 1',
      description:
        'Locate $\\frac{3}{4}$ and $\\frac{2}{5}$ on bare 0 to 1 number lines using mental halfway landmarks before parabolic jump arcs confirm each equal interval.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Continuing past 1 whole on 0 to 2 number lines',
      description:
        'Step beyond 1 whole to place $\\frac{5}{4}$ and $\\frac{3}{2}$ on bare 0 to 2 rails, seeing how $\\frac{4}{4}$ and $\\frac{2}{2}$ reach 1 before one more unit jump lands on target.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'Many children look at a number line and count tick marks instead of the equal spaces between them, so four marks inside 0 to 1 look like fourths even though they make five spaces. Keeping the rail bare before each answer invites learners to estimate distance from 0 before jump arcs reveal the exact equal intervals.',
    'Every puzzle stays untimed. On a first miss, StudyTree offers a calm spatial cue such as a $\\frac{1}{2}$ landmark or the span from 0 to 1 without spoiling the target tick, then reveals full jump proofs once solved or on a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Continues Stage 2 Fractions.',
  curriculumFitNoPrereqsBody:
    'Builds directly on Why More Cuts Shrink Each Piece by turning unit-fraction bar lengths into measured jumps along 0 to 1 and 0 to 2 number lines before fraction equivalence.',
  curriculumFitFooter: 'Part of Stage 2: Elementary School in Mathematics',
  faqHeading: 'Common questions about fractions on a number line',
  faqs: [
    {
      id: 'number-line-faq-spaces',
      question: 'Why do 4 tick marks between 0 and 1 make fifths instead of fourths?',
      answer:
        'Each interior tick cuts the line into one more section, just like cutting a ribbon 4 times creates 5 pieces. Fractions measure equal spaces starting from 0, so the fourth interior tick lands at $\\frac{4}{5}$ while $\\frac{1}{4}$ stops after 1 of 4 equal spaces.',
    },
    {
      id: 'number-line-faq-bare',
      question: 'Why does StudyTree start with a bare number line instead of pre-drawn ticks?',
      answer:
        'When ticks are pre-drawn, learners can count marks mechanically without thinking about fraction size. Placing $\\frac{3}{4}$ or $\\frac{2}{5}$ on a bare line builds real mental benchmarks around $\\frac{1}{2}$ and 1 before jump arcs confirm the exact spot.',
    },
    {
      id: 'number-line-faq-past-one',
      question: 'How can a fraction like 5/4 or 3/2 be larger than 1?',
      answer:
        'A fraction counts repeated jumps of one unit size from 0. Four jumps of $\\frac{1}{4}$ reach 1 whole ($\\frac{4}{4}$), so a fifth jump lands at $\\frac{5}{4}$, and three jumps of $\\frac{1}{2}$ reach halfway between 1 and 2 at $\\frac{3}{2}$.',
    },
  ],
  ctaTitle: 'Ready to try Fractions on the Number Line?',
  ctaSubtitle: '6 untimed number-line puzzles, calm jump proofs, jump right in.',
};

export const SAME_SIZE_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Same Size, Different Cuts: Fractions Lesson | StudyTree',
  seoDescription:
    'Split, simplify, and match equivalent fractions across 6 visual bar puzzles with locked denominators for ages 6 to 11. Free with no login.',
  excerpt:
    'Two fractions can use completely different numbers and still measure the exact same length. Splitting each third into smaller equal pieces shows why $\\frac{2}{3}$ equals $\\frac{4}{6}$, and merging pairs of cuts shows why $\\frac{6}{8}$ simplifies cleanly to $\\frac{3}{4}$.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Equivalent fractions and simplifying' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Splitting halves into fourths and rebuilding thirds',
      description:
        'Cut a bar into fourths to match $\\frac{1}{2}$ with $\\frac{2}{4}$, then build a fraction equal to $\\frac{2}{3}$ when the 3-piece cut button is locked.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Finding hidden thirds and merging eighths into fourths',
      description:
        'Build an equivalent for $\\frac{1}{3}$ without using thirds, then simplify $\\frac{6}{8}$ into $\\frac{3}{4}$ using fewer than 8 pieces as paired seams merge together.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Simplifying sixths and hunting every match for 1/2',
      description:
        'Group pairs of sixths to rebuild $\\frac{4}{6}$ as $\\frac{2}{3}$, then pick every fraction equal to $\\frac{1}{2}$ among $\\frac{2}{4}$, $\\frac{3}{8}$, $\\frac{4}{8}$, and $\\frac{3}{6}$ before aligned bars verify each match.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'Children often memorize a rule like "multiply the top and bottom by the same number" without realizing the total shaded length never changes. Locking out familiar denominators like thirds, eighths, or sixths invites learners to test real cut counts and discover why splitting or merging equal slices keeps the quantity identical.',
    'Every puzzle stays untimed with zero pre-commit alignment lasers. On a first miss, StudyTree offers a calm conceptual nudge and Try Again without giving away the answer, then reveals dashed overlay cuts, merged seams, or parallel $\\frac{1}{2}$ landmark bars once solved or after a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Opens Unit 2 of Stage 2 Fractions.',
  curriculumFitNoPrereqsBody:
    'Builds on unit fractions and number lines to show how splitting and merging equal cuts preserves length before comparing unlike fractions with benchmarks.',
  curriculumFitFooter: 'Part of Stage 2: Elementary School in Mathematics',
  faqHeading: 'Common questions about equivalent fractions',
  faqs: [
    {
      id: 'same-size-faq-equal',
      question: 'How can 2/4 and 1/2 be equal when 2 and 4 are bigger numbers?',
      answer:
        'Cutting each half into 2 smaller pieces doubles both the total pieces in the bar and the number of shaded pieces. Because every piece is half as wide, shading 2 fourths covers the exact same length as shading 1 half ($\\frac{1}{2} = \\frac{2}{4}$).',
    },
    {
      id: 'same-size-faq-locked',
      question: 'Why does StudyTree lock out the original denominator on equivalence puzzles?',
      answer:
        'Locking out thirds when building $\\frac{2}{3}$ or eighths when rebuilding $\\frac{6}{8}$ prevents simply copying the top bar. Learners must find a cut count that splits or groups the original pieces evenly, discovering $\\frac{4}{6}$, $\\frac{6}{9}$, $\\frac{8}{12}$, or simplified $\\frac{3}{4}$ on their own.',
    },
    {
      id: 'same-size-faq-simplify',
      question: 'What does simplifying a fraction like 6/8 to 3/4 mean visually?',
      answer:
        'Simplifying means merging equal neighboring pieces into larger shares without changing how much of the bar is shaded. Grouping every 2 eighths into 1 fourth removes the odd interior seams and shows directly that $\\frac{6}{8} = \\frac{3}{4}$.',
    },
  ],
  ctaTitle: 'Ready to try Same Size, Different Cuts?',
  ctaSubtitle: '6 untimed equivalence puzzles, calm visual proofs, jump right in.',
};

export const BENCHMARK_COMPARING_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Smart Comparing and Benchmarks: Fractions Lesson | StudyTree',
  seoDescription:
    'Compare unlike fractions using 1/2 landmarks, piece width, and gaps to 1 across 6 visual puzzles for ages 6 to 11. Free with no login.',
  excerpt:
    'You do not need common denominators for every fraction comparison. Checking each fraction against $\\frac{1}{2}$, comparing equal piece counts like $\\frac{3}{5}$ and $\\frac{3}{8}$, or measuring the missing gap to 1 whole lets you decide quickly and accurately before aligned bars verify your answer.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Benchmarks (1/2 and 1) and ordering' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Splitting unlike fractions across a 1/2 landmark',
      description:
        'Compare $\\frac{3}{8}$ against $\\frac{4}{6}$ and $\\frac{5}{8}$ against $\\frac{2}{5}$ without bars on screen first, checking which fraction stays below $\\frac{1}{2}$ and which crosses past it.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Comparing piece width and missing gaps to 1 whole',
      description:
        'Predict whether $\\frac{3}{5}$ or $\\frac{3}{8}$ reaches farther when both have 3 pieces, then compare $\\frac{5}{6}$ and $\\frac{7}{8}$ by spotting whether $\\frac{1}{6}$ or $\\frac{1}{8}$ leaves a smaller gap to 1.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Spotting hidden ties and ordering unlike fractions',
      description:
        'Catch that $\\frac{4}{8}$ and $\\frac{3}{6}$ both land right on $\\frac{1}{2}$, then arrange $\\frac{4}{9}$, $\\frac{1}{2}$, and $\\frac{7}{8}$ from smallest to largest and confirm with a three-bar race.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'Cross-multiplying by rote hides what fractions actually mean. Comparing against landmarks like $\\frac{1}{2}$ and 1 builds real number sense: noticing that $\\frac{3}{8}$ sits below $\\frac{1}{2}$ while $\\frac{4}{6}$ sits above it settles the comparison immediately, and seeing that $\\frac{7}{8}$ is missing only $\\frac{1}{8}$ from 1 whole shows why it beats $\\frac{5}{6}$.',
    'Every puzzle stays untimed and holds back visual bars until a learner commits. On a first miss, StudyTree offers a calm landmark nudge and Try Again without revealing the answer, then rolls out $\\frac{1}{2}$ split lines, residual gap calipers, or aligned proof bars once solved or after a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Completes Unit 2 of Stage 2 Fractions.',
  curriculumFitNoPrereqsBody:
    'Combines unit-fraction piece width, number-line magnitude, and fraction equivalence into flexible mental comparing strategies before fraction addition and subtraction.',
  curriculumFitFooter: 'Part of Stage 2: Elementary School in Mathematics',
  faqHeading: 'Common questions about comparing fractions',
  faqs: [
    {
      id: 'benchmark-faq-half',
      question: 'How does using 1/2 as a landmark help compare unlike fractions?',
      answer:
        'When one fraction falls below $\\frac{1}{2}$ and the other crosses past $\\frac{1}{2}$, you can tell which is larger right away without changing denominators. Half of 8 is 4, so $\\frac{3}{8}$ is less than $\\frac{1}{2}$, while half of 6 is 3, so $\\frac{4}{6}$ is greater than $\\frac{1}{2}$.',
    },
    {
      id: 'benchmark-faq-residual',
      question: 'Why is 7/8 larger than 5/6 when both are just 1 piece short of 1 whole?',
      answer:
        'Think about the empty gap left before reaching 1 whole. $\\frac{5}{6}$ is missing $\\frac{1}{6}$ and $\\frac{7}{8}$ is missing $\\frac{1}{8}$. Because eighths are smaller pieces than sixths, $\\frac{7}{8}$ has a smaller missing gap and reaches closer to 1.',
    },
    {
      id: 'benchmark-faq-hidden-bars',
      question: 'Why do duel puzzles hide the fraction bars until after a choice is made?',
      answer:
        'Keeping the bars hidden while deciding nudges learners to reason with $\\frac{1}{2}$, piece size, and missing gaps instead of eyeballing the longest bar first. Right after they answer, aligned bars and landmark lines appear to confirm the reasoning visually.',
    },
  ],
  ctaTitle: 'Ready to try Smart Comparing and Benchmarks?',
  ctaSubtitle: '6 untimed benchmark puzzles, calm visual proofs, jump right in.',
};

const FRACTIONS_UNITS: readonly CurriculumUnit[] = [
  {
    id: 'math-c09-u1',
    unitNumber: 1,
    label: 'Unit 1',
    title: 'Unit fractions, equal partitioning, and number lines',
    description:
      'Partition wholes into equal parts, read m/n as m copies of the unit fraction 1/n, and locate fractions accurately as points on a number line.',
    status: 'ready',
    lessons: [
      {
        id: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
        progressLessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
        slug: MORE_CUTS_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 1,
        lessonNumber: 1,
        title: 'Why More Cuts Shrink Each Piece',
        subtitle: '6 untimed puzzles',
        description:
          'Discover why cutting the same whole into more equal pieces shrinks each share, spot unequal cuts, and order unit fractions.',
        status: 'ready',
        engine: 'fractions',
        specId: MORE_CUTS_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, MORE_CUTS_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, MORE_CUTS_LESSON_SLUG),
        updatedAt: '2026-12-28',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: FRACTIONS_REVIEW_URL,
        educationalLevel: 'Grades 3 to 5 (UK KS2)',
        teaches: [
          'Equal partitioning of a whole into unit fractions',
          'Inverse denominator size (why more equal cuts shrink each piece)',
          'Ordering unit fractions by piece width',
        ],
        overviewContent: MORE_CUTS_OVERVIEW_CONTENT,
      },
      {
        id: 'math-s2-09-u1-fractions-on-the-number-line',
        progressLessonId: 'math-s2-09-u1-fractions-on-the-number-line',
        slug: NUMBER_LINE_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 1,
        lessonNumber: 2,
        title: 'Fractions on the Number Line',
        subtitle: '6 untimed puzzles',
        description:
          'Count equal spaces instead of tick marks and place fractions onto bare 0 to 1 and 0 to 2 number lines.',
        status: 'ready',
        engine: 'fractions',
        specId: NUMBER_LINE_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, NUMBER_LINE_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, NUMBER_LINE_LESSON_SLUG),
        updatedAt: '2026-12-28',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: FRACTIONS_REVIEW_URL,
        educationalLevel: 'Grades 3 to 5 (UK KS2)',
        teaches: [
          'Counting equal unit intervals instead of interior tick marks',
          'Estimating proper fractions (1/2, 3/4, 2/5) on bare 0 to 1 number lines',
          'Placing fractions greater than 1 (5/4, 3/2) on 0 to 2 number lines',
        ],
        overviewContent: NUMBER_LINE_OVERVIEW_CONTENT,
      },
    ],
  },
  {
    id: 'math-c09-u2',
    unitNumber: 2,
    label: 'Unit 2',
    title: 'Equivalent fractions, comparing, and mixed numbers',
    description:
      'Generate and simplify equivalent fractions using GCF, compare and order fractions using benchmarks like 1/2 and 1, and convert between improper fractions and mixed numbers.',
    status: 'ready',
    lessons: [
      {
        id: 'math-s2-09-u2-same-size-different-cuts',
        progressLessonId: 'math-s2-09-u2-same-size-different-cuts',
        slug: SAME_SIZE_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 2,
        lessonNumber: 1,
        title: 'Same Size, Different Cuts',
        subtitle: '6 untimed puzzles',
        description:
          'Split, simplify, and match equivalent fractions across forbidden-denominator challenges without changing shaded length.',
        status: 'ready',
        engine: 'fractions',
        specId: SAME_SIZE_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, SAME_SIZE_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, SAME_SIZE_LESSON_SLUG),
        updatedAt: '2026-12-28',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: FRACTIONS_REVIEW_URL,
        educationalLevel: 'Grades 3 to 5 (UK KS2)',
        teaches: [
          'Generating equivalent fractions by splitting equal cuts (1/2 = 2/4, 2/3 = 4/6)',
          'Simplifying fractions by merging paired cuts (6/8 = 3/4, 4/6 = 2/3)',
          'Identifying all fractions equivalent to 1/2 by comparing numerator and denominator',
        ],
        overviewContent: SAME_SIZE_OVERVIEW_CONTENT,
      },
      {
        id: 'math-s2-09-u2-benchmark-comparing',
        progressLessonId: 'math-s2-09-u2-benchmark-comparing',
        slug: BENCHMARK_COMPARING_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 2,
        lessonNumber: 2,
        title: 'Smart Comparing and Benchmarks',
        subtitle: '6 untimed puzzles',
        description:
          'Compare unlike fractions using 1/2 landmarks, same-numerator width, and missing-piece gaps before verifying with aligned bars.',
        status: 'ready',
        engine: 'fractions',
        specId: BENCHMARK_COMPARING_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, BENCHMARK_COMPARING_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, BENCHMARK_COMPARING_LESSON_SLUG),
        updatedAt: '2026-12-28',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: FRACTIONS_REVIEW_URL,
        educationalLevel: 'Grades 3 to 5 (UK KS2)',
        teaches: [
          'Comparing unlike fractions using 1/2 as a mental benchmark',
          'Reasoning about same-numerator piece width and residual gaps to 1 whole',
          'Recognizing hidden equivalent ties and ordering unlike fractions against 1/2 and 1',
        ],
        overviewContent: BENCHMARK_COMPARING_OVERVIEW_CONTENT,
      },
    ],
  },
  {
    id: 'math-c09-u3',
    unitNumber: 3,
    label: 'Unit 3',
    title: 'Adding and subtracting fractions and mixed numbers',
    description:
      'Combine fractions with like denominators first, then use visual fraction strips and LCM to build common denominators for unlike fractions and mixed numbers.',
    status: 'upcoming',
    lessons: [],
  },
  {
    id: 'math-c09-u4',
    unitNumber: 4,
    label: 'Unit 4',
    title: 'Multiplying and dividing fractions visually',
    description:
      'Model fraction multiplication through scaling and 2D area rectangles, divide whole numbers and unit fractions, and use grouping bars to explain why dividing by c/d matches multiplying by d/c.',
    status: 'upcoming',
    lessons: [],
  },
  {
    id: 'math-c09-u5',
    unitNumber: 5,
    label: 'Unit 5',
    title: 'Decimal place value and four-operation decimal arithmetic',
    description:
      'Extend place value to tenths, hundredths, and thousandths, track powers-of-10 shifts, compare and round decimals, and perform addition, subtraction, multiplication, and division with estimation checks.',
    status: 'upcoming',
    lessons: [],
  },
  {
    id: 'math-c09-u6',
    unitNumber: 6,
    label: 'Unit 6',
    title: 'Percentages and benchmark conversions',
    description:
      'Interpret percentages as parts per hundred (p% = p/100), move fluently among benchmark fractions, decimals, and percents, and find a percent of a quantity.',
    status: 'upcoming',
    lessons: [],
  },
] as const;

let readyLessonCount = 0;
let totalLessonCount = 0;
for (const unit of FRACTIONS_UNITS) {
  totalLessonCount += unit.lessons.length;
  for (const lesson of unit.lessons) {
    if (lesson.status === 'ready') {
      readyLessonCount += 1;
    }
  }
}

export const FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST: CurriculumCourseManifest = {
  course: fractionsCourse,
  isSynthesized: false,
  hasRichSyllabus: false,
  updatedAt: '2026-12-28',
  ogImageKey: 'general',
  typicalAgeRange: '6-11',
  courseWorkload: 'PT24M',
  seoTitle: 'Fractions, Decimals & Percentages: Free Math Course | StudyTree',
  seoDescription:
    'Build intuition for unit fractions, number lines, equivalence, decimals, and percentages for ages 6 to 11 with free interactive lessons.',
  excerpt:
    'Fractions, decimals, and percentages are three ways to describe the same rational quantities on a number line. This course builds meaning from unit fractions and visual fraction strips through fraction division, all four decimal operations, and everyday percent calculations.',
  educationalLevel: 'Elementary School (Ages 6 to 11)',
  courseHref: getMathCourseHref(COURSE_SLUG),
  featuredLessonSlug: MORE_CUTS_LESSON_SLUG,
  readyLessonCount,
  totalLessonCount,
  units: FRACTIONS_UNITS,
  prerequisiteBridgeNotes: {
    'math-c14-integers-rational-numbers':
      'Extends positive fractions and decimals onto signed rational numbers across the full number line.',
    'math-c15-ratios-rates-proportions':
      'Builds directly on equivalent fractions and percentages to compare ratios and unit rates.',
  },
  milestones: [
    'Places fractions, mixed numbers, and decimals to thousandths accurately on a shared number line.',
    'Adds, subtracts, multiplies, and divides fractions while justifying each method with fraction bars or area models.',
    'Computes all four decimal operations accurately and uses estimation to verify decimal-point placement.',
    'Converts fluently among fractions, decimals, and percentages and finds percentages of everyday quantities.',
  ],
  misconceptions: [
    {
      title: 'Adding numerators and denominators straight across (1/3 + 2/5 = 3/8)',
      explanation:
        'Treating top and bottom numbers as separate whole numbers produces an answer smaller than one of the addends. Lining up fraction strips shows thirds and fifths have different piece sizes and must be cut into common fifteenths first.',
    },
    {
      title: 'Assuming a larger denominator always means a larger fraction',
      explanation:
        'Because 8 is greater than 4, children often claim 1/8 is bigger than 1/4. Sharing one bar equally among 8 people versus 4 people makes it clear that more cuts produce smaller pieces.',
    },
    {
      title: 'Comparing decimals by digit count (claiming 0.45 is greater than 0.7)',
      explanation:
        'Reading 0.45 as "point forty-five" makes it look larger than "point seven." Rewriting 0.7 as 0.70 and shading both on a 100-square grid shows that 70 hundredths exceeds 45 hundredths.',
    },
    {
      title: 'Believing multiplication always makes bigger and division always makes smaller',
      explanation:
        'Whole-number habits break when learners see 6 x 1/2 = 3 or 3 divided by 1/4 = 12. Asking "How many quarter-bars fit inside 3 whole bars?" grounds fraction division in real counting instead of blind rules.',
    },
  ],
  faqs: [
    {
      question: 'Why does dividing by a fraction like 1/4 make the answer larger?',
      answer:
        'Division asks how many groups of a given size fit inside the starting amount. Since four 1/4-sized pieces fit inside every 1 whole, 3 divided by 1/4 counts 12 quarter-sized pieces in total.',
    },
    {
      question: 'How can parents help a child stop adding fraction denominators together?',
      answer:
        'Think of the denominator as a unit label, just like apples or inches. Adding 1 third and 2 thirds gives 3 thirds (the unit name stays the same), while 1 third and 2 fifths need a shared unit name like fifteenths before you can add.',
    },
    {
      question: 'Why do students think 0.45 is bigger than 0.7, and how do you fix it?',
      answer:
        'Students often import whole-number comparison habits and compare 45 against 7. Lining up tenths and hundredths on a 100-grid or writing 0.70 beside 0.45 lets them compare equal-sized hundredths directly.',
    },
    {
      question: 'When should students learn the reciprocal rule for dividing fractions?',
      answer:
        'Introduce multiplying by the reciprocal only after students solve division problems with visual fraction bars and common denominators. Seeing several concrete examples where dividing by 2/3 equals multiplying by 3/2 prevents flipping the wrong fraction.',
    },
  ],
};

export default FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST;
