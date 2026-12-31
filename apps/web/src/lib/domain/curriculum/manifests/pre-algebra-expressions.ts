/**
 * Lazy-loaded Course, Unit, and Lesson manifest for Stage 3 Course 16:
 * Pre-Algebra: Expressions & Early Equations.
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

const preAlgebraCourse = getMathCourseBySlug('pre-algebra-expressions');
if (!preAlgebraCourse) {
  throw new Error(
    'Missing canonical Pre-Algebra: Expressions & Early Equations course summary in MATH_COURSES.',
  );
}

const COURSE_SLUG = preAlgebraCourse.slug;
const VARIABLES_AND_STRUCTURE_LESSON_SLUG = 'variables-and-structure';
const LIKE_TERMS_AND_DISTRIBUTING_LESSON_SLUG = 'like-terms-and-distributing';
const EQUATIONS_AS_BALANCED_SCALES_LESSON_SLUG = 'equations-as-balanced-scales';
const TWO_STEP_EQUATIONS_LESSON_SLUG = 'two-step-equations-undoing';
const PRE_ALGEBRA_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-3/16-pre-algebra-expressions/README.md';

export const VARIABLES_AND_STRUCTURE_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'What a Variable Really Means: Pre-Algebra Lesson | StudyTree',
  seoDescription:
    'Read variables as varying numbers, distinguish 3x from place-value digits, and build linear rules across 6 visual puzzles for ages 11 to 14.',
  excerpt:
    'In arithmetic, placing 3 beside 4 forms the two-digit number 34, and every problem collapses to a single number. In algebra, writing $3x$ means three copies of a varying number $x$, so $3x$ equals 12 when $x = 4$ and $3x + 2$ keeps variable bars separate from unit tiles.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Variables, coefficients, and algebraic terms' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Reading 3x as multiplication and testing claims with counterexamples',
      description:
        'Predict the value of $3x$ when $x = 4$ before the Rule Machine shutter opens to show three bars of 4, then test whether $x + 5$ is always bigger than $2x$ across multiple inputs.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Probing hidden rules and building terms with variable bars',
      description:
        'Run inputs through a closed Rule Machine to separate $x + 3$, $2x + 1$, and $3x - 1$, then build $3x + 2$ using separate $x$-bars and unit tiles.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Designing rules for a target and spotting equivalent forms',
      description:
        'Build a rule using $x$ that outputs 14 when $x = 4$ with plain 14 locked out, then pick every expression equal to $3x$ among $x + x + x$, $3 + x$, $x + 2x$, and $30 + x$.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'Beginning algebra students often carry place-value habits straight into symbols, reading $3x$ as 34 when $x = 4$ or expecting $3x + 2$ to collapse into 5 identical pieces. Opening with a brief visual preview and keeping shutters closed until a learner commits makes multiplication and term separation visible without rote drills.',
    'Every puzzle stays untimed with a worked example available anytime. On a first miss, StudyTree offers a conceptual nudge and Try Again without giving away the answer, then reveals the full variable-bar or substitution proof once solved or after a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Opens Stage 3 Pre-Algebra.',
  curriculumFitNoPrereqsBody:
    'Builds on numerical expressions and signed arithmetic to establish variable meaning and algebraic structure before combining like terms, distributing, and solving balanced equations.',
  curriculumFitFooter: 'Part of Stage 3: Middle School in Mathematics',
  faqHeading: 'Common questions about variables and terms',
  faqs: [
    {
      id: 'variables-faq-concat',
      question: 'Why does 3x equal 12 instead of 34 when x equals 4?',
      answer:
        'In base-ten numerals, placing 3 beside 4 means 3 tens and 4 ones. In algebra, writing a numeric coefficient next to a variable means multiplication, so $3x$ stands for 3 times $x$ (or $x + x + x$), giving $3(4) = 12$.',
    },
    {
      id: 'variables-faq-vary',
      question: 'Why can one counterexample disprove a claim about an algebraic expression?',
      answer:
        'A variable like $x$ represents a quantity that can take many different values rather than one fixed number. Testing $x = 2$ makes $x + 5$ larger than $2x$ ($7 > 4$), yet testing $x = 8$ gives $13 < 16$, proving $x + 5$ is not always bigger.',
    },
    {
      id: 'variables-faq-tiles',
      question: 'Why do x-bars and 1-tiles stay in separate lanes when building 3x + 2?',
      answer:
        'An $x$-bar represents a variable length whose value can change, whereas each 1-tile always equals 1. Keeping three $x$-bars apart from two 1-tiles shows why $3x + 2$ cannot merge into 5 copies of the same unit.',
    },
  ],
  ctaTitle: 'Ready to try What a Variable Really Means?',
  ctaSubtitle: '6 untimed visual puzzles, clear proof reveals, jump right in.',
};

export const LIKE_TERMS_AND_DISTRIBUTING_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Combining Like Terms & Distributing: Math Lesson | StudyTree',
  seoDescription:
    'Combine like terms with algebra tiles, cancel zero-pairs, and distribute signed factors across 6 visual puzzles for ages 11 to 14.',
  excerpt:
    'In algebra, $3x + 5$ cannot collapse into $8x$ because variable $x$-bars and plain unit tiles measure different quantities. Using dual-cue algebra tiles, additive zero-pairs ($+x$ and $-x$), and two-region area rectangles makes grouping like terms and distributing signed factors like $-2(x - 5) = -2x + 10$ clear before symbolic shortcuts.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Like terms, zero-pairs, and distribution' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Grouping like terms and refuting 3x + 5 = 8x',
      description:
        'Simplify $2x + 3 + x$ before scattered tiles slide into separate $x$-bar and 1-tile lanes, then test whether $3x + 5$ and $8x$ are equivalent using $x = 2$ as a counterexample.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Distributing positive and negative factors on area rectangles',
      description:
        'Fill both regions of an area rectangle to expand $3(x + 2)$ into $3x + 6$, then track both negative signs on $-2(x - 5)$ to see why $(-2)(-5)$ flips to $+10$.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Cancelling zero-pairs and matching equivalent expressions',
      description:
        'Cancel a $+x$ and $-x$ zero-pair to simplify $4x - x + 2 + 5$ into $3x + 7$, then pick every expression equivalent to $2(x + 3) + x$ among $3x + 6$, $3(x + 2)$, $2x + 3 + x$, and $2x + 6 + x$.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'Middle-schoolers frequently merge constants into variable terms (writing $3x + 5$ as $8x$) or drop the sign flip when multiplying two negatives in $-2(x - 5)$. Separating $x$-bars from 1-tiles, cancelling $+x$ and $-x$ pairs directly on one board, and filling two-region area rectangles ground each algebraic rule visually.',
    'Every puzzle stays untimed with a worked example available anytime. On a first miss, StudyTree offers a conceptual nudge and Try Again without spoiling the answer, then reveals the grouped tiles, unfolded area rows, or $x = 2$ check once solved or after a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Continues Stage 3 Pre-Algebra.',
  curriculumFitNoPrereqsBody:
    'Builds directly on What a Variable Really Means by turning variable-bar structure into like-term simplification, zero-pair cancellation, and signed distribution before solving balanced equations.',
  curriculumFitFooter: 'Part of Stage 3: Middle School in Mathematics',
  faqHeading: 'Common questions about like terms and distributing',
  faqs: [
    {
      id: 'like-terms-faq-zero-pair',
      question:
        'How does cancelling a +x and -x zero-pair simplify an expression like 4x - x + 2 + 5?',
      answer:
        'Adding $+x$ and $-x$ always totals 0 for every value of $x$, so one positive $x$-bar and one negative $-x$-bar cancel out cleanly. Removing that zero-pair leaves three $x$-bars ($3x$) alongside $2 + 5 = 7$ unit tiles, giving $3x + 7$.',
    },
    {
      id: 'like-terms-faq-negative-distribute',
      question: 'Why does expanding -2(x - 5) give -2x + 10 instead of -2x - 10?',
      answer:
        'Rewrite the subtraction inside the parentheses as $x + (-5)$ so each term keeps its sign. Multiplying $-2$ by $x$ produces $-2x$, and multiplying $-2$ by $-5$ reverses the negative sign to $+10$, giving $-2x + 10$.',
    },
    {
      id: 'like-terms-faq-area-model',
      question:
        'How does a two-region area rectangle prevent forgetting the second term when distributing?',
      answer:
        'An area rectangle splits the width into two visible boxes, such as $x$ and $+2$ for $3(x + 2)$. Multiplying the outer height $3$ across both boxes ensures you compute $3x$ and $+6$ instead of leaving $+2$ untouched.',
    },
  ],
  ctaTitle: 'Ready to try Combining Like Terms & Distributing?',
  ctaSubtitle: '6 untimed visual puzzles, clear proof reveals, jump right in.',
};

export const EQUATIONS_AS_BALANCED_SCALES_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Equations as Balanced Scales: Pre-Algebra Lesson | StudyTree',
  seoDescription:
    'Treat the equal sign as a balance statement and isolate x with matching pan moves, equal-group splits, and checks across 6 visual puzzles.',
  excerpt:
    'In arithmetic, learners often read the equal sign as a command to compute an answer right away, turning $7 + 5 = ? + 3$ into 12 instead of 9. Treating an equation like $2x + 3 = x + 8$ as a balanced scale shows why both sides hold the exact same value and why every move must match on both pans.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Relational equality and balanced pan moves' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Reading equality as balance and spotting one-sided moves',
      description:
        'Predict the missing number in $7 + 5 = ? + 3$ before the balance clamp releases to show $7 + 5 = 9 + 3$, then test whether crossing out 3 on only the left pan of $x + 3 = 10$ keeps the scale level.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Isolating x with matching removals and equal-group splits',
      description:
        'Remove matching weights from both pans to solve $x + 4 = 11$ in one or several balanced steps, then split both pans into three equal horizontal groups to solve $3x = 12$.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Solving equations with x on both pans and checking by substitution',
      description:
        'Isolate $x$ in $2x + 3 = x + 8$ by removing $x$ and 3 from both pans in either order, then find the value of $x$ that balances $3x + 2 = x + 10$ and verify both sides total 14.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'Many middle-school learners still treat the equal sign as an action button ("compute the left side and write the total next"), answering $7 + 5 = ? + 3$ with 12 or removing weights from only one side of an equation. Keeping the balance scale clamped before commit and animating paired lift-offs on both pans makes relational equality concrete.',
    'Every puzzle stays untimed with a worked example available anytime. On a first miss, StudyTree offers a conceptual nudge and Try Again without spoiling the answer, then reveals the level or tilted beam, full step sequence, and substitution check once solved or after a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Opens Unit 5 in Stage 3 Pre-Algebra.',
  curriculumFitNoPrereqsBody:
    'Builds directly on variable structure and combining like terms to establish relational equality and symmetric both-sides solving before moving to two-step and signed symbolic equations.',
  curriculumFitFooter: 'Part of Stage 3: Middle School in Mathematics',
  faqHeading: 'Common questions about balanced equations',
  faqs: [
    {
      id: 'balanced-scales-faq-equals',
      question: 'Why does 7 + 5 = [?] + 3 equal 9 instead of 12?',
      answer:
        'The equal sign means both sides hold the exact same value rather than acting as a command to write the sum next. Since the left side totals $7 + 5 = 12$, the right side must also total 12, which requires $9 + 3 = 12$.',
    },
    {
      id: 'balanced-scales-faq-both-pans',
      question: 'Why must every operation be applied to both pans of a balanced equation?',
      answer:
        'An equation stays true only when both sides keep equal value. Taking 3 away from the left side of $x + 3 = 10$ without taking 3 from the right makes the right pan heavier, whereas removing 3 from both pans keeps the beam level and gives $x = 7$.',
    },
    {
      id: 'balanced-scales-faq-both-sides-x',
      question: 'How do you solve an equation with x on both sides like 2x + 3 = x + 8?',
      answer:
        'Remove matching terms from both pans in either order. Taking one $x$-bar from both pans leaves $x + 3 = 8$, and removing 3 unit weights from both pans leaves $x = 5$, which checks cleanly because $2(5) + 3 = 13$ and $5 + 8 = 13$.',
    },
  ],
  ctaTitle: 'Ready to try Equations as Balanced Scales?',
  ctaSubtitle: '6 untimed visual puzzles, clear proof reveals, jump right in.',
};

export const TWO_STEP_EQUATIONS_OVERVIEW_CONTENT: LessonOverviewContent = {
  seoTitle: 'Two-Step Equations & Undoing Order: Math Lesson | StudyTree',
  seoDescription:
    'Solve two-step, parenthesized, signed, and two-sided equations by applying inverse operations to both sides and checking roots across 6 puzzles.',
  excerpt:
    'Once balanced pan moves feel solid on positive equations, two-step solving connects visual balance to formal symbolic steps. Across equations like $2x + 3 = 11$, $3(x + 2) = 15$, $2x - 5 = 9$, and $5x - 7 = 2x + 8$, learners undo operations in order on both sides, switch cleanly to signed zero-pairs when negatives appear, and verify every answer by substitution.',
  facts: [
    { label: 'Length', value: '6 interactive puzzles (~6 min)' },
    { label: 'Focus', value: 'Two-step solving, negatives, and checks' },
    { label: 'Pacing', value: 'Untimed answers' },
  ],
  roundGroupsHeading: 'What happens in the 6 puzzles',
  roundGroups: [
    {
      tag: 'Puzzles 1 to 2',
      title: 'Linking balanced pans to symbolic steps and spotting partial division',
      description:
        'Undo addition and multiplication in order to solve $2x + 3 = 11$ with a linked scale and equation tape, then test whether dividing only $2x$ and $14$ by $2$ in $2x + 6 = 14$ is valid.',
    },
    {
      tag: 'Puzzles 3 to 4',
      title: 'Solving parenthesized equations two ways and using signed zero-pairs',
      description:
        'Solve $3(x + 2) = 15$ by either dividing both sides by $3$ first or distributing first, then transition from weight pans to signed zero-pairs to cancel $-5$ in $2x - 5 = 9$.',
    },
    {
      tag: 'Puzzles 5 to 6',
      title: 'Handling negative coefficients and solving with x on both sides',
      description:
        'Track the negative coefficient in $-3x + 4 = 13$ to reach $x = -3$, then solve $5x - 7 = 2x + 8$ symbolically in either order and verify both sides equal $18$.',
    },
  ],
  parentGuideHeading: 'For parents and instructors',
  parentGuideParagraphs: [
    'Physical balance scales make positive equations concrete, yet weight metaphors break down once subtraction or negative numbers appear. This lesson bridges from linked balance pans on $2x + 3 = 11$ and $3(x + 2) = 15$ into signed zero-pairs on $2x - 5 = 9$ and pure symbolic steps with live substitution checks on $-3x + 4 = 13$ and $5x - 7 = 2x + 8$.',
    'Every puzzle stays untimed with a worked example available anytime. On a first miss, StudyTree offers a conceptual nudge and Try Again without giving away the answer, then reveals the complete step chain and substitution check once solved or after a second try.',
  ],
  curriculumFitHeading: 'Where this fits in Mathematics',
  curriculumFitNoPrereqsLead: 'Completes Unit 5 in Stage 3 Pre-Algebra.',
  curriculumFitNoPrereqsBody:
    'Builds directly on Equations as Balanced Scales by connecting pan moves to multi-step inverse operations, negative coefficients, and substitution checks before Linear Equations & Inequalities.',
  curriculumFitFooter: 'Part of Stage 3: Middle School in Mathematics',
  faqHeading: 'Common questions about two-step equations',
  faqs: [
    {
      id: 'two-step-faq-undoing-order',
      question: 'Why do you usually undo + 3 before dividing by 2 when solving 2x + 3 = 11?',
      answer:
        'Undoing the outer $+3$ first keeps every term a whole number ($2x = 8$, then $x = 4$). Dividing the whole equation by $2$ first is also mathematically valid, yet it creates fractions ($x + \\frac{3}{2} = \\frac{11}{2}$) that add unnecessary arithmetic.',
    },
    {
      id: 'two-step-faq-both-paths',
      question: 'Why do both dividing by 3 first and distributing first work on 3(x + 2) = 15?',
      answer:
        'Because $3$ multiplies the entire quantity $(x + 2)$ and $15$ divides evenly by $3$, dividing both sides by $3$ immediately gives $x + 2 = 5$ and $x = 3$. Distributing first gives $3x + 6 = 15$, then $3x = 9$, and the exact same root $x = 3$.',
    },
    {
      id: 'two-step-faq-signed-tiles',
      question: 'Why do signed tiles replace physical balance pans for equations like 2x - 5 = 9?',
      answer:
        'Physical weights can model positive quantities cleanly, whereas negative values like $-5$ or $-3x$ cannot sit naturally as mass on a scale pan. Switching to additive zero-pairs ($-5$ paired with $+5$ equals $0$) and substitution checks ($2(7) - 5 = 9$) preserves equality for all signed numbers.',
    },
  ],
  ctaTitle: 'Ready to try Two-Step Equations & Undoing Order?',
  ctaSubtitle: '6 untimed visual puzzles, clear proof reveals, jump right in.',
};

const PRE_ALGEBRA_UNITS: readonly CurriculumUnit[] = [
  {
    id: 'math-c16-u1',
    unitNumber: 1,
    label: 'Unit 1',
    title: 'Variables, constants, coefficients, and algebraic terms',
    description:
      'Read algebraic expressions structurally by identifying variables, numeric coefficients, constants, factors, and separate terms.',
    status: 'ready',
    lessons: [
      {
        id: 'math-s3-16-u1-variables-and-structure',
        progressLessonId: 'math-s3-16-u1-variables-and-structure',
        slug: VARIABLES_AND_STRUCTURE_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 1,
        lessonNumber: 1,
        title: 'What a Variable Really Means',
        subtitle: '6 untimed puzzles',
        description:
          'Read variables as varying numbers, distinguish 3x from place-value digits, deduce input-output rules, and build algebraic terms.',
        status: 'ready',
        engine: 'prealgebra',
        specId: VARIABLES_AND_STRUCTURE_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, VARIABLES_AND_STRUCTURE_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, VARIABLES_AND_STRUCTURE_LESSON_SLUG),
        updatedAt: '2026-12-30',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: PRE_ALGEBRA_REVIEW_URL,
        educationalLevel: 'Grades 6 to 8 (UK KS3)',
        teaches: [
          'Interpreting a variable as a varying quantity rather than a fixed digit or label',
          'Distinguishing coefficient multiplication (3x) from place-value concatenation and addition',
          'Deducing linear input-output rules and building structured variable and constant terms',
        ],
        overviewContent: VARIABLES_AND_STRUCTURE_OVERVIEW_CONTENT,
      },
    ],
  },
  {
    id: 'math-c16-u2',
    unitNumber: 2,
    label: 'Unit 2',
    title: 'Integer exponent laws and scientific notation',
    description:
      'Derive and apply product, quotient, power-of-a-power, zero-exponent ($a^0 = 1$), and negative-exponent ($a^{-n} = \\frac{1}{a^n}$) rules, then compare and compute with numbers in scientific notation ($c \\times 10^n$).',
    status: 'upcoming',
    lessons: [],
  },
  {
    id: 'math-c16-u3',
    unitNumber: 3,
    label: 'Unit 3',
    title: 'Evaluating expressions with signed numbers and powers',
    description:
      'Substitute positive and negative rational values into algebraic expressions carefully using parentheses around negative inputs and order-of-operations rules.',
    status: 'upcoming',
    lessons: [],
  },
  {
    id: 'math-c16-u4',
    unitNumber: 4,
    label: 'Unit 4',
    title: 'Distributive property and combining like terms',
    description:
      'Simplify multi-term expressions using algebra tiles and structural rules, including distributing negative coefficients such as $-2(x - 5)$ and merging like variable terms.',
    status: 'ready',
    lessons: [
      {
        id: 'math-s3-16-u4-like-terms-and-distributing',
        progressLessonId: 'math-s3-16-u4-like-terms-and-distributing',
        slug: LIKE_TERMS_AND_DISTRIBUTING_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 4,
        lessonNumber: 1,
        title: 'Combining Like Terms & Distributing',
        subtitle: '6 untimed puzzles',
        description:
          'Combine like terms with algebra tiles, expand parentheses using area models, handle negative signs, and cancel zero-pairs.',
        status: 'ready',
        engine: 'prealgebra',
        specId: LIKE_TERMS_AND_DISTRIBUTING_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, LIKE_TERMS_AND_DISTRIBUTING_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(
          COURSE_SLUG,
          LIKE_TERMS_AND_DISTRIBUTING_LESSON_SLUG,
        ),
        updatedAt: '2026-12-30',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: PRE_ALGEBRA_REVIEW_URL,
        educationalLevel: 'Grades 6 to 8 (UK KS3)',
        teaches: [
          'Grouping like variable terms and plain constants without conjoining unlike terms',
          'Distributing positive and negative factors across parentheses with area rectangles',
          'Cancelling additive zero-pairs and recognizing equivalent algebraic expressions',
        ],
        overviewContent: LIKE_TERMS_AND_DISTRIBUTING_OVERVIEW_CONTENT,
      },
    ],
  },
  {
    id: 'math-c16-u5',
    unitNumber: 5,
    label: 'Unit 5',
    title: 'One-step and two-step equations as balanced systems',
    description:
      'Treat the equal sign as a balance statement and isolate unknowns in one- and two-step linear equations by applying inverse operations equally to both sides.',
    status: 'ready',
    lessons: [
      {
        id: 'math-s3-16-u5-equations-as-balanced-scales',
        progressLessonId: 'math-s3-16-u5-equations-as-balanced-scales',
        slug: EQUATIONS_AS_BALANCED_SCALES_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 5,
        lessonNumber: 1,
        title: 'Equations as Balanced Scales',
        subtitle: '6 untimed puzzles',
        description:
          'Treat the equal sign as a balance statement and isolate x using matching pan moves, equal-group splits, and substitution checks.',
        status: 'ready',
        engine: 'prealgebra',
        specId: EQUATIONS_AS_BALANCED_SCALES_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, EQUATIONS_AS_BALANCED_SCALES_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(
          COURSE_SLUG,
          EQUATIONS_AS_BALANCED_SCALES_LESSON_SLUG,
        ),
        updatedAt: '2026-12-30',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: PRE_ALGEBRA_REVIEW_URL,
        educationalLevel: 'Grades 6 to 8 (UK KS3)',
        teaches: [
          'Reading the equal sign as a relational balance statement rather than a compute-next signal',
          'Isolating unknowns using symmetric removals and equal-group divisions on both pans',
          'Solving equations with unknowns on both sides and verifying roots by substitution',
        ],
        overviewContent: EQUATIONS_AS_BALANCED_SCALES_OVERVIEW_CONTENT,
      },
      {
        id: 'math-s3-16-u5-two-step-equations-undoing',
        progressLessonId: 'math-s3-16-u5-two-step-equations-undoing',
        slug: TWO_STEP_EQUATIONS_LESSON_SLUG,
        courseSlug: COURSE_SLUG,
        unitNumber: 5,
        lessonNumber: 2,
        title: 'Two-Step Equations & Undoing Order',
        subtitle: '6 untimed puzzles',
        description:
          'Bridge balanced scales to symbolic two-step equations, parentheses, signed zero-pairs, negative solutions, and variables on both sides.',
        status: 'ready',
        engine: 'prealgebra',
        specId: TWO_STEP_EQUATIONS_LESSON_SLUG,
        overviewHref: getMathLessonHref(COURSE_SLUG, TWO_STEP_EQUATIONS_LESSON_SLUG),
        practiceHref: getMathLessonPracticeHref(COURSE_SLUG, TWO_STEP_EQUATIONS_LESSON_SLUG),
        updatedAt: '2026-12-30',
        ogImageKey: 'general',
        timeRequired: 'PT6M',
        reviewStatus: 'in-review',
        reviewUrl: PRE_ALGEBRA_REVIEW_URL,
        educationalLevel: 'Grades 6 to 8 (UK KS3)',
        teaches: [
          'Applying inverse operations in order across both sides of two-step and parenthesized equations',
          'Using signed zero-pairs and negative division to solve equations with subtraction and negative roots',
          'Collecting variable terms on one side and verifying solutions by direct substitution',
        ],
        overviewContent: TWO_STEP_EQUATIONS_OVERVIEW_CONTENT,
      },
    ],
  },
  {
    id: 'math-c16-u6',
    unitNumber: 6,
    label: 'Unit 6',
    title: 'Translating word problems into expressions and equations',
    description:
      'Define a clear variable for an unknown quantity and translate real-world relationships into algebraic expressions and solvable equations.',
    status: 'upcoming',
    lessons: [],
  },
] as const;

let readyLessonCount = 0;
let totalLessonCount = 0;
for (const unit of PRE_ALGEBRA_UNITS) {
  totalLessonCount += unit.lessons.length;
  for (const lesson of unit.lessons) {
    if (lesson.status === 'ready') {
      readyLessonCount += 1;
    }
  }
}

export const PRE_ALGEBRA_EXPRESSIONS_MANIFEST: CurriculumCourseManifest = {
  course: preAlgebraCourse,
  isSynthesized: false,
  hasRichSyllabus: false,
  updatedAt: '2026-12-30',
  ogImageKey: 'general',
  typicalAgeRange: '11-14',
  courseWorkload: 'PT24M',
  seoTitle: 'Pre-Algebra Expressions & Equations: Free Course | StudyTree',
  seoDescription:
    'Build intuition for variables, algebraic terms, like terms, and balanced equations for ages 11 to 14 with free interactive lessons.',
  excerpt:
    'Pre-algebra shifts learners from computing single arithmetic answers to working with general symbolic structure. This course introduces variables and terms, integer exponent laws and scientific notation, expression simplification with signed coefficients, and solving one- and two-step equations as balanced systems.',
  educationalLevel: 'Middle School (Ages 11 to 14)',
  courseHref: getMathCourseHref(COURSE_SLUG),
  featuredLessonSlug: VARIABLES_AND_STRUCTURE_LESSON_SLUG,
  readyLessonCount,
  totalLessonCount,
  units: PRE_ALGEBRA_UNITS,
  prerequisiteBridgeNotes: {
    'math-c17-linear-equations-inequalities':
      'Extends balanced one- and two-step solving into multi-step equations, inequalities, and functions.',
    'math-c20-algebra-i':
      'Carries variable structure and equivalence-preserving transformations directly into Algebra I.',
  },
  milestones: [
    'Applies integer exponent laws including zero and negative exponents and computes fluently in scientific notation.',
    'Simplifies linear expressions accurately using the distributive property with negative signs and like-term grouping.',
    'Solves one-step and two-step equations with signed rational numbers while verifying each solution by substitution.',
    'Translates everyday relationships into well-defined variables, algebraic expressions, and equations.',
  ],
  misconceptions: [
    {
      title: 'Reading 3x as concatenated digits (34 when x = 4)',
      explanation:
        'Used to place value where 3 beside 4 means 34, beginners sometimes replace $x$ inside $3x$ without multiplying. Expanding $3x$ into $x + x + x$ makes it clear that $3x$ means 3 times 4, or 12.',
    },
    {
      title: 'Thinking negative exponents create negative numbers (2^-3 = -8)',
      explanation:
        'A minus sign in an exponent looks like a negative sign in front of a number. Stepping down a power ladder ($2^3 = 8$, $2^2 = 4$, $2^1 = 2$, $2^0 = 1$, $2^{-1} = \\frac{1}{2}$, $2^{-2} = \\frac{1}{4}$) shows that each step divides by 2 and stays positive.',
    },
    {
      title: 'Using the equal sign as a "compute next" arrow (8 + 4 = 12 + 5 = 17)',
      explanation:
        'Treating "=" as an action button instead of a balance statement breaks algebraic reasoning because $8 + 4$ does not equal $12 + 5$. Checking that both sides hold the exact same value builds relational equality.',
    },
    {
      title: 'Dropping the negative sign on the second term when distributing',
      explanation:
        'When expanding $-2(x - 5)$, students often write $-2x - 10$ instead of $-2x + 10$. Reading the subtraction inside parentheses as adding $-5$ clarifies that $(-2) \\times (-5)$ equals $+10$.',
    },
  ],
  faqs: [
    {
      question: 'Why does any nonzero number raised to the zero power equal 1 instead of 0?',
      answer:
        'Follow the division pattern for powers: $2^3 = 8$, $2^2 = 4$, $2^1 = 2$. Each time the exponent drops by 1, you divide the value by 2, so $2^0$ must be 2 divided by 2, which is 1.',
    },
    {
      question: 'Why does a negative exponent like 2^-3 equal 1/8 instead of -8?',
      answer:
        'A negative exponent records repeated division by the base rather than a negative sign. Continuing the halving pattern below $2^0 = 1$ gives $2^{-1} = \\frac{1}{2}$, $2^{-2} = \\frac{1}{4}$, and $2^{-3} = \\frac{1}{8}$.',
    },
    {
      question: 'Why can you combine 3x + 5x into 8x, but you cannot combine 3x + 5?',
      answer:
        'In $3x + 5x$, both terms count copies of the same unknown unit $x$, so 3 copies plus 5 copies make 8 copies ($8x$). In $3x + 5$, the 5 is a plain constant without an $x$, so they represent different units unless you know what $x$ equals.',
    },
    {
      question: 'What makes a scientific notation number properly normalized?',
      answer:
        'In standard scientific notation $c \\times 10^n$, the leading factor $c$ must be at least 1 and strictly less than 10, while $n$ is an integer. A number like $42 \\times 10^5$ is rewritten as $4.2 \\times 10^6$ so magnitudes can be compared at a glance.',
    },
  ],
};

export default PRE_ALGEBRA_EXPRESSIONS_MANIFEST;
