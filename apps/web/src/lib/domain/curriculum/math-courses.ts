/**
 * Lightweight 77-course Mathematics subject index across Stages 1 to 6.
 * Keeps course discovery, stage navigation, and search decoupled from per-course
 * unit/lesson manifests and interactive exercise specifications.
 */

import {
  createCurriculumDagIndex,
  isValidCurriculumSlug,
  type StageDefinition,
} from '#lib/domain/curriculum/dag.ts';
import { getReadyMathLessonIdsForCourse } from '#lib/domain/curriculum/ready-lessons.ts';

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
  readonly readyLessonIds?: readonly string[];
}

export interface MathCourseSearchMatch {
  readonly course: CurriculumCourseSummary;
  readonly matchedAlias: string | null;
}

export interface MathStageQuickJumpItem {
  readonly stageNumber: MathStageNumber;
  readonly shortTitle: string;
  readonly courseCount: number;
  readonly liveCount: number;
  readonly ageLabel: string | null;
  readonly topicSummary: string;
}

const SUBITIZING_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md';
const FRACTIONS_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-2/09-fractions-decimals-percentages/README.md';
const PRE_ALGEBRA_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-3/16-pre-algebra-expressions/README.md';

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
    readyLessonIds: getReadyMathLessonIdsForCourse('subitizing'),
  },
  {
    id: 'math-c03-counting-cardinality',
    num: '02',
    slug: 'counting-cardinality',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Counting & Cardinality',
    description:
      'Count objects one-to-one, write numerals 0 to 20, compare quantities, and build 5, 10, and teen numbers with number bonds.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c01-subitizing'],
    schoolEquivalents: 'Pre-K to Kindergarten Counting & Number Bonds (UK EYFS / Reception)',
    aliases: [
      'counting',
      'one to one',
      'kindergarten',
      'number bonds',
      'comparing numbers',
      'pre-k',
      'eyfs',
      'reception',
    ],
  },
  {
    id: 'math-c04-pattern-recognition',
    num: '03',
    slug: 'pattern-recognition',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Pattern Recognition',
    description:
      'Spot repeating and early growing rules across colors, shapes, and quantities, and predict what belongs next.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c01-subitizing'],
    schoolEquivalents: 'Pre-K to Kindergarten Early Algebraic Patterns (UK EYFS)',
    aliases: ['patterns', 'sequences', 'pre-k', 'kindergarten', 'repeating patterns', 'eyfs'],
  },
  {
    id: 'math-c02-spatial-sense',
    num: '04',
    slug: 'spatial-sense',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Spatial Sense & Object Relations',
    description:
      'Notice position, direction, orientation, and how objects sit beside, inside, or behind one another.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: [],
    schoolEquivalents: 'Pre-K to Kindergarten Spatial Reasoning & Position (UK EYFS)',
    aliases: ['positions', 'directions', 'pre-k', 'kindergarten', 'spatial reasoning', 'eyfs'],
  },
  {
    id: 'math-c06-shape-identification',
    num: '05',
    slug: 'shape-identification',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Shape Identification & Composition',
    description:
      'Recognize, compose, and split flat and solid shapes by corners, sides, faces, and equal parts.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c02-spatial-sense'],
    schoolEquivalents: 'Pre-K to Kindergarten 2D & 3D Shapes (UK EYFS / KS1)',
    aliases: [
      'shapes',
      '2d shapes',
      '3d shapes',
      'early geometry',
      'kindergarten',
      'pre-k',
      'tangrams',
      'polygons',
      'eyfs',
    ],
  },
  {
    id: 'math-c05-comparative-measurement',
    num: '06',
    slug: 'comparative-measurement',
    stageNumber: 1,
    group: 'Step-by-step path',
    title: 'Comparative Measurement',
    description:
      'Compare length, height, weight, and capacity directly before measuring with standard units.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c03-counting-cardinality', 'math-c02-spatial-sense'],
    schoolEquivalents: 'Pre-K to Kindergarten Measurement & Comparison (UK EYFS)',
    aliases: [
      'longer shorter',
      'heavier lighter',
      'measurement',
      'kindergarten',
      'weight',
      'capacity',
      'length',
      'eyfs',
    ],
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
    schoolEquivalents: 'Grades 1 to 4 Place Value & Base-10 Number Sense (UK KS1 / Lower KS2)',
    aliases: [
      'tens and ones',
      'base 10',
      'place value',
      'rounding',
      'expanded form',
      'elementary',
      '1st grade',
      '2nd grade',
      'ks1',
    ],
  },
  {
    id: 'math-c08-arithmetic',
    num: '08',
    slug: 'arithmetic',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Arithmetic',
    description:
      'Master addition, subtraction, multiplication, division, factors, multiples, primes, GCF, and LCM through visual models.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c07-number-sense-place-value'],
    schoolEquivalents:
      'Grades 1 to 5 Four-Operation Arithmetic, Factors & Multiples (UK KS1 / KS2)',
    aliases: [
      'addition',
      'subtraction',
      'multiplication',
      'division',
      'area model',
      'distributive property',
      'times tables',
      'long division',
      'factors',
      'multiples',
      'prime numbers',
      'gcf',
      'lcm',
      '3rd grade',
      '4th grade',
      'ks2',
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
      'Build intuition for equivalent fractions, fraction multiplication and division, four-operation decimal arithmetic, and percentages.',
    unitCount: 6,
    status: 'ready',
    prerequisiteIds: ['math-c08-arithmetic'],
    schoolEquivalents: 'Grades 3 to 6 Fractions, Decimals & Percentages (UK KS2)',
    reviewStatus: 'in-review',
    reviewUrl: FRACTIONS_REVIEW_URL,
    featuredLessonSlug: 'more-cuts-make-smaller-pieces',
    readyLessonIds: getReadyMathLessonIdsForCourse('fractions-decimals-percentages'),
    aliases: [
      'fractions',
      'decimals',
      'percents',
      'percentages',
      'mixed numbers',
      'equivalent fractions',
      'dividing fractions',
      '3rd grade',
      '4th grade',
      '5th grade',
      'ks2',
    ],
  },
  {
    id: 'math-c13-order-of-operations',
    num: '10',
    slug: 'order-of-operations',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Expressions & Order of Operations',
    description:
      'Evaluate nested parentheses, whole-number exponents, numerical patterns, and precedence rules without mnemonic traps.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c08-arithmetic', 'math-c09-fractions-decimals-percentages'],
    schoolEquivalents:
      'Grades 5 to 6 Numerical Expressions, Exponents & PEMDAS / BODMAS / BIDMAS (UK KS2)',
    aliases: [
      'pemdas',
      'bodmas',
      'bedmas',
      'bidmas',
      'gemdas',
      'parentheses',
      'order of operations',
      'numerical expressions',
      'exponents',
      '5th grade',
      'ks2',
    ],
  },
  {
    id: 'math-c10-elementary-measurement',
    num: '11',
    slug: 'elementary-measurement',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Elementary Measurement & Unit Conversion',
    description:
      'Measure length, mass, liquid capacity, elapsed time, money, and 3D cubic volume with standard units and conversions.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c05-comparative-measurement',
      'math-c08-arithmetic',
      'math-c09-fractions-decimals-percentages',
    ],
    schoolEquivalents: 'Grades 2 to 5 Measurement, Time, Mass, Capacity & Cubic Volume (UK KS2)',
    aliases: [
      'metric',
      'customary',
      'time',
      'elapsed time',
      'clocks',
      'volume',
      '3d volume',
      'mass',
      'capacity',
      'unit conversion',
      '3rd grade',
      '4th grade',
      '5th grade',
      'ks2',
    ],
  },
  {
    id: 'math-c11-elementary-geometry',
    num: '12',
    slug: 'elementary-geometry',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Elementary Euclidean Geometry',
    description:
      'Explore angles, polygons, symmetry, perimeter, area, 3D nets, and the first-quadrant coordinate plane.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c06-shape-identification', 'math-c08-arithmetic'],
    schoolEquivalents:
      'Grades 3 to 5 Elementary Geometry, Area, Perimeter & Coordinate Grid (UK KS2)',
    aliases: [
      'angles',
      'area',
      'perimeter',
      'symmetry',
      'polygons',
      'quadrilaterals',
      'triangles',
      'protractor',
      '3d nets',
      'coordinate grid',
      'ks2',
    ],
  },
  {
    id: 'math-c12-elementary-data-graphing',
    num: '13',
    slug: 'elementary-data-graphing',
    stageNumber: 2,
    group: 'Step-by-step path',
    title: 'Elementary Data Analysis & Graphing',
    description:
      'Read and build bar charts, picture graphs, and line plots to answer real questions with data.',
    unitCount: 4,
    status: 'upcoming',
    prerequisiteIds: ['math-c08-arithmetic', 'math-c09-fractions-decimals-percentages'],
    schoolEquivalents: 'Grades 2 to 5 Data, Graphs, Line Plots & Early Averages (UK KS2)',
    aliases: [
      'bar graphs',
      'line plots',
      'charts',
      'pictographs',
      'dot plots',
      'mean',
      'median',
      'mode',
      'data',
      'ks2',
    ],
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
      'Work with negative numbers, absolute value, signed operations, irrational numbers, and square and cube roots.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c09-fractions-decimals-percentages', 'math-c13-order-of-operations'],
    schoolEquivalents:
      'Grades 6 to 8 Real Number System: Integers, Rationals & Irrationals (UK KS3 / Year 7)',
    aliases: [
      'integers',
      'negative numbers',
      'signed numbers',
      'rational numbers',
      'irrational numbers',
      'square roots',
      'absolute value',
      '6th grade',
      '7th grade',
      'ks3',
      'year 7',
    ],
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
    prerequisiteIds: ['math-c09-fractions-decimals-percentages'],
    schoolEquivalents: 'Grades 6 to 7 Ratios, Proportions & Percent Applications (UK KS3)',
    aliases: [
      'ratios',
      'proportions',
      'rates',
      'unit rate',
      'percentages',
      'percent change',
      'constant of proportionality',
      'scale drawings',
      'middle school',
      '6th grade',
      '7th grade',
      'ks3',
    ],
  },
  {
    id: 'math-c16-pre-algebra-expressions',
    num: '16',
    slug: 'pre-algebra-expressions',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Pre-Algebra: Expressions & Early Equations',
    description:
      'Use variables, integer exponent laws, scientific notation, combining like terms, and balanced one- and two-step equations.',
    unitCount: 6,
    status: 'ready',
    prerequisiteIds: ['math-c13-order-of-operations', 'math-c14-integers-rational-numbers'],
    schoolEquivalents:
      'Pre-Algebra (together with Courses 14 to 17) / Grades 6 to 8 Expressions & Exponents (UK KS3)',
    reviewStatus: 'in-review',
    reviewUrl: PRE_ALGEBRA_REVIEW_URL,
    featuredLessonSlug: 'variables-and-structure',
    readyLessonIds: getReadyMathLessonIdsForCourse('pre-algebra-expressions'),
    aliases: [
      'pre-algebra',
      'prealgebra',
      'variables',
      'algebraic expressions',
      'distributive property',
      'combining like terms',
      'exponents',
      'scientific notation',
      'one-step equations',
      'two-step equations',
      '6th grade',
      '7th grade',
      'ks3',
    ],
  },
  {
    id: 'math-c17-linear-equations-inequalities',
    num: '17',
    slug: 'linear-equations-inequalities',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Linear Equations & Inequalities',
    description:
      'Solve multi-step linear equations and inequalities, interpret informal functions, and explore graphical intersections.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c15-ratios-rates-proportions', 'math-c16-pre-algebra-expressions'],
    schoolEquivalents:
      'Grades 7 to 8 Linear Equations, Inequalities & Intro Functions (UK KS3 / Year 8)',
    aliases: [
      'linear equations',
      'multi-step equations',
      'solving equations',
      'inequalities',
      'functions',
      '7th grade',
      '8th grade math',
      'pre-algebra',
      'ks3',
      'year 8',
    ],
  },
  {
    id: 'math-c18-coordinate-geometry',
    num: '18',
    slug: 'coordinate-geometry',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Middle School & Coordinate Geometry',
    description:
      'Explore angle relationships, circles, 3D volume, slope and lines, coordinate transformations, and the Pythagorean theorem.',
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c11-elementary-geometry', 'math-c17-linear-equations-inequalities'],
    schoolEquivalents:
      'Grades 7 to 8 Middle School Geometry, Transformations & Coordinate Plane (UK KS3)',
    aliases: [
      'slope',
      'y=mx+b',
      'slope-intercept',
      'pythagorean theorem',
      'distance formula',
      'midpoint',
      'transformations',
      'circles',
      'circumference',
      'graphing lines',
      'cartesian plane',
      '8th grade',
      'ks3',
    ],
  },
  {
    id: 'math-c19-basic-probability-statistics',
    num: '19',
    slug: 'basic-probability-statistics',
    stageNumber: 3,
    group: 'Step-by-step path',
    title: 'Basic Probability & Descriptive Statistics',
    description:
      'Measure center and spread, compare samples, interpret scatter plots and two-way tables, and compute compound probabilities.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c12-elementary-data-graphing',
      'math-c15-ratios-rates-proportions',
      'math-c18-coordinate-geometry',
    ],
    schoolEquivalents: 'Grades 6 to 8 Probability, Sampling & Bivariate Data (UK KS3)',
    aliases: [
      'statistics',
      'mean median mode',
      'probability',
      'box plots',
      'histograms',
      'iqr',
      'mad',
      'scatter plots',
      'two-way tables',
      '7th grade',
      '8th grade',
      'ks3',
    ],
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
    unitCount: 5,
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
      'gcse higher',
      'gcse',
      'sat math',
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
      'Reason visually and deductively about transformations, triangles, similarity, circles, 3D solids, and geometric proofs.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c11-elementary-geometry',
      'math-c18-coordinate-geometry',
      'math-c20-algebra-i',
    ],
    schoolEquivalents: 'High School Geometry (Congruence, Similarity & Proofs)',
    aliases: [
      'geometry',
      'high school geometry',
      'proofs',
      'triangles',
      'circles',
      'congruence',
      'gcse',
    ],
  },
  {
    id: 'math-c22-algebra-ii',
    num: '22',
    slug: 'algebra-ii',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Algebra II',
    description:
      'Extend algebra to complex numbers, higher-degree polynomials, rational functions, logarithms, sequences, and series.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c20-algebra-i'],
    schoolEquivalents: 'High School Algebra 2 / Advanced Algebra',
    aliases: [
      'algebra 2',
      'algebra ii',
      'logarithms',
      'complex numbers',
      'polynomials',
      'sequences and series',
      'a-level',
      'ib math aa',
    ],
  },
  {
    id: 'math-c23-trigonometry',
    num: '23',
    slug: 'trigonometry',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Trigonometry',
    description:
      'Connect right triangles to the unit circle, periodic graphs, analytic identities, inverse trig, and trigonometric equations.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c21-euclidean-geometry', 'math-c22-algebra-ii'],
    schoolEquivalents: 'Trigonometry (Unit Circle, Identities & Waves)',
    aliases: [
      'trig',
      'sin cos tan',
      'unit circle',
      'radians',
      'inverse trig',
      'a-level',
      'ib math',
    ],
  },
  {
    id: 'math-c24-precalculus',
    num: '24',
    slug: 'precalculus',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Precalculus',
    description:
      'Unify advanced functions, polar complex numbers, conic sections, parametric curves, vectors, matrices, and informal limits.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c22-algebra-ii', 'math-c23-trigonometry'],
    schoolEquivalents: 'AP Precalculus / Analytic Geometry & Advanced Functions',
    aliases: [
      'precalc',
      'pre-calc',
      'ap precalculus',
      'ap precalc',
      'conic sections',
      'polar',
      'parametric',
      'vectors',
      'matrices',
      'ib math aa',
    ],
  },
  {
    id: 'math-c25-differential-calculus',
    num: '25',
    slug: 'differential-calculus',
    stageNumber: 4,
    group: 'Core courses',
    title: 'Single-Variable Differential Calculus',
    description:
      "Build intuition for limits, continuity, derivatives, kinematics, local linearization, L'Hopital's rule, and optimization.",
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c24-precalculus'],
    schoolEquivalents:
      'Calculus 1 / AP Calculus AB (with Units 1, 2, and 4 of Course 26) / IB Math AA / A-Level 9709',
    aliases: [
      'calc 1',
      'calculus 1',
      'calculus i',
      'ap calc ab',
      'ap calculus ab',
      'derivatives',
      'limits',
      'ib math',
      'ib math aa',
      'a-level',
      'a-level 9709',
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
      'Master definite integrals, separable ODEs, integration techniques, improper integrals, parametric/polar calculus, and Taylor series.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c25-differential-calculus'],
    schoolEquivalents:
      'Calculus 1 (FTC) & Calculus 2 / AP Calculus BC / IB Math AA HL / A-Level Further Math 9231',
    aliases: [
      'calc 1',
      'calculus 1',
      'calc 2',
      'calculus 2',
      'calculus ii',
      'ap calc bc',
      'ap calculus bc',
      'integrals',
      'improper integrals',
      'euler method',
      'taylor series',
      'infinite series',
      'polar calculus',
      'ib math',
      'ib math aa hl',
      'a-level',
      'further mathematics',
      '9709',
      '9231',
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
      'Design experiments, model data and probability distributions, and run simulation and formal statistical inference.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c19-basic-probability-statistics', 'math-c20-algebra-i'],
    schoolEquivalents: 'AP Statistics / College Intro Stats / IB Math AI / A-Level Statistics',
    aliases: [
      'ap stats',
      'ap statistics',
      'statistics',
      'regression',
      'p-value',
      'hypothesis testing',
      'ib math ai',
      'a-level statistics',
    ],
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
    unitCount: 5,
    status: 'upcoming',
    prerequisiteIds: ['math-c15-ratios-rates-proportions', 'math-c20-algebra-i'],
    schoolEquivalents: 'Personal Finance & Quantitative Literacy',
    aliases: [
      'finance',
      'personal finance',
      'compound interest',
      'loans',
      'mortgages',
      'investing',
      'taxes',
    ],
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
      'Understand linear systems, vector spaces, transformations, determinants, eigenvalues, orthogonality, and SVD.',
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
    prerequisiteIds: ['math-c26-integral-calculus'],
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
    schoolEquivalents: 'Introductory PDEs / Boundary Value Problems & Fourier Series (MIT 18.152)',
    aliases: [
      'pde',
      'fourier series',
      'heat equation',
      'wave equation',
      'boundary value problems',
      'sturm liouville',
      'green functions',
      'method of characteristics',
      '18.152',
    ],
  },
  {
    id: 'math-c37-real-analysis',
    num: '37',
    slug: 'real-analysis',
    stageNumber: 5,
    group: 'Analysis & Geometry',
    title: 'Real Analysis',
    description:
      'Rebuild calculus from the ground up with completeness, epsilon-delta proofs, rigorous differentiation, and Riemann-Stieltjes integration.',
    unitCount: 7,
    status: 'upcoming',
    prerequisiteIds: ['math-c26-integral-calculus', 'math-c35-mathematical-logic-set-theory'],
    schoolEquivalents: 'Real Analysis I / Advanced Calculus (MIT 18.100 / Cambridge Part IB)',
    aliases: [
      'real analysis',
      'intro analysis',
      'advanced calculus',
      'epsilon delta',
      'metric spaces',
      'sequences',
      'real analysis i',
      'analysis i',
      '18.100',
      'riemann stieltjes',
      'uniform convergence',
    ],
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
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c30-multivariable-calculus', 'math-c37-real-analysis'],
    schoolEquivalents: 'Complex Variables / Complex Analysis I (MIT 18.112 / Cambridge Part IB)',
    aliases: [
      'holomorphic',
      'cauchy integral',
      'residues',
      'complex numbers',
      'complex variables',
      'functions of a complex variable',
      'contour integration',
      'laurent series',
      'conformal mapping',
      '18.112',
    ],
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
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c35-mathematical-logic-set-theory', 'math-c37-real-analysis'],
    schoolEquivalents: 'Introduction to Topology / Metric & Topological Spaces (MIT 18.901)',
    aliases: [
      'topology',
      'open sets',
      'compactness',
      'connectedness',
      'general topology',
      'point set topology',
      'metric and topological spaces',
      'tychonoff',
      'urysohn',
      '18.901',
    ],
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
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c30-multivariable-calculus',
      'math-c31-linear-algebra',
      'math-c37-real-analysis',
    ],
    schoolEquivalents: 'Classical Differential Geometry / Geometry of Surfaces (Oxford Part B)',
    aliases: [
      'curves',
      'surfaces',
      'curvature',
      'gauss bonnet',
      'curves and surfaces',
      'geometry of surfaces',
      'geodesics',
      'first fundamental form',
      'theorema egregium',
    ],
  },
  {
    id: 'math-c36-abstract-algebra',
    num: '36',
    slug: 'abstract-algebra',
    stageNumber: 5,
    group: 'Algebra & Number Theory',
    title: 'Abstract Algebra',
    description:
      'Explore algebraic symmetry through groups, rings, polynomial extensions, finite fields, and Galois theory.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c31-linear-algebra', 'math-c35-mathematical-logic-set-theory'],
    schoolEquivalents: 'Abstract Algebra I-II / Modern Algebra & Galois Theory (MIT 18.701-18.702)',
    aliases: [
      'groups',
      'rings',
      'fields',
      'galois theory',
      'modern algebra',
      'abstract algebra i',
      'abstract algebra ii',
      'group theory',
      'ring theory',
      'sylow',
      '18.701',
      '18.702',
    ],
  },
  {
    id: 'math-c40-elementary-number-theory',
    num: '40',
    slug: 'elementary-number-theory',
    stageNumber: 5,
    group: 'Algebra & Number Theory',
    title: 'Elementary Number Theory',
    description:
      'Dive into primes, modular arithmetic, RSA cryptography, quadratic reciprocity, and Diophantine equations.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c35-mathematical-logic-set-theory'],
    schoolEquivalents:
      'Undergraduate Number Theory / Theory of Numbers (MIT 18.781 / Oxford Part A)',
    aliases: [
      'number theory',
      'primes',
      'modular arithmetic',
      'quadratic reciprocity',
      'cryptography',
      'rsa',
      'theory of numbers',
      'diophantine equations',
      'chinese remainder theorem',
      'pell equation',
      '18.781',
    ],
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
    prerequisiteIds: ['math-c31-linear-algebra', 'math-c35-mathematical-logic-set-theory'],
    schoolEquivalents: 'Combinatorial Analysis / College Discrete Math & Enumerative Combinatorics',
    aliases: [
      'combinatorics',
      'generating functions',
      'counting',
      'ramsey',
      'cs math',
      'discrete mathematics',
      'enumerative combinatorics',
      'combinatorial analysis',
      'recurrence relations',
      'polya enumeration',
      '18.211',
    ],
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
    schoolEquivalents: 'Numerical Methods / Scientific Computing (MIT 18.330 / Cambridge Part IB)',
    aliases: [
      'numerical methods',
      'scientific computing',
      'runge kutta',
      'numerical linear algebra',
      'floating point',
      'quadrature',
      'interpolation',
      'splines',
      '18.330',
    ],
  },
  {
    id: 'math-c43-graph-theory',
    num: '43',
    slug: 'graph-theory',
    stageNumber: 5,
    group: 'Discrete & Computing',
    title: 'Graph Theory',
    description: 'Analyze networks, matching, connectivity, planarity, and coloring theorems.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c35-mathematical-logic-set-theory'],
    schoolEquivalents:
      'Undergraduate Graph Theory / Combinatorial Graph Theory (Cambridge Part II)',
    aliases: [
      'networks',
      'trees',
      'matching',
      'euler formula',
      'kuratowski',
      'coloring',
      'planar graphs',
      'graph theory',
      'chromatic number',
      'hamiltonian',
      'eulerian',
      'hall marriage theorem',
      'menger theorem',
    ],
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
    prerequisiteIds: ['math-c30-multivariable-calculus', 'math-c31-linear-algebra'],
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
      'Optimize constrained systems with linear programming, duality, integer and dynamic programming, network flows, and KKT conditions.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c30-multivariable-calculus', 'math-c31-linear-algebra'],
    schoolEquivalents: 'Linear Programming & Mathematical Optimization / Operations Research',
    aliases: [
      'linear programming',
      'simplex',
      'convex optimization',
      'gradient descent',
      'ml math',
      'operations research',
      'mathematical programming',
      'integer programming',
      'dynamic programming',
      'network flows',
      'max flow min cut',
      'kkt',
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
    prerequisiteIds: ['math-c41-probability-mathematical-statistics'],
    schoolEquivalents: 'Theory of Interest & Life Contingencies (SOA Exam FM / FAM / ALTAM)',
    aliases: [
      'actuary',
      'risk',
      'life contingencies',
      'annuities',
      'soa fam',
      'exam fm',
      'altam',
      'survival models',
      'mortality',
      'actuarial science',
      'theory of interest',
      'financial mathematics',
      'benefit reserves',
      'cm1',
    ],
  },

  // Stage 6: Graduate & Beyond (31 courses across 5 Areas of study)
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
    aliases: [
      'measure theory',
      'lebesgue',
      'sigma algebra',
      'graduate analysis',
      'radon nikodym',
      'fubini',
      'fatou',
      'dominated convergence',
    ],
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
    schoolEquivalents: 'Graduate Functional Analysis (Banach & Hilbert Spaces)',
    aliases: [
      'banach',
      'hilbert space',
      'spectral theory',
      'hahn banach',
      'operator algebras',
      'c-star algebra',
      'von neumann algebra',
      'lp spaces',
      'weak topology',
      'banach alaoglu',
    ],
  },
  {
    id: 'math-c49-harmonic-analysis',
    num: '49',
    slug: 'harmonic-analysis',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Harmonic Analysis',
    description:
      'Analyze functions in frequency space through Fourier transforms, tempered distributions, singular integrals, Littlewood-Paley theory, and Hardy/BMO spaces.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c47-measure-theory', 'math-c48-functional-analysis'],
    schoolEquivalents: 'Graduate Harmonic Analysis / Fourier Analysis & Singular Integrals',
    aliases: [
      'fourier transform',
      'lp spaces',
      'schwartz space',
      'tempered distributions',
      'calderon zygmund',
      'hilbert transform',
      'littlewood paley',
      'bmo',
      'hardy spaces',
      'singular integrals',
      'fourier analysis',
      'real analysis ii',
      'maximal function',
      'fourier multipliers',
    ],
  },
  {
    id: 'math-c69-geometric-measure-theory',
    num: '69',
    slug: 'geometric-measure-theory',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Geometric Measure Theory',
    description:
      'Analyze irregular surfaces and area-minimizing boundaries using Hausdorff measure, currents, and varifolds.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c47-measure-theory',
      'math-c48-functional-analysis',
      'math-c55-differential-topology',
    ],
    schoolEquivalents: 'Graduate Geometric Measure Theory / Minimal Surfaces & Rectifiable Sets',
    aliases: [
      'hausdorff measure',
      'hausdorff dimension',
      'minimal surfaces',
      'rectifiable sets',
      'coarea formula',
      'rademacher',
      'currents',
      'varifolds',
      'plateau problem',
      'fractals',
      'gmt',
      'geometric analysis',
      'federer fleming',
      'area formula',
    ],
  },
  {
    id: 'math-c70-nonlinear-pdes',
    num: '70',
    slug: 'nonlinear-pdes',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Graduate & Nonlinear Partial Differential Equations',
    description:
      'Establish existence and regularity of weak solutions in Sobolev spaces, elliptic regularity, dispersive PDEs, and conservation laws.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c33-partial-differential-equations',
      'math-c47-measure-theory',
      'math-c48-functional-analysis',
    ],
    schoolEquivalents: 'Graduate PDEs I-II: Sobolev Spaces, Elliptic & Nonlinear PDEs',
    aliases: [
      'sobolev spaces',
      'navier stokes',
      'weak solutions',
      'graduate pde',
      'elliptic pde',
      'lax milgram',
      'regularity',
      'mountain pass',
      'calculus of variations',
      'kdv',
      'nls',
      'conservation laws',
      'evans pde',
    ],
  },
  {
    id: 'math-c75-graduate-complex-analysis',
    num: '75',
    slug: 'graduate-complex-analysis',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Graduate Complex Analysis & Riemann Surfaces',
    description:
      'Explore normal families, Riemann mapping, harmonic functions, elliptic functions, compact Riemann surfaces, and Riemann-Roch.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c38-complex-analysis', 'math-c39-point-set-topology'],
    schoolEquivalents: 'Graduate Complex Analysis / Riemann Surfaces & Analytic Functions',
    aliases: [
      'riemann surfaces',
      'riemann mapping theorem',
      'montel',
      'normal families',
      'runge',
      'weierstrass factorization',
      'elliptic functions',
      'riemann hurwitz',
      'riemann roch',
      'uniformization',
      'harmonic functions',
      'ahlfors',
    ],
  },
  {
    id: 'math-c77-graduate-optimization',
    num: '77',
    slug: 'graduate-optimization',
    stageNumber: 6,
    group: 'Analysis & PDEs',
    title: 'Graduate Convex & Nonconvex Optimization',
    description:
      'Study convex duality, accelerated first-order and proximal splitting methods, conic programming, stochastic methods, and nonconvex saddle geometry.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c37-real-analysis',
      'math-c45-operations-research-optimization',
      'math-c48-functional-analysis',
    ],
    schoolEquivalents: 'Graduate Convex & Nonconvex Optimization / Continuous Optimization',
    aliases: [
      'convex optimization',
      'nonconvex optimization',
      'fenchel duality',
      'subdifferential',
      'nesterov acceleration',
      'proximal gradient',
      'admm',
      'mirror descent',
      'semidefinite programming',
      'sdp',
      'sgd',
      'svrg',
      'strict saddle',
      'boyd vandenberghe',
    ],
  },
  {
    id: 'math-c50-commutative-noncommutative-algebra',
    num: '50',
    slug: 'commutative-noncommutative-algebra',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Graduate Algebra: Modules, Commutative & Semisimple Rings',
    description:
      'Master R-modules, tensor products, localization, Noetherian rings, Krull dimension, and Artin-Wedderburn semisimple structure.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c36-abstract-algebra'],
    schoolEquivalents: 'Graduate Algebra (Modules & Commutative Algebra)',
    aliases: [
      'modules',
      'noetherian',
      'localization',
      'graduate algebra',
      'nullstellensatz',
      'spec',
      'zariski',
      'artin wedderburn',
      'krull dimension',
      'tensor product',
      'commutative algebra',
    ],
  },
  {
    id: 'math-c51-representation-theory',
    num: '51',
    slug: 'representation-theory',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Representation Theory',
    description:
      'Realize abstract groups, Lie groups, and Lie algebras as concrete linear transformations, character tables, and highest-weight modules.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c31-linear-algebra',
      'math-c36-abstract-algebra',
      'math-c52-lie-groups-algebras',
    ],
    schoolEquivalents: 'Graduate Representation Theory / Finite & Lie Group Representations',
    aliases: [
      'characters',
      'character table',
      'group actions',
      'symmetry',
      'schur lemma',
      'maschke',
      'peter weyl',
      'clebsch gordan',
      'highest weight',
      'frobenius reciprocity',
      'group representations',
      'lie algebra representations',
      'weyl character formula',
      'induced representations',
      '18.757',
    ],
  },
  {
    id: 'math-c52-lie-groups-algebras',
    num: '52',
    slug: 'lie-groups-algebras',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Lie Groups & Lie Algebras',
    description:
      'Bridge smooth manifolds and algebraic symmetry through tangent Lie algebras, root systems, and Cartan-Killing classification.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c31-linear-algebra',
      'math-c36-abstract-algebra',
      'math-c55-differential-topology',
    ],
    schoolEquivalents:
      'Graduate Lie Theory (MIT 18.745 / 18.755 / Cambridge Part III Lie Algebras)',
    aliases: [
      'continuous symmetry',
      'root systems',
      'manifolds',
      'dynkin diagrams',
      'weyl group',
      'killing form',
      'exponential map',
      'bch',
      'lie algebra',
      'su2',
      'so3',
      'lie theory',
      'lie groups',
      'semisimple lie algebras',
      'cartan killing',
      '18.745',
      '18.755',
    ],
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
    schoolEquivalents: 'Graduate Homological Algebra & Category Theory',
    aliases: [
      'category theory',
      'homological algebra',
      'functors',
      'adjunctions',
      'exact sequences',
      'yoneda',
      'derived functors',
      'ext',
      'tor',
      'spectral sequences',
      'snake lemma',
      'monads',
    ],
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
    schoolEquivalents: 'Graduate Analytic Number Theory / Zeta Functions & Prime Distribution',
    aliases: [
      'riemann zeta',
      'riemann hypothesis',
      'prime number theorem',
      'dirichlet',
      'l-functions',
      'sieve methods',
      'circle method',
      'mobius inversion',
      'analytic continuation',
      'dirichlet series',
      'zeta function',
      'hardy littlewood',
      '18.786',
    ],
  },
  {
    id: 'math-c59-algebraic-number-theory',
    num: '59',
    slug: 'algebraic-number-theory',
    stageNumber: 6,
    group: 'Algebra, Representation & Number Theory',
    title: 'Algebraic Number Theory',
    description:
      'Generalize prime factorization to number fields, Dedekind domains, class groups, and local fields.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c40-elementary-number-theory',
      'math-c50-commutative-noncommutative-algebra',
    ],
    schoolEquivalents: 'Graduate Algebraic Number Theory (Number Fields & Local Fields)',
    aliases: [
      'number fields',
      'ideals',
      'class groups',
      'dedekind domains',
      'p-adic',
      'local fields',
      'hensel lemma',
      'class field theory',
      'minkowski bound',
      'dirichlet unit theorem',
    ],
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
    schoolEquivalents: 'Graduate Algebraic K-Theory / Higher K-Theory & Motivic Invariants',
    aliases: [
      'k-groups',
      'projective modules',
      'grothendieck group',
      'quillen plus construction',
      'milnor k theory',
      'steinberg group',
      'motivic cohomology',
      'picard group',
      'whitehead lemma',
      'k-theory',
      'k theory',
      'higher k-theory',
      'waldhausen',
      'quillen q construction',
    ],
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
    schoolEquivalents: 'Graduate Algebraic Topology / Homology, Cohomology & Homotopy',
    aliases: [
      'fundamental group',
      'homology',
      'cohomology',
      'homotopy',
      'hatcher',
      'covering spaces',
      'van kampen',
      'mayer vietoris',
      'cw complex',
      'poincare duality',
      'cup product',
    ],
  },
  {
    id: 'math-c55-differential-topology',
    num: '55',
    slug: 'differential-topology',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Smooth Manifolds & Differential Topology',
    description:
      'Study smooth manifolds, vector fields, differential forms, transversality, de Rham cohomology, and Morse theory.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c31-linear-algebra',
      'math-c37-real-analysis',
      'math-c39-point-set-topology',
    ],
    schoolEquivalents: 'Graduate Smooth Manifolds & Differential Topology',
    aliases: [
      'smooth manifolds',
      'transversality',
      'morse theory',
      'de rham cohomology',
      'differential forms',
      'stokes theorem',
      'tangent bundle',
      'sard theorem',
      'whitney embedding',
      'frobenius theorem',
    ],
  },
  {
    id: 'math-c56-algebraic-geometry',
    num: '56',
    slug: 'algebraic-geometry',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Algebraic Geometry',
    description:
      'Explore zero sets of polynomials via varieties, sheaves, schemes, cohomology, and Riemann-Roch for curves.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c39-point-set-topology',
      'math-c50-commutative-noncommutative-algebra',
      'math-c53-category-homological-algebra',
    ],
    schoolEquivalents: 'Graduate Algebraic Geometry (Schemes & Cohomology)',
    aliases: [
      'varieties',
      'schemes',
      'sheaves',
      'hartshorne',
      'vakil',
      'riemann roch',
      'serre duality',
      'cech cohomology',
      'divisors',
      'picard group',
      'zariski topology',
      'spec',
    ],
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
    schoolEquivalents: 'Graduate Arithmetic Geometry / Elliptic Curves & Diophantine Geometry',
    aliases: [
      'elliptic curves',
      'rational points',
      'diophantine',
      'mordell weil',
      'selmer group',
      'tate shafarevich',
      'weil conjectures',
      'bsd',
      'modularity',
      'fermat last theorem',
      'diophantine geometry',
      'galois representations',
      'isogenies',
      '18.783',
    ],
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
    schoolEquivalents: 'Graduate Geometric Group Theory / Infinite Groups & Coarse Geometry',
    aliases: [
      'cayley graphs',
      'hyperbolic groups',
      'quasi-isometry',
      'svarc milnor',
      'cat0',
      'bass serre',
      'word metric',
      'gromov hyperbolic',
      'mapping class group',
      'infinite groups',
      'coarse geometry',
      'group presentations',
      'stallings theorem',
    ],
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
    schoolEquivalents: 'Graduate Geometric Topology / Knot Theory, 3-Manifolds & 4-Manifolds',
    aliases: [
      'knots',
      'jones polynomial',
      '3-manifolds',
      'reidemeister',
      'alexander polynomial',
      'khovanov homology',
      'heegaard splitting',
      'dehn surgery',
      'geometrization',
      'kirby calculus',
      '4-manifolds',
      'knot theory',
      'geometric topology',
      'seifert surface',
      'thurston geometrization',
      'exotic r4',
      '18.937',
    ],
  },
  {
    id: 'math-c62-symplectic-geometry',
    num: '62',
    slug: 'symplectic-geometry',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Symplectic Geometry',
    description:
      'Explore the geometric structure underlying classical mechanics, Hamiltonian flows, and moment maps.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c52-lie-groups-algebras', 'math-c55-differential-topology'],
    schoolEquivalents: 'Graduate Symplectic Geometry & Topology (Cambridge Part III / MIT 18.966)',
    aliases: [
      'hamiltonian',
      'darboux',
      'phase space',
      'lagrangian submanifold',
      'poisson bracket',
      'moment map',
      'symplectic reduction',
      'kahler',
      'gromov non squeezing',
      'floer homology',
      'symplectic topology',
      'symplectic manifolds',
      'moser trick',
      'pseudoholomorphic curves',
      '18.966',
    ],
  },
  {
    id: 'math-c65-riemannian-geometry',
    num: '65',
    slug: 'riemannian-geometry',
    stageNumber: 6,
    group: 'Topology & Geometry',
    title: 'Riemannian Geometry',
    description:
      'Measure distances, geodesics, curvature, constant-curvature model spaces, and global comparison theorems on smooth manifolds.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c55-differential-topology'],
    schoolEquivalents: 'Graduate Riemannian Geometry',
    aliases: [
      'tensors',
      'geodesics',
      'general relativity math',
      'curvature',
      'non-euclidean geometry',
      'hyperbolic geometry',
      'levi civita',
      'christoffel symbols',
      'ricci curvature',
      'hopf rinow',
      'poincare disk',
      'jacobi fields',
    ],
  },
  {
    id: 'math-c63-dynamical-systems-ergodic-theory',
    num: '63',
    slug: 'dynamical-systems-ergodic-theory',
    stageNumber: 6,
    group: 'Dynamics, Probability & Information',
    title: 'Dynamical Systems & Ergodic Theory',
    description:
      'Analyze long-term behavior, hyperbolic chaos, invariant measures, and entropy of evolving systems.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c32-ordinary-differential-equations', 'math-c47-measure-theory'],
    schoolEquivalents: 'Graduate Dynamical Systems & Ergodic Theory (Cambridge Part III)',
    aliases: [
      'chaos',
      'ergodic',
      'ergodic theory',
      'birkhoff',
      'poincare recurrence',
      'smale horseshoe',
      'anosov',
      'kolmogorov sinai',
      'metric entropy',
      'mixing',
      'dynamical systems',
      'topological entropy',
      'symbolic dynamics',
      'geodesic flow',
    ],
  },
  {
    id: 'math-c74-measure-theoretic-probability',
    num: '74',
    slug: 'measure-theoretic-probability',
    stageNumber: 6,
    group: 'Dynamics, Probability & Information',
    title: 'Measure-Theoretic & High-Dimensional Probability',
    description:
      'Formalize probability spaces, conditional expectation, discrete martingales, weak convergence, Markov chains, and concentration inequalities.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c41-probability-mathematical-statistics', 'math-c47-measure-theory'],
    schoolEquivalents:
      'Graduate Probability Theory / Measure-Theoretic & High-Dimensional Probability',
    aliases: [
      'measure theoretic probability',
      'high dimensional probability',
      'martingales',
      'conditional expectation',
      'borel cantelli',
      'concentration inequalities',
      'hoeffding',
      'bernstein',
      'sub gaussian',
      'durrett',
      'vershynin',
      'markov chains',
    ],
  },
  {
    id: 'math-c64-stochastic-calculus',
    num: '64',
    slug: 'stochastic-calculus',
    stageNumber: 6,
    group: 'Dynamics, Probability & Information',
    title: 'Stochastic Calculus & Processes',
    description:
      'Integrate against random paths using continuous-time martingales, Brownian motion, Ito calculus, and Feynman-Kac PDEs.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c33-partial-differential-equations',
      'math-c74-measure-theoretic-probability',
    ],
    schoolEquivalents: 'Graduate Stochastic Calculus & SDEs',
    aliases: [
      'brownian motion',
      'ito lemma',
      'ito calculus',
      'martingales',
      'quant math',
      'sde',
      'stochastic differential equations',
      'girsanov',
      'feynman kac',
      'wiener process',
      'black scholes math',
    ],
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
    schoolEquivalents: 'Graduate Information Theory & Error-Correcting Codes (MIT 6.441 / EECS)',
    aliases: [
      'shannon entropy',
      'error correcting codes',
      'compression',
      'mutual information',
      'kl divergence',
      'channel capacity',
      'huffman',
      'hamming code',
      'reed solomon',
      'ldpc',
      'coding theory',
      'information theory',
      'source coding',
      'rate distortion',
      'bch codes',
      '6.441',
    ],
  },
  {
    id: 'math-c76-probabilistic-extremal-combinatorics',
    num: '76',
    slug: 'probabilistic-extremal-combinatorics',
    stageNumber: 6,
    group: 'Dynamics, Probability & Information',
    title: 'Probabilistic & Extremal Combinatorics',
    description:
      'Apply the probabilistic method, random graphs, Szemeredi regularity, Ramsey theory, polynomial methods, and concentration bounds.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c34-discrete-math-combinatorics',
      'math-c41-probability-mathematical-statistics',
      'math-c43-graph-theory',
    ],
    schoolEquivalents: 'Graduate Probabilistic Method & Extremal Graph Theory',
    aliases: [
      'probabilistic method',
      'extremal combinatorics',
      'lovasz local lemma',
      'random graphs',
      'erdos renyi',
      'szemeredi regularity',
      'turan',
      'ramsey theory',
      'combinatorial nullstellensatz',
      'talagrand',
      'alon spencer',
    ],
  },
  {
    id: 'math-c66-model-proof-theory',
    num: '66',
    slug: 'model-proof-theory',
    stageNumber: 6,
    group: 'Foundations & Mathematical Physics',
    title: 'Graduate Logic: Model Theory & Proof Theory',
    description:
      'Investigate formal theories, quantifier elimination, sequent calculus, cut elimination, and Godel Incompleteness Theorems.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: ['math-c35-mathematical-logic-set-theory', 'math-c36-abstract-algebra'],
    schoolEquivalents: 'Graduate Mathematical Logic (Model Theory & Proof Theory / MIT 18.515)',
    aliases: [
      'model theory',
      'proof theory',
      'godel incompleteness',
      'ordinal analysis',
      'logic',
      'compactness theorem',
      'lowenheim skolem',
      'quantifier elimination',
      'sequent calculus',
      'cut elimination',
      'gentzen',
      'mathematical logic',
      'graduate logic',
      'tarski undefinability',
      'non-standard models',
      '18.515',
    ],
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
    schoolEquivalents: 'Theory of Computation / Recursion & Complexity Theory (MIT 18.404-18.405)',
    aliases: [
      'turing machines',
      'p vs np',
      'theoretical cs',
      'halting problem',
      'undecidability',
      'rice theorem',
      'cook levin',
      'np complete',
      'pspace',
      'polynomial hierarchy',
      'pcp theorem',
      'sipser',
      'theory of computation',
      'recursion theory',
      'complexity theory',
      'computability',
      '18.404',
      '18.405',
    ],
  },
  {
    id: 'math-c71-mathematical-physics',
    num: '71',
    slug: 'mathematical-physics',
    stageNumber: 6,
    group: 'Foundations & Mathematical Physics',
    title: 'Mathematical Physics',
    description:
      'Formulate variational mechanics, spectral quantum theory, Yang-Mills gauge fields, and general relativity with geometric rigor.',
    unitCount: 6,
    status: 'upcoming',
    prerequisiteIds: [
      'math-c48-functional-analysis',
      'math-c52-lie-groups-algebras',
      'math-c62-symplectic-geometry',
      'math-c65-riemannian-geometry',
    ],
    schoolEquivalents:
      'Graduate Mathematical Physics / Gauge Theory, Quantum Mechanics & Relativity',
    aliases: [
      'variational',
      'gauge theory',
      'quantum mechanics math',
      'noether theorem',
      'schrodinger operator',
      'yang mills',
      'general relativity',
      'einstein equations',
      'penrose hawking',
      'kato rellich',
      'principal bundle',
      'mathematical physics',
      'theoretical physics',
      'lorentzian geometry',
      'self adjoint',
      'stone theorem',
    ],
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
    prerequisiteIds: ['math-c31-linear-algebra', 'math-c68-information-coding-theory'],
    schoolEquivalents: 'Graduate Quantum Information Science (MIT 18.435J / Cambridge Part III)',
    aliases: [
      'qubits',
      'entanglement',
      'quantum computing',
      'density matrix',
      'bloch sphere',
      'cptp',
      'kraus',
      'von neumann entropy',
      'quantum error correction',
      'stabilizer codes',
      'toric code',
      'holevo',
      'quantum information',
      'quantum channels',
      'stinespring',
      'surface codes',
      '18.435',
      '8.370',
    ],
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

const MATH_STAGE_PARAM_MAP: ReadonlyMap<string, MathStageNumber> = new Map([
  ['1', 1],
  ['2', 2],
  ['3', 3],
  ['4', 4],
  ['5', 5],
  ['6', 6],
]);

interface MathStageQuickJumpCopy {
  readonly ageLabel: string | null;
  readonly topicSummary: string;
}

const MATH_STAGE_QUICK_JUMP_COPY: Readonly<Record<MathStageNumber, MathStageQuickJumpCopy>> = {
  1: {
    ageLabel: 'Ages 2-6',
    topicSummary: 'Counting, shapes & patterns',
  },
  2: {
    ageLabel: 'Ages 6-11',
    topicSummary: 'Arithmetic, fractions & geometry',
  },
  3: {
    ageLabel: 'Ages 11-14',
    topicSummary: 'Ratios, integers & pre-algebra',
  },
  4: {
    ageLabel: 'Ages 14-18',
    topicSummary: 'Algebra I & II, geometry & calculus',
  },
  5: {
    ageLabel: null,
    topicSummary: 'Linear algebra, proofs & probability',
  },
  6: {
    ageLabel: null,
    topicSummary: 'Topology, measure theory & PDEs',
  },
};

const MATH_COURSE_DAG_INDEX = createCurriculumDagIndex(MATH_COURSES);

/**
 * Parses a URL stage query parameter against the strict allowlist '1' through '6'.
 * Missing, padded, decimal, out-of-range, or unexpected inputs fail closed to 'all'.
 */
export function parseMathStageParam(raw: string | null | undefined): MathStageNumber | 'all' {
  if (typeof raw !== 'string') {
    return 'all';
  }
  return MATH_STAGE_PARAM_MAP.get(raw) ?? 'all';
}

/**
 * Builds the 6-stage Mathematics quick-jump summary items by deriving exact
 * course and live-lesson counts dynamically from the catalog.
 */
export function getMathStageQuickJumpItems(
  courses: readonly CurriculumCourseSummary[] = MATH_COURSES,
): readonly MathStageQuickJumpItem[] {
  return Object.freeze(
    MATH_ALL_STAGE_DEFINITIONS.map((stage) => {
      let courseCount = 0;
      let liveCount = 0;
      for (const course of courses) {
        if (course.stageNumber === stage.stageNumber) {
          courseCount += 1;
          if (course.status === 'ready') {
            liveCount += 1;
          }
        }
      }
      const copy = MATH_STAGE_QUICK_JUMP_COPY[stage.stageNumber];
      return Object.freeze({
        stageNumber: stage.stageNumber,
        shortTitle: stage.shortTitle,
        courseCount,
        liveCount,
        ageLabel: copy.ageLabel,
        topicSummary: copy.topicSummary,
      });
    }),
  );
}

export const MATH_STAGE_QUICK_JUMP_ITEMS: readonly MathStageQuickJumpItem[] =
  getMathStageQuickJumpItems();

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
  return MATH_COURSE_DAG_INDEX.getDirectPrerequisites(courseId);
}

/**
 * Returns direct dependent courses that build on a given course ID in catalog order.
 */
export function getDirectMathCourseDependents(
  courseId: string,
): readonly CurriculumCourseSummary[] {
  return MATH_COURSE_DAG_INDEX.getDirectDependents(courseId);
}

/**
 * Traces all upstream prerequisite courses for a given course ID safely.
 */
export function getUpstreamMathCourseFoundations(
  courseId: string,
): readonly CurriculumCourseSummary[] {
  return MATH_COURSE_DAG_INDEX.getUpstreamFoundations(courseId);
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
      const combinedText = [
        titleLower,
        descLower,
        slugLower,
        equivLower,
        ...course.aliases.map(normalizeSearchText),
      ].join(' ');
      const combinedWords = combinedText.split(/[^a-z0-9]+/).filter((word) => word.length > 0);
      const standaloneTokens = combinedText.split(/[^a-z0-9-]+/).filter((word) => word.length > 0);
      const matchesAllTokens = queryTokens.every((token) =>
        /^\d+$/.test(token)
          ? standaloneTokens.includes(token)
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
