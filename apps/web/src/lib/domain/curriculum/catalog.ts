import type { LearnLayout } from '#lib/domain/auth/index.ts';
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
  readonly href: '/learn' | null;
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
  readonly reviewStatus?: LessonReviewStatus;
  readonly reviewUrl?: string;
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
    stages: 'Pre-K to Advanced Level (73 planned courses; Stage 1 live)',
    previewCourses: ['Number Sense', 'Algebra I & II', 'Calculus', 'Linear Algebra', 'Topology'],
    href: '/learn',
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
    href: '/learn',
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

export const STAGE_1_MATH_LESSONS: readonly CurriculumLesson[] = [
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
    kicker: SUBITIZING_DEFAULT_SPEC.meta,
    meta: `${MATH_TRACK_TITLE} | ${SUBITIZING_DEFAULT_SPEC.meta}`,
    title: SUBITIZING_DEFAULT_SPEC.title,
    description: 'Recognize small quantities at a glance without counting one by one.',
    status: 'ready',
    statusLabel: 'Ready',
    href: `/learn/math/${SUBITIZING_DEFAULT_SPEC.slug}`,
    reviewStatus: mapSpecReviewStatus(SUBITIZING_DEFAULT_SPEC.reviewStatus),
    reviewUrl: SUBITIZING_DEFAULT_SPEC.reviewUrl,
  },
  {
    id: 'math-s1-02-counting-one-to-one',
    slug: 'counting-one-to-one',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '02',
    stageNumber: 1,
    lessonNumber: 2,
    stageLabel: 'Stage 1',
    lessonLabel: 'Lesson 2',
    kicker: 'Stage 1 | Lesson 2',
    meta: 'Foundations of Mathematics | Stage 1 | Lesson 2',
    title: 'Counting & One-to-One Correspondence',
    description: 'Match each counted number word to one object in sequence.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
  },
  {
    id: 'math-s1-03-comparing-quantities',
    slug: 'comparing-quantities',
    subjectId: 'math',
    trackTitle: MATH_TRACK_TITLE,
    num: '03',
    stageNumber: 1,
    lessonNumber: 3,
    stageLabel: 'Stage 1',
    lessonLabel: 'Lesson 3',
    kicker: 'Stage 1 | Lesson 3',
    meta: 'Foundations of Mathematics | Stage 1 | Lesson 3',
    title: 'Comparing Quantities',
    description: 'Determine which group has more, fewer, or the same amount.',
    status: 'upcoming',
    statusLabel: 'Soon',
    href: null,
  },
] as const;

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
    STAGE_1_MATH_LESSONS.find(
      (lesson) => lesson.subjectId === subjectId && lesson.status === 'ready',
    ) ?? STAGE_1_MATH_LESSONS.find((lesson) => lesson.subjectId === subjectId)
  );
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
