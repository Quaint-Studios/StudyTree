/**
 * Lightweight 73-course Mathematics subject index across Stages 1 to 6.
 * Keeps course discovery, stage navigation, and search decoupled from per-course
 * unit/lesson manifests and interactive exercise specifications.
 */

import {
  getDirectDependents,
  getDirectPrerequisites,
  getUpstreamFoundations,
  isValidCurriculumSlug,
  type StageDefinition,
} from '#lib/domain/curriculum/dag.ts';

export type MathStageNumber = 1 | 2 | 3 | 4 | 5 | 6;
export type MathStageLayout = 'step' | 'hybrid' | 'areas';
export type MathCourseStatus = 'ready' | 'upcoming';
export type MathCourseReviewStatus = 'in-review' | 'reviewed';

export type MathCourseGroup =
  | 'Step-by-step path'
  | 'Core courses'
  | 'Electives'
  | 'Analysis & Geometry'
  | 'Algebra & Number Theory'
  | 'Discrete & Computing'
  | 'Probability & Applied Math'
  | 'Analysis & PDEs'
  | 'Algebra, Representation & Number Theory'
  | 'Topology & Geometry'
  | 'Dynamics, Probability & Information'
  | 'Foundations & Mathematical Physics';

export interface MathStageDefinition extends StageDefinition {
  readonly stageNumber: MathStageNumber;
  readonly shortTitle: string;
  readonly layout: MathStageLayout;
  readonly layoutLabel: string;
  readonly groups: readonly MathCourseGroup[];
}

export interface CurriculumCourseSummary {
  readonly id: string;
  readonly num: string;
  readonly slug: string;
  readonly stageNumber: MathStageNumber;
  readonly group: MathCourseGroup;
  readonly title: string;
  readonly description: string;
  readonly unitCount: number;
  readonly status: MathCourseStatus;
  readonly prerequisiteIds: readonly string[];
  readonly aliases: readonly string[];
  readonly schoolEquivalents?: string;
  readonly reviewStatus?: MathCourseReviewStatus;
  readonly reviewUrl?: string;
  readonly featuredLessonSlug?: string;
}

export interface MathCourseSearchMatch {
  readonly course: CurriculumCourseSummary;
  readonly matchedAlias: string | null;
}

const SUBITIZING_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md';

export const MATH_ALL_STAGE_DEFINITIONS: readonly MathStageDefinition[] = [
  {
    stageNumber: 1,
    title: 'Stage 1: Early Childhood',
    shortTitle: 'Early Childhood',
    ageRange: 'Ages 2 to 6',
    layout: 'step',
    layoutLabel: 'Step-by-step path',
    groups: ['Step-by-step path'],
  },
  {
    stageNumber: 2,
    title: 'Stage 2: Elementary School',
    shortTitle: 'Elementary School',
    ageRange: 'Ages 6 to 11',
    layout: 'step',
    layoutLabel: 'Step-by-step path',
    groups: ['Step-by-step path'],
  },
  {
    stageNumber: 3,
    title: 'Stage 3: Middle School',
    shortTitle: 'Middle School',
    ageRange: 'Ages 11 to 14',
    layout: 'step',
    layoutLabel: 'Step-by-step path',
    groups: ['Step-by-step path'],
  },
  {
    stageNumber: 4,
    title: 'Stage 4: High School',
    shortTitle: 'High School',
    ageRange: 'Ages 14 to 18',
    layout: 'hybrid',
    layoutLabel: 'Core courses & electives',
    groups: ['Core courses', 'Electives'],
  },
  {
    stageNumber: 5,
    title: 'Stage 5: Undergraduate',
    shortTitle: 'Undergraduate',
    ageRange: 'College level',
    layout: 'areas',
    layoutLabel: 'Core courses & areas of study',
    groups: [
      'Core courses',
      'Analysis & Geometry',
      'Algebra & Number Theory',
      'Discrete & Computing',
      'Probability & Applied Math',
    ],
  },
  {
    stageNumber: 6,
    title: 'Stage 6: Graduate & Beyond',
    shortTitle: 'Graduate & Beyond',
    ageRange: 'Advanced study',
    layout: 'areas',
    layoutLabel: 'Areas of study',
    groups: [
      'Analysis & PDEs',
      'Algebra, Representation & Number Theory',
      'Topology & Geometry',
      'Dynamics, Probability & Information',
      'Foundations & Mathematical Physics',
    ],
  },
] as const;

export const MATH_COURSES: readonly CurriculumCourseSummary[] = [
  // Stage 1: Early Childhood (6 courses)
  {
    id: 'math-c01-subitizing',
    num: '01',
    slug: 'subitizing',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Subitizing',
    description:
      'Recognize small quantities of 1 to 8 at a glance using quick visual flashes, five-frames, and ten-frames.',
    unitCount: 4,
    status: 'ready',
    prerequisiteIds: [],
    aliases: ['number sense', 'early math', 'pre-k', 'five frame', 'ten frame', 'kindergarten'],
    schoolEquivalents: 'Early childhood number sense (Pre-K to Kindergarten)',
    reviewStatus: 'in-review',
    reviewUrl: SUBITIZING_REVIEW_URL,
    featuredLessonSlug: 'flash-and-five-frames',
  },
  {
    id: 'math-c02-spatial-sense',
    num: '02',
    slug: 'spatial-sense',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Spatial Sense & Object Relations',
    description:
      'Notice position, direction, orientation, and how objects sit beside, inside, or behind one another.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: [],
    aliases: ['positions', 'shapes', 'pre-k', 'spatial reasoning'],
  },
  {
    id: 'math-c03-counting-cardinality',
    num: '03',
    slug: 'counting-cardinality',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Counting & Cardinality',
    description:
      'Pair each object with one spoken number and know that the final number names the whole group.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c01-subitizing'],
    aliases: ['counting', 'one to one', 'kindergarten'],
  },
  {
    id: 'math-c04-pattern-recognition',
    num: '04',
    slug: 'pattern-recognition',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Pattern Recognition',
    description:
      'Spot repeating rules across colors, shapes, and quantities, and predict what belongs next.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c01-subitizing'],
    aliases: ['patterns', 'sequences', 'pre-k'],
  },
  {
    id: 'math-c05-comparative-measurement',
    num: '05',
    slug: 'comparative-measurement',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Comparative Measurement',
    description:
      'Compare length, height, weight, and capacity directly before measuring with standard units.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c02-spatial-sense', 'math-c03-counting-cardinality'],
    aliases: ['longer shorter', 'heavier lighter', 'measurement'],
  },
  {
    id: 'math-c06-shape-identification',
    num: '06',
    slug: 'shape-identification',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Shape Identification',
    description:
      'Recognize flat and solid shapes by their corners, sides, and faces in any orientation.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c02-spatial-sense'],
    aliases: ['2d shapes', '3d shapes', 'early geometry'],
  },

  // Stage 2: Elementary School (7 courses)
  {
    id: 'math-c07-number-sense-place-value',
    num: '07',
    slug: 'number-sense-place-value',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Number Sense & Place Value',
    description:
      'Group tens, hundreds, and thousands so multi-digit numbers feel structured instead of memorized.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c01-subitizing',
      'math-c03-counting-cardinality',
      'math-c04-pattern-recognition',
    ],
    aliases: ['tens and ones', 'base 10', 'elementary', '1st grade', '2nd grade'],
  },
  {
    id: 'math-c08-arithmetic',
    num: '08',
    slug: 'arithmetic',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Arithmetic',
    description:
      'Master addition, subtraction, multiplication, and division through area models, place-value strategies, and core properties.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c07-number-sense-place-value'],
    aliases: [
      'addition',
      'subtraction',
      'multiplication',
      'division',
      'area model',
      'distributive property',
    ],
  },
  {
    id: 'math-c09-fractions-decimals-percentages',
    num: '09',
    slug: 'fractions-decimals-percentages',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Fractions, Decimals & Percentages',
    description:
      'Build intuition for parts of a whole, equivalent fractions, decimal place value, and percentage reasoning.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c08-arithmetic'],
    aliases: ['fractions', 'decimals', 'percents', '4th grade', '5th grade'],
  },
  {
    id: 'math-c10-elementary-measurement',
    num: '10',
    slug: 'elementary-measurement',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Elementary Measurement & Unit Conversion',
    description:
      'Measure length, time, mass, and volume with standard units and convert between scales.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c05-comparative-measurement', 'math-c07-number-sense-place-value'],
    aliases: ['metric', 'customary', 'time', 'volume', 'unit conversion'],
  },
  {
    id: 'math-c11-elementary-geometry',
    num: '11',
    slug: 'elementary-geometry',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Elementary Euclidean Geometry',
    description:
      'Explore angles, symmetry, perimeter, and area by composing and splitting familiar shapes.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c06-shape-identification', 'math-c08-arithmetic'],
    aliases: ['angles', 'area', 'perimeter', 'symmetry'],
  },
  {
    id: 'math-c12-elementary-data-graphing',
    num: '12',
    slug: 'elementary-data-graphing',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Elementary Data Analysis & Graphing',
    description:
      'Read and build bar charts, picture graphs, and line plots to answer real questions with data.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c08-arithmetic', 'math-c09-fractions-decimals-percentages'],
    aliases: ['bar graphs', 'line plots', 'charts'],
  },
  {
    id: 'math-c13-order-of-operations',
    num: '13',
    slug: 'order-of-operations',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Expressions & Order of Operations',
    description:
      'Read nested parentheses and precedence rules cleanly without falling for left-to-right mnemonic traps.',
    unitCount: 3,
    status: 'upcoming',
    prerequisiteIds: ['math-c08-arithmetic', 'math-c09-fractions-decimals-percentages'],
    schoolEquivalents: 'Covers PEMDAS / BODMAS & 5th-grade numerical expressions',
    aliases: ['pemdas', 'bodmas', 'bedmas', 'parentheses', 'order of operations'],
  },

  // Stage 3: Middle School (6 courses)
  {
    id: 'math-c14-integers-rational-numbers',
    num: '14',
    slug: 'integers-rational-numbers',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Integers & Rational Numbers',
    description:
      'Work comfortably with negative numbers, absolute value, signed multiplication, and dense rational decimals.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c09-fractions-decimals-percentages', 'math-c13-order-of-operations'],
    aliases: ['negative numbers', 'signed numbers', 'absolute value', '6th grade', '7th grade'],
  },
  {
    id: 'math-c15-ratios-rates-proportions',
    num: '15',
    slug: 'ratios-rates-proportions',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Ratios, Rates & Proportions',
    description:
      'Connect tape diagrams, unit rates, proportional graphs, and multi-step percentage problems.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c09-fractions-decimals-percentages',
      'math-c14-integers-rational-numbers',
    ],
    aliases: ['unit rate', 'percent change', 'scale drawings', 'middle school'],
  },
  {
    id: 'math-c16-pre-algebra-expressions',
    num: '16',
    slug: 'pre-algebra-expressions',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Pre-Algebra: Expressions & Early Equations',
    description:
      'Use variables, exponents, combining like terms, and balanced one- and two-step equations.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c13-order-of-operations', 'math-c14-integers-rational-numbers'],
    schoolEquivalents: 'Often called Pre-Algebra (together with Courses 14 to 17)',
    aliases: ['pre-algebra', 'prealgebra', 'variables', 'combining like terms', 'exponents'],
  },
  {
    id: 'math-c17-linear-equations-inequalities',
    num: '17',
    slug: 'linear-equations-inequalities',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Linear Equations & Inequalities',
    description:
      'Solve multi-step equations and inequalities with variables on both sides and interpret solution sets.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c15-ratios-rates-proportions', 'math-c16-pre-algebra-expressions'],
    aliases: ['8th grade math', 'solving equations', 'inequalities', 'pre-algebra'],
  },
  {
    id: 'math-c18-coordinate-geometry',
    num: '18',
    slug: 'coordinate-geometry',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Coordinate Geometry',
    description:
      'Connect equations to lines on the coordinate plane, slope as rate of change, distance, and transformations.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c11-elementary-geometry', 'math-c17-linear-equations-inequalities'],
    aliases: ['slope', 'pythagorean theorem', 'graphing lines', 'cartesian plane'],
  },
  {
    id: 'math-c19-basic-probability-statistics',
    num: '19',
    slug: 'basic-probability-statistics',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Basic Probability & Descriptive Statistics',
    description:
      'Measure center and spread, compare distributions, and calculate simple and compound probabilities.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c12-elementary-data-graphing', 'math-c15-ratios-rates-proportions'],
    aliases: ['mean median mode', 'probability', 'box plots'],
  },

  // Stage 4: High School (10 courses: 7 Core + 3 Electives)
  {
    id: 'math-c20-algebra-i',
    num: '20',
    slug: 'algebra-i',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Algebra I',
    description:
      'Master linear systems, functions, polynomials, factoring quadratics, and exponential growth.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c14-integers-rational-numbers',
      'math-c16-pre-algebra-expressions',
      'math-c17-linear-equations-inequalities',
      'math-c18-coordinate-geometry',
    ],
    schoolEquivalents: 'Standard High School Algebra 1 / GCSE Higher Algebra',
    aliases: [
      'algebra 1',
      'algebra i',
      'quadratics',
      'factoring',
      'systems of equations',
      'high school',
    ],
  },
  {
    id: 'math-c21-euclidean-geometry',
    num: '21',
    slug: 'euclidean-geometry',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Euclidean Geometry',
    description:
      'Reason visually and deductively about triangles, similarity, circles, and geometric proofs.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c11-elementary-geometry',
      'math-c18-coordinate-geometry',
      'math-c20-algebra-i',
    ],
    schoolEquivalents: 'High School Geometry (Congruence, Similarity & Proofs)',
    aliases: ['geometry', 'proofs', 'triangles', 'circles', 'congruence'],
  },
  {
    id: 'math-c22-algebra-ii',
    num: '22',
    slug: 'algebra-ii',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Algebra II',
    description:
      'Extend algebra to complex numbers, higher-degree polynomials, rational functions, and logarithms.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c20-algebra-i'],
    schoolEquivalents: 'High School Algebra 2 / Advanced Algebra',
    aliases: ['algebra 2', 'algebra ii', 'logarithms', 'complex numbers', 'polynomials'],
  },
  {
    id: 'math-c23-trigonometry',
    num: '23',
    slug: 'trigonometry',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Trigonometry',
    description:
      'Connect right triangles to the unit circle, periodic graphs, trigonometric identities, and oblique triangles.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c21-euclidean-geometry', 'math-c22-algebra-ii'],
    schoolEquivalents: 'Trigonometry (Unit Circle, Identities & Waves)',
    aliases: ['trig', 'sin cos tan', 'unit circle', 'radians'],
  },
  {
    id: 'math-c24-precalculus',
    num: '24',
    slug: 'precalculus',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Precalculus',
    description:
      'Unify advanced functions, conic sections, polar and parametric curves, 2D/3D vectors, and informal limits.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c22-algebra-ii', 'math-c23-trigonometry'],
    schoolEquivalents: 'AP Precalculus / Analytic Geometry & Advanced Functions',
    aliases: ['precalc', 'pre-calc', 'conic sections', 'polar', 'parametric', 'vectors'],
  },
  {
    id: 'math-c25-differential-calculus',
    num: '25',
    slug: 'differential-calculus',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Single-Variable Differential Calculus',
    description:
      'Build intuition for limits, continuity, derivatives, optimization, and related rates.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c24-precalculus'],
    schoolEquivalents: 'Calculus 1 / AP Calculus AB (with Units 1 to 2 of Course 26) / IB Math AA',
    aliases: [
      'calc 1',
      'calculus 1',
      'calculus i',
      'ap calc ab',
      'ap calculus ab',
      'derivatives',
      'limits',
      'ib math',
      'a-level',
    ],
  },
  {
    id: 'math-c26-integral-calculus',
    num: '26',
    slug: 'integral-calculus',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Single-Variable Integral Calculus & Series',
    description:
      'Master definite integrals, integration techniques, improper integrals, parametric/polar calculus, and infinite Taylor series.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c25-differential-calculus'],
    schoolEquivalents: 'Calculus 1 (FTC) & Calculus 2 / AP Calculus BC / IB Math AA HL',
    aliases: [
      'calc 1',
      'calculus 1',
      'calc 2',
      'calculus 2',
      'calculus ii',
      'ap calc bc',
      'ap calculus bc',
      'integrals',
      'taylor series',
      'infinite series',
      'polar calculus',
      'ib math',
    ],
  },
  {
    id: 'math-c27-introductory-statistics',
    num: '27',
    slug: 'introductory-statistics',
    stageNumber: 4,
    group: 'Electives',
    title: 'Introductory Statistics',
    description:
      'Design sound experiments, model relationships with regression, and draw conclusions from data.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c19-basic-probability-statistics', 'math-c20-algebra-i'],
    schoolEquivalents: 'AP Statistics / College Intro Stats',
    aliases: ['ap stats', 'statistics', 'regression', 'p-value', 'hypothesis testing'],
  },
  {
    id: 'math-c28-discrete-mathematics',
    num: '28',
    slug: 'discrete-mathematics',
    stageNumber: 4,
    group: 'Electives',
    title: 'Discrete Mathematics',
    description:
      'Explore truth tables, sets, counting principles, early graph theory, and mathematical induction.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c20-algebra-i'],
    schoolEquivalents: 'High School Discrete Math / Intro Logic & Combinatorics',
    aliases: ['logic', 'truth tables', 'combinatorics', 'induction', 'graph theory'],
  },
  {
    id: 'math-c29-consumer-financial-math',
    num: '29',
    slug: 'consumer-financial-math',
    stageNumber: 4,
    group: 'Electives',
    title: 'Consumer & Financial Mathematics',
    description:
      'Apply percentages and exponential models to compound interest, loans, mortgages, and real budgets.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c15-ratios-rates-proportions', 'math-c20-algebra-i'],
    schoolEquivalents: 'Personal Finance & Quantitative Literacy',
    aliases: ['finance', 'compound interest', 'loans', 'investing', 'taxes'],
  },

  // Stage 5: Undergraduate (17 courses: 4 Core + 4 Areas of study)
  {
    id: 'math-c30-multivariable-calculus',
    num: '30',
    slug: 'multivariable-calculus',
    stageNumber: 5,
    group: 'Core courses',
    title: 'Multivariable & Vector Calculus',
    description:
      'Extend calculus into 3D space with gradients, multiple integrals, vector fields, and Stokes Theorem.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c26-integral-calculus'],
    schoolEquivalents: 'Calculus 3 / Multivariable Calculus',
    aliases: [
      'calc 3',
      'calculus 3',
      'calculus iii',
      'vector calculus',
      'partial derivatives',
      'stokes theorem',
    ],
  },
  {
    id: 'math-c31-linear-algebra',
    num: '31',
    slug: 'linear-algebra',
    stageNumber: 5,
    group: 'Core courses',
    title: 'Linear Algebra',
    description:
      'Understand linear systems, vector spaces, transformations, eigenvalues, orthogonality, and SVD.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c24-precalculus'],
    schoolEquivalents: 'College Linear Algebra (Computational + Vector Spaces & SVD)',
    aliases: ['matrices', 'eigenvalues', 'vector spaces', 'svd', 'machine learning math'],
  },
  {
    id: 'math-c32-ordinary-differential-equations',
    num: '32',
    slug: 'ordinary-differential-equations',
    stageNumber: 5,
    group: 'Core courses',
    title: 'Ordinary Differential Equations',
    description:
      'Model changing systems with first- and second-order ODEs, Laplace transforms, and phase portraits.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c26-integral-calculus', 'math-c31-linear-algebra'],
    schoolEquivalents: 'Differential Equations (ODEs)',
    aliases: ['ode', 'diff eq', 'laplace transform', 'differential equations'],
  },
  {
    id: 'math-c35-mathematical-logic-set-theory',
    num: '35',
    slug: 'mathematical-logic-set-theory',
    stageNumber: 5,
    group: 'Core courses',
    title: 'Foundations of Proof, Logic & Set Theory',
    description:
      'Transition from calculations to rigorous proof writing, then explore first-order logic, ZFC, and transfinite induction.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c28-discrete-mathematics', 'math-c31-linear-algebra'],
    schoolEquivalents: 'Bridge to Higher Math / Methods of Proof + Formal Logic & ZFC',
    aliases: [
      'proofs',
      'bridge to proof',
      'bridge to higher math',
      'transition to proof',
      'set theory',
      'logic',
      'zfc',
    ],
  },
  {
    id: 'math-c33-partial-differential-equations',
    num: '33',
    slug: 'partial-differential-equations',
    stageNumber: 5,
    group: 'Analysis & Geometry',
    title: 'Partial Differential Equations',
    description:
      'Solve heat, wave, and Laplace equations using separation of variables and Fourier series.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c30-multivariable-calculus',
      'math-c32-ordinary-differential-equations',
    ],
    aliases: ['pde', 'fourier series', 'heat equation', 'wave equation'],
  },
  {
    id: 'math-c37-real-analysis',
    num: '37',
    slug: 'real-analysis',
    stageNumber: 5,
    group: 'Analysis & Geometry',
    title: 'Real Analysis',
    description:
      'Rebuild calculus from the ground up with completeness, epsilon-delta proofs, and uniform convergence.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c26-integral-calculus', 'math-c35-mathematical-logic-set-theory'],
    aliases: ['advanced calculus', 'epsilon delta', 'metric spaces', 'sequences'],
  },
  {
    id: 'math-c38-complex-analysis',
    num: '38',
    slug: 'complex-analysis',
    stageNumber: 5,
    group: 'Analysis & Geometry',
    title: 'Complex Analysis',
    description:
      'Study analytic functions, contour integration, Cauchy theorem, and residue calculus.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c30-multivariable-calculus', 'math-c37-real-analysis'],
    aliases: ['holomorphic', 'cauchy integral', 'residues', 'complex numbers'],
  },
  {
    id: 'math-c39-point-set-topology',
    num: '39',
    slug: 'point-set-topology',
    stageNumber: 5,
    group: 'Analysis & Geometry',
    title: 'General & Point-Set Topology',
    description:
      'Generalize continuity and closeness through topological spaces, compactness, and connectedness.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c35-mathematical-logic-set-theory', 'math-c37-real-analysis'],
    aliases: ['topology', 'open sets', 'compactness', 'connectedness'],
  },
  {
    id: 'math-c44-differential-geometry',
    num: '44',
    slug: 'differential-geometry',
    stageNumber: 5,
    group: 'Analysis & Geometry',
    title: 'Differential Geometry',
    description:
      'Measure curvature, geodesics, and intrinsic geometry of curves and surfaces in space.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c30-multivariable-calculus',
      'math-c31-linear-algebra',
      'math-c37-real-analysis',
    ],
    aliases: ['curves', 'surfaces', 'curvature', 'gauss bonnet'],
  },
  {
    id: 'math-c36-abstract-algebra',
    num: '36',
    slug: 'abstract-algebra',
    stageNumber: 5,
    group: 'Algebra & Number Theory',
    title: 'Abstract Algebra',
    description:
      'Explore algebraic symmetry through groups, rings, fields, homomorphisms, and Galois theory.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c31-linear-algebra', 'math-c35-mathematical-logic-set-theory'],
    aliases: ['groups', 'rings', 'fields', 'galois theory', 'modern algebra'],
  },
  {
    id: 'math-c40-elementary-number-theory',
    num: '40',
    slug: 'elementary-number-theory',
    stageNumber: 5,
    group: 'Algebra & Number Theory',
    title: 'Elementary Number Theory',
    description:
      'Dive into primes, modular arithmetic, quadratic reciprocity, and Diophantine equations.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c28-discrete-mathematics', 'math-c35-mathematical-logic-set-theory'],
    aliases: ['primes', 'modular arithmetic', 'cryptography', 'rsa'],
  },
  {
    id: 'math-c34-discrete-math-combinatorics',
    num: '34',
    slug: 'discrete-math-combinatorics',
    stageNumber: 5,
    group: 'Discrete & Computing',
    title: 'Discrete Math & Combinatorics',
    description:
      'Use generating functions, recurrences, extremal combinatorics, and symmetry counting.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c28-discrete-mathematics',
      'math-c31-linear-algebra',
      'math-c35-mathematical-logic-set-theory',
    ],
    aliases: ['generating functions', 'counting', 'ramsey', 'cs math'],
  },
  {
    id: 'math-c42-numerical-analysis',
    num: '42',
    slug: 'numerical-analysis',
    stageNumber: 5,
    group: 'Discrete & Computing',
    title: 'Numerical Analysis & Scientific Computing',
    description:
      'Approximate roots, integrals, linear systems, and differential equations with controlled error.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c30-multivariable-calculus',
      'math-c31-linear-algebra',
      'math-c32-ordinary-differential-equations',
    ],
    aliases: ['numerical methods', 'scientific computing', 'runge kutta'],
  },
  {
    id: 'math-c43-graph-theory',
    num: '43',
    slug: 'graph-theory',
    stageNumber: 5,
    group: 'Discrete & Computing',
    title: 'Graph Theory',
    description: 'Analyze networks, matching, connectivity, planarity, and coloring theorems.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c28-discrete-mathematics', 'math-c31-linear-algebra'],
    aliases: ['networks', 'trees', 'coloring', 'planar graphs'],
  },
  {
    id: 'math-c41-probability-mathematical-statistics',
    num: '41',
    slug: 'probability-mathematical-statistics',
    stageNumber: 5,
    group: 'Probability & Applied Math',
    title: 'Probability Theory & Mathematical Statistics',
    description:
      'Connect probability spaces, limit theorems, MLE, hypothesis testing, multiple regression, and Bayesian inference.',
    unitCount: 7,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c30-multivariable-calculus',
      'math-c31-linear-algebra',
      'math-c27-introductory-statistics',
    ],
    schoolEquivalents: 'College Probability, Statistical Inference & Linear Models',
    aliases: ['probability', 'bayes', 'mle', 'regression', 'data science math', 'statistics'],
  },
  {
    id: 'math-c45-operations-research-optimization',
    num: '45',
    slug: 'operations-research-optimization',
    stageNumber: 5,
    group: 'Probability & Applied Math',
    title: 'Operations Research & Optimization',
    description:
      'Optimize constrained systems with linear programming, duality, network flows, and KKT conditions.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c30-multivariable-calculus', 'math-c31-linear-algebra'],
    aliases: [
      'linear programming',
      'simplex',
      'convex optimization',
      'gradient descent',
      'ml math',
    ],
  },
  {
    id: 'math-c46-actuarial-mathematics',
    num: '46',
    slug: 'actuarial-mathematics',
    stageNumber: 5,
    group: 'Probability & Applied Math',
    title: 'Actuarial Mathematics',
    description:
      'Price long-term risk using time value of money, survival models, and insurance reserves.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c26-integral-calculus', 'math-c41-probability-mathematical-statistics'],
    aliases: ['actuary', 'risk', 'life contingencies', 'annuities'],
  },

  // Stage 6: Graduate & Beyond (27 courses across 5 Areas of study)
  {
    id: 'math-c47-measure-theory',
    num: '47',
    slug: 'measure-theory',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Measure Theory',
    description:
      'Construct sigma-algebras, Lebesgue measure, convergence theorems, Fubini-Tonelli, and Radon-Nikodym.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c37-real-analysis', 'math-c39-point-set-topology'],
    schoolEquivalents: 'Graduate Real Analysis I (Lebesgue Integration)',
    aliases: ['lebesgue', 'sigma algebra', 'graduate analysis', 'radon nikodym'],
  },
  {
    id: 'math-c48-functional-analysis',
    num: '48',
    slug: 'functional-analysis',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Functional Analysis & Operator Algebras',
    description:
      'Study infinite-dimensional Banach and Hilbert spaces, bounded operators, and spectral decompositions.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c31-linear-algebra', 'math-c47-measure-theory'],
    aliases: ['banach', 'hilbert space', 'spectral theory'],
  },
  {
    id: 'math-c49-harmonic-analysis',
    num: '49',
    slug: 'harmonic-analysis',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Harmonic Analysis',
    description:
      'Decompose functions into frequency components across Fourier transforms, singular integrals, and groups.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c47-measure-theory', 'math-c48-functional-analysis'],
    aliases: ['fourier transform', 'wavelets', 'lp spaces'],
  },
  {
    id: 'math-c69-geometric-measure-theory',
    num: '69',
    slug: 'geometric-measure-theory',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Geometric Measure Theory',
    description:
      'Analyze irregular surfaces and area-minimizing boundaries using Hausdorff measure and currents.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c47-measure-theory', 'math-c44-differential-geometry'],
    aliases: ['hausdorff measure', 'minimal surfaces', 'rectifiable sets'],
  },
  {
    id: 'math-c70-nonlinear-pdes',
    num: '70',
    slug: 'nonlinear-pdes',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Nonlinear Partial Differential Equations',
    description:
      'Establish existence and regularity of weak solutions in Sobolev spaces and nonlinear evolution equations.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c33-partial-differential-equations', 'math-c48-functional-analysis'],
    aliases: ['sobolev spaces', 'navier stokes', 'weak solutions'],
  },
  {
    id: 'math-c50-commutative-noncommutative-algebra',
    num: '50',
    slug: 'commutative-noncommutative-algebra',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Commutative & Noncommutative Algebra',
    description:
      'Work with modules, localization, Noetherian rings, Artin-Wedderburn, and tensor algebras.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c36-abstract-algebra'],
    aliases: ['modules', 'noetherian', 'localization', 'graduate algebra'],
  },
  {
    id: 'math-c51-representation-theory',
    num: '51',
    slug: 'representation-theory',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Representation Theory',
    description:
      'Realize abstract groups and algebras as concrete linear transformations and character tables.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c31-linear-algebra', 'math-c36-abstract-algebra'],
    aliases: ['characters', 'group actions', 'symmetry'],
  },
  {
    id: 'math-c52-lie-groups-algebras',
    num: '52',
    slug: 'lie-groups-algebras',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Lie Groups & Lie Algebras',
    description:
      'Bridge smooth manifolds and algebraic symmetry through tangent Lie algebras and root systems.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c36-abstract-algebra',
      'math-c44-differential-geometry',
      'math-c51-representation-theory',
    ],
    aliases: ['continuous symmetry', 'root systems', 'manifolds'],
  },
  {
    id: 'math-c53-category-homological-algebra',
    num: '53',
    slug: 'category-homological-algebra',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Category Theory & Homological Algebra',
    description:
      'Unify mathematical structure via functors, universal properties, derived functors, and spectral sequences.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c36-abstract-algebra', 'math-c50-commutative-noncommutative-algebra'],
    aliases: ['functors', 'adjunctions', 'exact sequences', 'yoneda'],
  },
  {
    id: 'math-c58-analytic-number-theory',
    num: '58',
    slug: 'analytic-number-theory',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Analytic Number Theory',
    description:
      'Apply complex analysis and Dirichlet series to understand the distribution of prime numbers.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c38-complex-analysis', 'math-c40-elementary-number-theory'],
    aliases: ['riemann zeta', 'prime number theorem', 'dirichlet'],
  },
  {
    id: 'math-c59-algebraic-number-theory',
    num: '59',
    slug: 'algebraic-number-theory',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Algebraic Number Theory',
    description:
      'Generalize prime factorization to number fields, Dedekind domains, and class groups.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c40-elementary-number-theory',
      'math-c50-commutative-noncommutative-algebra',
    ],
    aliases: ['number fields', 'ideals', 'class groups'],
  },
  {
    id: 'math-c73-algebraic-k-theory',
    num: '73',
    slug: 'algebraic-k-theory',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Algebraic K-Theory',
    description:
      'Classify vector bundles and projective modules through Grothendieck and higher K-groups.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c50-commutative-noncommutative-algebra',
      'math-c53-category-homological-algebra',
      'math-c54-algebraic-topology',
    ],
    aliases: ['k-groups', 'projective modules', 'grothendieck group'],
  },
  {
    id: 'math-c54-algebraic-topology',
    num: '54',
    slug: 'algebraic-topology',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Algebraic Topology',
    description:
      'Assign algebraic invariants like fundamental groups and homology to distinguish spaces up to deformation.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c36-abstract-algebra', 'math-c39-point-set-topology'],
    aliases: ['fundamental group', 'homology', 'cohomology', 'homotopy'],
  },
  {
    id: 'math-c55-differential-topology',
    num: '55',
    slug: 'differential-topology',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Differential Topology',
    description: 'Study smooth manifolds, transversality, de Rham cohomology, and Morse theory.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c39-point-set-topology', 'math-c44-differential-geometry'],
    aliases: ['smooth manifolds', 'transversality', 'morse theory'],
  },
  {
    id: 'math-c56-algebraic-geometry',
    num: '56',
    slug: 'algebraic-geometry',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Algebraic Geometry',
    description:
      'Explore zero sets of polynomials via varieties, sheaves, schemes, and cohomology.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c50-commutative-noncommutative-algebra',
      'math-c53-category-homological-algebra',
    ],
    aliases: ['varieties', 'schemes', 'sheaves', 'hartshorne'],
  },
  {
    id: 'math-c57-arithmetic-geometry',
    num: '57',
    slug: 'arithmetic-geometry',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Arithmetic Geometry',
    description:
      'Combine algebraic geometry and number theory to study elliptic curves and rational points.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c56-algebraic-geometry', 'math-c59-algebraic-number-theory'],
    aliases: ['elliptic curves', 'rational points', 'diophantine'],
  },
  {
    id: 'math-c60-geometric-group-theory',
    num: '60',
    slug: 'geometric-group-theory',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Geometric Group Theory',
    description: 'View infinite groups as metric spaces through Cayley graphs and coarse geometry.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c36-abstract-algebra', 'math-c54-algebraic-topology'],
    aliases: ['cayley graphs', 'hyperbolic groups', 'quasi-isometry'],
  },
  {
    id: 'math-c61-low-dimensional-topology',
    num: '61',
    slug: 'low-dimensional-topology',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Low-Dimensional Topology & Knot Theory',
    description:
      'Classify knots, links, surfaces, and 3- and 4-dimensional manifolds using topological invariants.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c54-algebraic-topology', 'math-c55-differential-topology'],
    aliases: ['knots', 'jones polynomial', '3-manifolds'],
  },
  {
    id: 'math-c62-symplectic-geometry',
    num: '62',
    slug: 'symplectic-geometry',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Symplectic Geometry',
    description:
      'Explore the geometric structure underlying classical mechanics and Hamiltonian flows.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c55-differential-topology'],
    aliases: ['hamiltonian', 'darboux', 'phase space'],
  },
  {
    id: 'math-c65-riemannian-geometry',
    num: '65',
    slug: 'riemannian-geometry',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Non-Euclidean & Riemannian Geometry',
    description:
      'Measure distances, angles, and curvature on smooth manifolds using Riemannian metrics.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c44-differential-geometry', 'math-c55-differential-topology'],
    aliases: ['tensors', 'geodesics', 'general relativity math', 'curvature'],
  },
  {
    id: 'math-c63-dynamical-systems-ergodic-theory',
    num: '63',
    slug: 'dynamical-systems-ergodic-theory',
    stageNumber: 6,
    group: 'Dynamics, Probability & Information',
    title: 'Dynamical Systems & Ergodic Theory',
    description:
      'Analyze long-term behavior, stability, chaos, and invariant measures of evolving systems.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c32-ordinary-differential-equations', 'math-c47-measure-theory'],
    aliases: ['chaos', 'bifurcations', 'ergodic'],
  },
  {
    id: 'math-c64-stochastic-calculus',
    num: '64',
    slug: 'stochastic-calculus',
    stageNumber: 6,
    group: 'Dynamics, Probability & Information',
    title: 'Stochastic Calculus & Processes',
    description:
      'Integrate against random paths using martingales, Brownian motion, and Ito Lemma.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c41-probability-mathematical-statistics', 'math-c47-measure-theory'],
    aliases: ['brownian motion', 'ito lemma', 'martingales', 'quant math'],
  },
  {
    id: 'math-c68-information-coding-theory',
    num: '68',
    slug: 'information-coding-theory',
    stageNumber: 6,
    group: 'Dynamics, Probability & Information',
    title: 'Information Theory & Coding Theory',
    description:
      'Quantify information via Shannon entropy, channel capacity, and algebraic error-correcting codes.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c36-abstract-algebra', 'math-c41-probability-mathematical-statistics'],
    aliases: ['shannon entropy', 'error correcting codes', 'compression'],
  },
  {
    id: 'math-c66-model-proof-theory',
    num: '66',
    slug: 'model-proof-theory',
    stageNumber: 6,
    group: 'Foundations & Mathematical Physics',
    title: 'Model Theory & Proof Theory',
    description:
      'Investigate formal theories, quantifier elimination, and Godel Incompleteness Theorems.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c35-mathematical-logic-set-theory'],
    aliases: ['godel incompleteness', 'ordinal analysis', 'logic'],
  },
  {
    id: 'math-c67-computability-complexity',
    num: '67',
    slug: 'computability-complexity',
    stageNumber: 6,
    group: 'Foundations & Mathematical Physics',
    title: 'Computability & Computational Complexity',
    description:
      'Map the limits of algorithms from Turing undecidability to complexity classes like P and NP.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c34-discrete-math-combinatorics',
      'math-c35-mathematical-logic-set-theory',
    ],
    aliases: ['turing machines', 'p vs np', 'theoretical cs'],
  },
  {
    id: 'math-c71-mathematical-physics',
    num: '71',
    slug: 'mathematical-physics',
    stageNumber: 6,
    group: 'Foundations & Mathematical Physics',
    title: 'Mathematical Physics',
    description:
      'Formulate classical, relativistic, and quantum physics with variational and geometric rigor.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c48-functional-analysis',
      'math-c52-lie-groups-algebras',
      'math-c65-riemannian-geometry',
    ],
    aliases: ['variational', 'gauge theory', 'quantum mechanics math'],
  },
  {
    id: 'math-c72-quantum-information-theory',
    num: '72',
    slug: 'quantum-information-theory',
    stageNumber: 6,
    group: 'Foundations & Mathematical Physics',
    title: 'Quantum Information Theory',
    description:
      'Analyze density matrices, quantum channels, entanglement entropy, and quantum error correction.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c31-linear-algebra',
      'math-c48-functional-analysis',
      'math-c68-information-coding-theory',
    ],
    aliases: ['qubits', 'entanglement', 'quantum computing'],
  },
] as const;

export const STAGE_1_MATH_COURSES: readonly CurriculumCourseSummary[] = Object.freeze(
  MATH_COURSES.filter((course) => course.stageNumber === 1),
);

export const STAGE_1_MATH_COURSE_SLUGS: readonly string[] = Object.freeze(
  STAGE_1_MATH_COURSES.map((course) => course.slug),
);

const MATH_COURSE_BY_SLUG: ReadonlyMap<string, CurriculumCourseSummary> = new Map(
  MATH_COURSES.map((course) => [course.slug, course]),
);

const MATH_COURSE_BY_ID: ReadonlyMap<string, CurriculumCourseSummary> = new Map(
  MATH_COURSES.map((course) => [course.id, course]),
);

const MATH_STAGE_BY_NUMBER: ReadonlyMap<MathStageNumber, MathStageDefinition> = new Map(
  MATH_ALL_STAGE_DEFINITIONS.map((stage) => [stage.stageNumber, stage]),
);

/**
 * Returns the canonical Course Hub path for a Mathematics course slug.
 */
export function getMathCourseHref(courseSlug: string): string {
  return `/learn/math/${courseSlug}`;
}

/**
 * Returns the canonical Lesson Overview path for a Mathematics course and lesson slug.
 */
export function getMathLessonHref(courseSlug: string, lessonSlug: string): string {
  return `/learn/math/${courseSlug}/${lessonSlug}`;
}

/**
 * Returns the canonical Practice Workspace path for a Mathematics course and lesson slug.
 */
export function getMathLessonPracticeHref(courseSlug: string, lessonSlug: string): string {
  return `/learn/math/${courseSlug}/${lessonSlug}/practice`;
}

/**
 * Looks up a Mathematics course summary by slug after validating slug safety.
 */
export function getMathCourseBySlug(slug: string): CurriculumCourseSummary | null {
  if (!isValidCurriculumSlug(slug, 'course')) {
    return null;
  }
  return MATH_COURSE_BY_SLUG.get(slug) ?? null;
}

/**
 * Looks up a Mathematics course summary by course ID using a prototype-safe map.
 */
export function getMathCourseById(id: string): CurriculumCourseSummary | null {
  if (typeof id !== 'string' || id.length === 0) {
    return null;
  }
  return MATH_COURSE_BY_ID.get(id) ?? null;
}

/**
 * Returns the stage metadata definition for a given Mathematics stage number (1 to 6).
 */
export function getMathStageDefinition(stageNumber: MathStageNumber): MathStageDefinition {
  const stage = MATH_STAGE_BY_NUMBER.get(stageNumber);
  if (!stage) {
    throw new Error(`Unknown Mathematics stage number: ${String(stageNumber)}.`);
  }
  return stage;
}

/**
 * Returns all Mathematics courses belonging to a single developmental stage.
 */
export function getMathCoursesByStage(
  stageNumber: MathStageNumber,
): readonly CurriculumCourseSummary[] {
  return MATH_COURSES.filter((course) => course.stageNumber === stageNumber);
}

/**
 * Returns direct prerequisite courses for a given course ID in declared order.
 */
export function getDirectMathCoursePrerequisites(
  courseId: string,
): readonly CurriculumCourseSummary[] {
  return getDirectPrerequisites(MATH_COURSES, courseId);
}

/**
 * Returns direct dependent courses that build on a given course ID in catalog order.
 */
export function getDirectMathCourseDependents(
  courseId: string,
): readonly CurriculumCourseSummary[] {
  return getDirectDependents(MATH_COURSES, courseId);
}

/**
 * Traces all upstream prerequisite courses for a given course ID safely.
 */
export function getUpstreamMathCourseFoundations(
  courseId: string,
): readonly CurriculumCourseSummary[] {
  return getUpstreamFoundations(MATH_COURSES, courseId);
}

function normalizeSearchText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function findMatchedAlias(course: CurriculumCourseSummary, normalizedQuery: string): string | null {
  for (const alias of course.aliases) {
    const normalizedAlias = normalizeSearchText(alias);
    if (
      normalizedAlias.includes(normalizedQuery) ||
      (normalizedAlias.length >= 3 && normalizedQuery.includes(normalizedAlias))
    ) {
      return alias;
    }
  }
  return null;
}

/**
 * Filters Mathematics courses by stage and free-text query across titles, descriptions,
 * course numbers, school equivalents, and aliases.
 */
export function filterMathCourses(
  courses: readonly CurriculumCourseSummary[],
  query: string,
  stageFilter: MathStageNumber | 'all' | 0 | null = 'all',
): readonly MathCourseSearchMatch[] {
  const normalizedQuery = typeof query === 'string' ? normalizeSearchText(query) : '';
  const hasStageFilter = typeof stageFilter === 'number' && stageFilter >= 1 && stageFilter <= 6;

  const stageFiltered = hasStageFilter
    ? courses.filter((course) => course.stageNumber === stageFilter)
    : courses;

  if (normalizedQuery.length === 0) {
    return stageFiltered.map((course) => ({ course, matchedAlias: null }));
  }

  const queryTokens = normalizedQuery.split(' ').filter((token) => token.length > 0);
  const results: MathCourseSearchMatch[] = [];

  for (const course of stageFiltered) {
    const titleLower = normalizeSearchText(course.title);
    const descLower = normalizeSearchText(course.description);
    const numLower = normalizeSearchText(course.num);
    const slugLower = normalizeSearchText(course.slug);
    const equivLower = course.schoolEquivalents
      ? normalizeSearchText(course.schoolEquivalents)
      : '';
    const aliasMatch = findMatchedAlias(course, normalizedQuery);

    const directTitleMatch = titleLower.includes(normalizedQuery);
    const directFieldMatch =
      directTitleMatch ||
      descLower.includes(normalizedQuery) ||
      numLower === normalizedQuery ||
      Number(course.num).toString() === normalizedQuery ||
      slugLower.includes(normalizedQuery) ||
      equivLower.includes(normalizedQuery);

    if (directFieldMatch || aliasMatch !== null) {
      results.push({
        course,
        matchedAlias: directTitleMatch ? null : aliasMatch,
      });
      continue;
    }

    if (queryTokens.length > 1) {
      const combinedWords = [
        titleLower,
        descLower,
        slugLower,
        equivLower,
        ...course.aliases.map(normalizeSearchText),
      ]
        .join(' ')
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 0);
      const matchesAllTokens = queryTokens.every((token) =>
        /^\d+$/.test(token)
          ? combinedWords.includes(token)
          : combinedWords.some((word) => word.startsWith(token)),
      );
      if (matchesAllTokens) {
        results.push({
          course,
          matchedAlias: aliasMatch,
        });
      }
    }
  }

  return results;
}
