import {
  PRESS_ALT_TEXTS,
  PRESS_BRAND_MARKS,
  PRESS_CHANNEL_BANNERS,
  PRESS_OG_CARDS,
  PRESS_SCREENSHOTS,
  PRESS_VIDEO_LOOPS,
  type PressChannelBannerId,
  type PressOgCardId,
} from '#lib/domain/press/press-kit-data.ts';
import {
  ASSETS_ORIGIN,
  SITE_NAME,
  SITE_ORIGIN,
  resolveOgImageByKey,
  type OgImageKey,
} from '#lib/domain/seo/metadata.ts';
import { normalizeRoutePath } from '#lib/domain/seo/sitemap.ts';

export const STUDY_TREE_ORG_ID = `${SITE_ORIGIN}/#organization`;
export const STUDY_TREE_WEBSITE_ID = `${SITE_ORIGIN}/#website`;
export const ORGANIZATION_EMAIL = 'contact@studytree.org';
export const PRESS_CONTACT_EMAIL = 'press@studytree.org';
export const QUAINT_STUDIOS_URL = 'https://quaintstudios.com';
export const ORGANIZATION_LOGO_URL = `${ASSETS_ORIGIN}/press/brand/studytree-mark-light@2x.png`;
export const ORGANIZATION_SAME_AS: readonly string[] = [
  'https://github.com/Quaint-Studios/StudyTree',
  'https://quaintstudios.com/software/studytree',
];
export const CC_BY_SA_4_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';

export interface IdReference {
  readonly '@id': string;
}

export interface OrganizationCreatorNode {
  readonly '@type': 'Organization';
  readonly name: string;
  readonly url?: string;
}

export interface ImageObjectNode {
  readonly '@type': 'ImageObject';
  readonly '@id'?: string;
  readonly name?: string;
  readonly description?: string;
  readonly caption?: string;
  readonly contentUrl?: string;
  readonly url: string;
  readonly encodingFormat?: string;
  readonly width: number;
  readonly height: number;
  readonly license?: string;
  readonly acquireLicensePage?: string;
  readonly creditText?: string;
  readonly copyrightNotice?: string;
  readonly creator?: OrganizationCreatorNode;
}

export interface VideoObjectNode {
  readonly '@type': 'VideoObject';
  readonly '@id': string;
  readonly name: string;
  readonly description: string;
  readonly thumbnailUrl: readonly string[];
  readonly contentUrl: string;
  readonly encodingFormat: string;
  readonly duration?: string;
  readonly uploadDate: string;
  readonly isAccessibleForFree: boolean;
  readonly publisher: IdReference;
}

export interface ContactPointNode {
  readonly '@type': 'ContactPoint';
  readonly contactType: string;
  readonly email: string;
}

export interface ParentOrganizationNode {
  readonly '@type': 'Organization';
  readonly name: string;
  readonly url: string;
}

export interface OfferNode {
  readonly '@type': 'Offer';
  readonly price: number;
  readonly priceCurrency: 'USD';
  readonly category: 'Free';
}

export interface CourseInstanceNode {
  readonly '@type': 'CourseInstance';
  readonly courseMode: 'online';
  readonly courseWorkload?: string;
}

export interface EducationalAudienceNode {
  readonly '@type': 'EducationalAudience';
  readonly educationalRole: 'student';
}

export interface EducationalOrganizationNode {
  readonly '@type': 'EducationalOrganization';
  readonly '@id': string;
  readonly name: string;
  readonly url: string;
  readonly logo: ImageObjectNode;
  readonly email: string;
  readonly sameAs: readonly string[];
  readonly parentOrganization: ParentOrganizationNode;
  readonly contactPoint?: readonly ContactPointNode[];
}

export interface WebSiteNode {
  readonly '@type': 'WebSite';
  readonly '@id': string;
  readonly name: string;
  readonly url: string;
  readonly publisher: IdReference;
}

export interface BreadcrumbItemInput {
  readonly name: string;
  readonly path: string;
}

export interface BreadcrumbListItemNode {
  readonly '@type': 'ListItem';
  readonly position: number;
  readonly name: string;
  readonly item: string;
}

export interface BreadcrumbListNode {
  readonly '@type': 'BreadcrumbList';
  readonly itemListElement: readonly BreadcrumbListItemNode[];
}

export interface FaqItemInput {
  readonly question: string;
  readonly answer: string;
}

export interface FaqQuestionNode {
  readonly '@type': 'Question';
  readonly name: string;
  readonly acceptedAnswer: {
    readonly '@type': 'Answer';
    readonly text: string;
  };
}

export interface FaqPageNode {
  readonly '@type': 'FAQPage';
  readonly mainEntity: readonly FaqQuestionNode[];
}

export interface SubjectSchemaInput {
  readonly id?: string;
  readonly title: string;
  readonly description: string;
  readonly href?: string | null;
}

export interface LessonSchemaInput {
  readonly id?: string;
  readonly title: string;
  readonly description: string;
  readonly courseHref?: string | null;
  readonly overviewHref?: string | null;
  readonly href?: string | null;
  readonly isIndexable?: boolean;
  readonly status?: 'ready' | 'upcoming';
}

export interface MathCourseLessonPartInput {
  readonly title: string;
  readonly description: string;
  readonly status?: 'ready' | 'upcoming';
  readonly overviewHref?: string | null;
}

export interface MathCourseSchemaInput {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly educationalLevel: string;
  readonly typicalAgeRange?: string;
  readonly courseWorkload?: string;
  readonly ogImageKey?: OgImageKey;
  readonly lessons?: readonly MathCourseLessonPartInput[];
  readonly faqs?: readonly FaqItemInput[];
}

export interface MathSyllabusSchemaInput {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly educationalLevel: string;
  readonly typicalAgeRange: string;
  readonly ogImageKey?: OgImageKey;
  readonly unitTitles: readonly string[];
  readonly prerequisiteTitles?: readonly string[];
  readonly faqs?: readonly FaqItemInput[];
}

export interface MathLessonSchemaInput {
  readonly courseSlug: string;
  readonly courseTitle: string;
  readonly lessonSlug: string;
  readonly title: string;
  readonly description: string;
  readonly educationalLevel: string;
  readonly typicalAgeRange?: string;
  readonly timeRequired?: string;
  readonly ogImageKey?: OgImageKey;
  readonly teaches?: readonly string[];
  readonly prerequisiteTitles?: readonly string[];
  readonly faqs?: readonly FaqItemInput[];
}

export interface SubjectListItemNode {
  readonly '@type': 'ListItem';
  readonly position: number;
  readonly name: string;
  readonly description: string;
  readonly url?: string;
}

export interface ItemListNode {
  readonly '@type': 'ItemList';
  readonly name: string;
  readonly numberOfItems: number;
  readonly itemListElement: readonly SubjectListItemNode[];
}

export interface CollectionPageNode {
  readonly '@type': 'CollectionPage';
  readonly '@id': string;
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly isPartOf: IdReference;
  readonly publisher: IdReference;
  readonly mainEntity: ItemListNode;
}

export interface LearningResourcePartNode {
  readonly '@type': 'LearningResource';
  readonly name: string;
  readonly description: string;
  readonly url?: string;
}

export interface CourseNode {
  readonly '@type': 'Course';
  readonly '@id': string;
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly image: string;
  readonly educationalLevel: string;
  readonly typicalAgeRange?: string;
  readonly educationalAudience: EducationalAudienceNode;
  readonly about: string;
  readonly isAccessibleForFree: boolean;
  readonly license: string;
  readonly inLanguage: string;
  readonly provider: IdReference;
  readonly offers: OfferNode;
  readonly hasCourseInstance: readonly CourseInstanceNode[];
  readonly hasPart?: readonly LearningResourcePartNode[];
}

export interface LearningResourceNode {
  readonly '@type': 'LearningResource';
  readonly '@id': string;
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly image: string;
  readonly isPartOf?: IdReference;
  readonly educationalLevel: string;
  readonly typicalAgeRange?: string;
  readonly timeRequired?: string;
  readonly educationalAudience: EducationalAudienceNode;
  readonly about: string;
  readonly teaches: readonly string[];
  readonly competencyRequired?: readonly string[];
  readonly interactivityType: 'active' | 'expositive' | 'mixed';
  readonly learningResourceType: string;
  readonly isAccessibleForFree: boolean;
  readonly license: string;
  readonly inLanguage: string;
  readonly provider: IdReference;
}

export interface WebPageNode {
  readonly '@type': 'WebPage';
  readonly '@id': string;
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly isPartOf: IdReference;
  readonly publisher: IdReference;
}

export type StructuredDataNode =
  | EducationalOrganizationNode
  | WebSiteNode
  | BreadcrumbListNode
  | FaqPageNode
  | CollectionPageNode
  | CourseNode
  | LearningResourceNode
  | WebPageNode
  | ImageObjectNode
  | VideoObjectNode;

export interface JsonLdGraph<TNode extends StructuredDataNode = StructuredDataNode> {
  readonly '@context': 'https://schema.org';
  readonly '@graph': readonly TNode[];
}

const STUDENT_AUDIENCE: EducationalAudienceNode = {
  '@type': 'EducationalAudience',
  educationalRole: 'student',
};

const FREE_OFFER: OfferNode = {
  '@type': 'Offer',
  price: 0,
  priceCurrency: 'USD',
  category: 'Free',
};

function buildCanonicalUrl(path: string): string {
  const normalized = normalizeRoutePath(path);
  return normalized === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${normalized}`;
}

function isPracticePath(normalizedPath: string): boolean {
  const lower = normalizedPath.toLowerCase();
  return lower.endsWith('/practice') || lower.includes('/practice/');
}

export function buildOrganizationNode(options?: {
  readonly includePressContact?: boolean;
}): EducationalOrganizationNode {
  const base: EducationalOrganizationNode = {
    '@type': 'EducationalOrganization',
    '@id': STUDY_TREE_ORG_ID,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    logo: {
      '@type': 'ImageObject',
      url: ORGANIZATION_LOGO_URL,
      width: 1024,
      height: 1024,
    },
    email: ORGANIZATION_EMAIL,
    sameAs: [...ORGANIZATION_SAME_AS],
    parentOrganization: {
      '@type': 'Organization',
      name: 'Quaint Studios LLC',
      url: QUAINT_STUDIOS_URL,
    },
  };

  if (options?.includePressContact) {
    return {
      ...base,
      contactPoint: [
        {
          '@type': 'ContactPoint',
          contactType: 'press',
          email: PRESS_CONTACT_EMAIL,
        },
      ],
    };
  }

  return base;
}

export function buildWebSiteNode(): WebSiteNode {
  return {
    '@type': 'WebSite',
    '@id': STUDY_TREE_WEBSITE_ID,
    name: SITE_NAME,
    url: `${SITE_ORIGIN}/`,
    publisher: {
      '@id': STUDY_TREE_ORG_ID,
    },
  };
}

export function buildBreadcrumbNode(items: readonly BreadcrumbItemInput[]): BreadcrumbListNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path),
    })),
  };
}

export function buildFaqPageNode(faqs: readonly FaqItemInput[]): FaqPageNode {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildLandingJsonLd(
  faqs: readonly FaqItemInput[],
): JsonLdGraph<EducationalOrganizationNode | WebSiteNode | FaqPageNode> {
  return {
    '@context': 'https://schema.org',
    '@graph': [buildOrganizationNode(), buildWebSiteNode(), buildFaqPageNode(faqs)],
  };
}

export function buildLearnJsonLd(
  subjects: readonly SubjectSchemaInput[],
): JsonLdGraph<EducationalOrganizationNode | CollectionPageNode | BreadcrumbListNode> {
  const learnUrl = buildCanonicalUrl('/learn');
  const itemListElement: SubjectListItemNode[] = subjects.map((subject, index) => {
    const entry: SubjectListItemNode = {
      '@type': 'ListItem',
      position: index + 1,
      name: subject.title,
      description: subject.description,
    };
    if (subject.href) {
      return {
        ...entry,
        url: buildCanonicalUrl(subject.href),
      };
    }
    return entry;
  });

  const collectionPage: CollectionPageNode = {
    '@type': 'CollectionPage',
    '@id': `${learnUrl}#webpage`,
    name: 'Learn - Browse Interactive Courses',
    description:
      'Explore StudyTree interactive learning tracks starting with Foundations of Mathematics, with Science, Reading, and Art in development.',
    url: learnUrl,
    isPartOf: { '@id': STUDY_TREE_WEBSITE_ID },
    publisher: { '@id': STUDY_TREE_ORG_ID },
    mainEntity: {
      '@type': 'ItemList',
      name: 'StudyTree Subjects',
      numberOfItems: itemListElement.length,
      itemListElement,
    },
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(),
      collectionPage,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Learn', path: '/learn' },
      ]),
    ],
  };
}

export function buildMathSubjectJsonLd(
  lessons: readonly LessonSchemaInput[],
): JsonLdGraph<EducationalOrganizationNode | CollectionPageNode | BreadcrumbListNode> {
  const mathUrl = buildCanonicalUrl('/learn/math');
  const itemListElement: SubjectListItemNode[] = lessons.map((lesson, index) => {
    const entry: SubjectListItemNode = {
      '@type': 'ListItem',
      position: index + 1,
      name: lesson.title,
      description: lesson.description,
    };
    const shouldEmitUrl =
      lesson.isIndexable === true ||
      (lesson.isIndexable === undefined && lesson.status === 'ready');
    const canonicalLessonPath =
      lesson.courseHref !== undefined
        ? lesson.courseHref
        : lesson.overviewHref !== undefined
          ? lesson.overviewHref
          : (lesson.href ?? null);

    if (shouldEmitUrl && typeof canonicalLessonPath === 'string' && canonicalLessonPath.trim()) {
      const normalized = normalizeRoutePath(canonicalLessonPath);
      if (!isPracticePath(normalized)) {
        return {
          ...entry,
          url: buildCanonicalUrl(normalized),
        };
      }
    }
    return entry;
  });

  const collectionPage: CollectionPageNode = {
    '@type': 'CollectionPage',
    '@id': `${mathUrl}#webpage`,
    name: 'Mathematics - Foundations of Mathematics',
    description:
      'Build number sense, spatial thinking, and problem solving stage by stage across structured Mathematics units.',
    url: mathUrl,
    isPartOf: { '@id': STUDY_TREE_WEBSITE_ID },
    publisher: { '@id': STUDY_TREE_ORG_ID },
    mainEntity: {
      '@type': 'ItemList',
      name: 'Mathematics Curriculum Units',
      numberOfItems: itemListElement.length,
      itemListElement,
    },
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(),
      collectionPage,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Learn', path: '/learn' },
        { name: 'Mathematics', path: '/learn/math' },
      ]),
    ],
  };
}

/**
 * Builds Schema.org Course JSON-LD for live Mathematics courses with interactive lessons.
 */
export function buildMathCourseJsonLd(
  input: MathCourseSchemaInput,
): JsonLdGraph<EducationalOrganizationNode | CourseNode | BreadcrumbListNode | FaqPageNode> {
  const coursePath = `/learn/math/${input.slug}`;
  const courseUrl = buildCanonicalUrl(coursePath);

  const hasPart: LearningResourcePartNode[] = [];
  for (const lesson of input.lessons ?? []) {
    const partBase: LearningResourcePartNode = {
      '@type': 'LearningResource',
      name: lesson.title,
      description: lesson.description,
    };
    const isReadyLesson = lesson.status === undefined || lesson.status === 'ready';
    const normalizedOverview =
      typeof lesson.overviewHref === 'string' && lesson.overviewHref.trim().length > 0
        ? normalizeRoutePath(lesson.overviewHref)
        : null;
    if (isReadyLesson && normalizedOverview && !isPracticePath(normalizedOverview)) {
      hasPart.push({
        ...partBase,
        url: buildCanonicalUrl(normalizedOverview),
      });
    } else {
      hasPart.push(partBase);
    }
  }

  const courseInstance: CourseInstanceNode = {
    '@type': 'CourseInstance',
    courseMode: 'online',
    ...(input.courseWorkload ? { courseWorkload: input.courseWorkload } : {}),
  };

  const courseNode: CourseNode = {
    '@type': 'Course',
    '@id': `${courseUrl}#course`,
    name: input.title,
    description: input.description,
    url: courseUrl,
    image: resolveOgImageByKey(input.ogImageKey).url,
    educationalLevel: input.educationalLevel,
    ...(input.typicalAgeRange ? { typicalAgeRange: input.typicalAgeRange } : {}),
    educationalAudience: STUDENT_AUDIENCE,
    about: 'Mathematics',
    isAccessibleForFree: true,
    license: CC_BY_SA_4_URL,
    inLanguage: 'en',
    provider: { '@id': STUDY_TREE_ORG_ID },
    offers: FREE_OFFER,
    hasCourseInstance: [courseInstance],
    ...(hasPart.length > 0 ? { hasPart } : {}),
  };

  const graph: Array<EducationalOrganizationNode | CourseNode | BreadcrumbListNode | FaqPageNode> =
    [
      buildOrganizationNode(),
      courseNode,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Learn', path: '/learn' },
        { name: 'Mathematics', path: '/learn/math' },
        { name: input.title, path: coursePath },
      ]),
    ];

  if (input.faqs && input.faqs.length > 0) {
    graph.push(buildFaqPageNode(input.faqs));
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

/**
 * Builds truthful Schema.org LearningResource JSON-LD for authored Open Syllabus pages
 * that have no live interactive lessons yet. Never emits Course or CourseInstance.
 */
export function buildMathSyllabusJsonLd(
  input: MathSyllabusSchemaInput,
): JsonLdGraph<
  EducationalOrganizationNode | LearningResourceNode | BreadcrumbListNode | FaqPageNode
> {
  const coursePath = `/learn/math/${input.slug}`;
  const courseUrl = buildCanonicalUrl(coursePath);

  const syllabusNode: LearningResourceNode = {
    '@type': 'LearningResource',
    '@id': `${courseUrl}#syllabus`,
    name: input.title,
    description: input.description,
    url: courseUrl,
    image: resolveOgImageByKey(input.ogImageKey).url,
    learningResourceType: 'syllabus',
    interactivityType: 'expositive',
    educationalLevel: input.educationalLevel,
    typicalAgeRange: input.typicalAgeRange,
    educationalAudience: STUDENT_AUDIENCE,
    about: 'Mathematics',
    teaches: input.unitTitles.length > 0 ? [...input.unitTitles] : [input.title],
    ...(input.prerequisiteTitles && input.prerequisiteTitles.length > 0
      ? { competencyRequired: [...input.prerequisiteTitles] }
      : {}),
    isAccessibleForFree: true,
    license: CC_BY_SA_4_URL,
    inLanguage: 'en',
    provider: { '@id': STUDY_TREE_ORG_ID },
  };

  const graph: Array<
    EducationalOrganizationNode | LearningResourceNode | BreadcrumbListNode | FaqPageNode
  > = [
    buildOrganizationNode(),
    syllabusNode,
    buildBreadcrumbNode([
      { name: 'Home', path: '/' },
      { name: 'Learn', path: '/learn' },
      { name: 'Mathematics', path: '/learn/math' },
      { name: input.title, path: coursePath },
    ]),
  ];

  if (input.faqs && input.faqs.length > 0) {
    graph.push(buildFaqPageNode(input.faqs));
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildMathLessonJsonLd(
  input: MathLessonSchemaInput,
): JsonLdGraph<
  EducationalOrganizationNode | LearningResourceNode | BreadcrumbListNode | FaqPageNode
> {
  const coursePath = `/learn/math/${input.courseSlug}`;
  const courseUrl = buildCanonicalUrl(coursePath);
  const lessonPath = `${coursePath}/${input.lessonSlug}`;
  const lessonUrl = buildCanonicalUrl(lessonPath);

  const learningResource: LearningResourceNode = {
    '@type': 'LearningResource',
    '@id': `${lessonUrl}#learning-resource`,
    name: input.title,
    description: input.description,
    url: lessonUrl,
    image: resolveOgImageByKey(input.ogImageKey).url,
    isPartOf: { '@id': `${courseUrl}#course` },
    educationalLevel: input.educationalLevel,
    ...(input.typicalAgeRange ? { typicalAgeRange: input.typicalAgeRange } : {}),
    ...(input.timeRequired ? { timeRequired: input.timeRequired } : {}),
    educationalAudience: STUDENT_AUDIENCE,
    about: 'Mathematics',
    teaches: input.teaches && input.teaches.length > 0 ? [...input.teaches] : [input.title],
    ...(input.prerequisiteTitles && input.prerequisiteTitles.length > 0
      ? { competencyRequired: [...input.prerequisiteTitles] }
      : {}),
    interactivityType: 'active',
    learningResourceType: 'interactive exercise',
    isAccessibleForFree: true,
    license: CC_BY_SA_4_URL,
    inLanguage: 'en',
    provider: { '@id': STUDY_TREE_ORG_ID },
  };

  const graph: Array<
    EducationalOrganizationNode | LearningResourceNode | BreadcrumbListNode | FaqPageNode
  > = [
    buildOrganizationNode(),
    learningResource,
    buildBreadcrumbNode([
      { name: 'Home', path: '/' },
      { name: 'Learn', path: '/learn' },
      { name: 'Mathematics', path: '/learn/math' },
      { name: input.courseTitle, path: coursePath },
      { name: input.title, path: lessonPath },
    ]),
  ];

  if (input.faqs && input.faqs.length > 0) {
    graph.push(buildFaqPageNode(input.faqs));
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export interface LegalPageSchemaInput {
  readonly path: string;
  readonly name: string;
  readonly description: string;
}

export function buildLegalPageJsonLd(
  input: LegalPageSchemaInput,
): JsonLdGraph<EducationalOrganizationNode | WebPageNode | BreadcrumbListNode> {
  const cleanPath = normalizeRoutePath(input.path);
  const pageUrl = buildCanonicalUrl(cleanPath);
  const webPage: WebPageNode = {
    '@type': 'WebPage',
    '@id': `${pageUrl}#webpage`,
    name: input.name,
    description: input.description,
    url: pageUrl,
    isPartOf: { '@id': STUDY_TREE_WEBSITE_ID },
    publisher: { '@id': STUDY_TREE_ORG_ID },
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(),
      webPage,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: input.name, path: cleanPath },
      ]),
    ],
  };
}

const PRESS_SCREENSHOT_WIDTH = 2880;
const PRESS_SCREENSHOT_HEIGHT = 1800;
const PRESS_TREE_MARK_WIDTH = 1024;
const PRESS_TREE_MARK_HEIGHT = 1024;
const PRESS_WORDMARK_WIDTH = 2400;
const PRESS_WORDMARK_HEIGHT = 600;
const PRESS_OG_CARD_DIMENSIONS: Readonly<
  Record<PressOgCardId, { readonly width: number; readonly height: number }>
> = {
  'og-general': { width: 1200, height: 630 },
  'github-social': { width: 1280, height: 640 },
  'og-subitizing': { width: 1200, height: 630 },
  'og-fractions': { width: 1200, height: 630 },
  'og-press': { width: 1200, height: 630 },
};
const PRESS_CHANNEL_BANNER_DIMENSIONS: Readonly<
  Record<PressChannelBannerId, { readonly width: number; readonly height: number }>
> = {
  'banner-x': { width: 1500, height: 500 },
  'banner-linkedin': { width: 2256, height: 382 },
  'banner-youtube': { width: 2560, height: 1440 },
  'banner-discord': { width: 1920, height: 1080 },
  'banner-bluesky': { width: 1500, height: 500 },
};
const PRESS_VIDEO_UPLOAD_DATE = '2026-12-21T00:00:00Z';
const DURATION_SECONDS_PATTERN = /^(\d+)s$/i;

const PRESS_IMAGE_CREATOR: OrganizationCreatorNode = {
  '@type': 'Organization',
  name: 'Quaint Studios LLC',
  url: QUAINT_STUDIOS_URL,
};
const PRESS_IMAGE_CREDIT_TEXT = 'StudyTree (Quaint Studios LLC)';
const PRESS_IMAGE_COPYRIGHT_NOTICE = 'Copyright Quaint Studios LLC';

function formatIsoDurationSeconds(label: string): string | undefined {
  const match = DURATION_SECONDS_PATTERN.exec(label.trim());
  if (!match) return undefined;
  const seconds = Number(match[1]);
  return Number.isInteger(seconds) && seconds > 0 ? `PT${seconds}S` : undefined;
}

export function buildPressJsonLd(): JsonLdGraph<
  EducationalOrganizationNode | WebPageNode | BreadcrumbListNode | ImageObjectNode
> {
  const pressUrl = buildCanonicalUrl('/press');
  const webPage: WebPageNode = {
    '@type': 'WebPage',
    '@id': `${pressUrl}#webpage`,
    name: 'Press & Media Kit',
    description:
      'Official StudyTree brand marks, product screenshots, silent UI loops, OpenGraph cards, and verified project facts for press and educators.',
    url: pressUrl,
    isPartOf: { '@id': STUDY_TREE_WEBSITE_ID },
    publisher: { '@id': STUDY_TREE_ORG_ID },
  };

  const brandMarkNodes: ImageObjectNode[] = PRESS_BRAND_MARKS.map((mark) => {
    const isTreeMark = mark.kind === 'tree-mark';
    const caption = isTreeMark
      ? PRESS_ALT_TEXTS.brandMarkTransparent
      : PRESS_ALT_TEXTS.wordmarkPair;

    return {
      '@type': 'ImageObject',
      '@id': `${pressUrl}#image-${mark.id}`,
      name: mark.title,
      description: caption,
      caption,
      contentUrl: mark.pngUrl,
      url: mark.pngUrl,
      encodingFormat: 'image/png',
      width: isTreeMark ? PRESS_TREE_MARK_WIDTH : PRESS_WORDMARK_WIDTH,
      height: isTreeMark ? PRESS_TREE_MARK_HEIGHT : PRESS_WORDMARK_HEIGHT,
      license: pressUrl,
      acquireLicensePage: pressUrl,
      creditText: PRESS_IMAGE_CREDIT_TEXT,
      copyrightNotice: PRESS_IMAGE_COPYRIGHT_NOTICE,
      creator: PRESS_IMAGE_CREATOR,
    };
  });

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode({ includePressContact: true }),
      webPage,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Press', path: '/press' },
      ]),
      ...brandMarkNodes,
    ],
  };
}

export function buildPressMediaJsonLd(): JsonLdGraph<
  EducationalOrganizationNode | WebPageNode | BreadcrumbListNode | ImageObjectNode | VideoObjectNode
> {
  const pressUrl = buildCanonicalUrl('/press');
  const pressMediaUrl = buildCanonicalUrl('/press/media');
  const webPage: WebPageNode = {
    '@type': 'WebPage',
    '@id': `${pressMediaUrl}#webpage`,
    name: 'Press Screenshots & Videos',
    description:
      'Full-resolution 2x StudyTree product screenshots and silent H.264 UI video loops for press, educators, and editorial coverage.',
    url: pressMediaUrl,
    isPartOf: { '@id': STUDY_TREE_WEBSITE_ID },
    publisher: { '@id': STUDY_TREE_ORG_ID },
  };

  const imageNodes: ImageObjectNode[] = PRESS_SCREENSHOTS.map((shot) => ({
    '@type': 'ImageObject',
    '@id': `${pressMediaUrl}#image-${shot.id}`,
    name: shot.title,
    description: shot.altText,
    caption: shot.altText,
    contentUrl: shot.url,
    url: shot.url,
    encodingFormat: 'image/png',
    width: PRESS_SCREENSHOT_WIDTH,
    height: PRESS_SCREENSHOT_HEIGHT,
    license: pressUrl,
    acquireLicensePage: pressUrl,
    creditText: PRESS_IMAGE_CREDIT_TEXT,
    copyrightNotice: PRESS_IMAGE_COPYRIGHT_NOTICE,
    creator: PRESS_IMAGE_CREATOR,
  }));

  const videoNodes: VideoObjectNode[] = PRESS_VIDEO_LOOPS.map((loop) => {
    const duration = formatIsoDurationSeconds(loop.durationLabel);
    return {
      '@type': 'VideoObject',
      '@id': `${pressMediaUrl}#video-${loop.id}`,
      name: loop.title,
      description: loop.altText,
      thumbnailUrl: [loop.posterUrl],
      contentUrl: loop.url,
      encodingFormat: 'video/mp4',
      ...(duration ? { duration } : {}),
      uploadDate: PRESS_VIDEO_UPLOAD_DATE,
      isAccessibleForFree: true,
      publisher: { '@id': STUDY_TREE_ORG_ID },
    };
  });

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode({ includePressContact: true }),
      webPage,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Press', path: '/press' },
        { name: 'Screenshots & Videos', path: '/press/media' },
      ]),
      ...imageNodes,
      ...videoNodes,
    ],
  };
}

export function buildPressSocialJsonLd(): JsonLdGraph<
  EducationalOrganizationNode | WebPageNode | BreadcrumbListNode | ImageObjectNode
> {
  const pressUrl = buildCanonicalUrl('/press');
  const pressSocialUrl = buildCanonicalUrl('/press/social');
  const webPage: WebPageNode = {
    '@type': 'WebPage',
    '@id': `${pressSocialUrl}#webpage`,
    name: 'Social Cards, OG Images & Channel Banners',
    description:
      'Official StudyTree OpenGraph social preview cards, social avatars, app icons, and Light and Dark channel banners for press, educators, and community channels.',
    url: pressSocialUrl,
    isPartOf: { '@id': STUDY_TREE_WEBSITE_ID },
    publisher: { '@id': STUDY_TREE_ORG_ID },
  };

  const ogCardNodes: ImageObjectNode[] = PRESS_OG_CARDS.map((card) => {
    const dimensions = PRESS_OG_CARD_DIMENSIONS[card.id];
    return {
      '@type': 'ImageObject',
      '@id': `${pressSocialUrl}#image-${card.id}`,
      name: card.title,
      description: card.altText,
      caption: card.altText,
      contentUrl: card.pngUrl,
      url: card.pngUrl,
      encodingFormat: 'image/png',
      width: dimensions.width,
      height: dimensions.height,
      license: pressUrl,
      acquireLicensePage: pressUrl,
      creditText: PRESS_IMAGE_CREDIT_TEXT,
      copyrightNotice: PRESS_IMAGE_COPYRIGHT_NOTICE,
      creator: PRESS_IMAGE_CREATOR,
    };
  });

  const bannerNodes: ImageObjectNode[] = PRESS_CHANNEL_BANNERS.flatMap((banner) => {
    const dimensions = PRESS_CHANNEL_BANNER_DIMENSIONS[banner.id];
    return [
      {
        '@type': 'ImageObject',
        '@id': `${pressSocialUrl}#image-${banner.id}-light`,
        name: `${banner.title} (Light)`,
        description: banner.altText,
        caption: banner.altText,
        contentUrl: banner.lightUrl,
        url: banner.lightUrl,
        encodingFormat: 'image/png',
        width: dimensions.width,
        height: dimensions.height,
        license: pressUrl,
        acquireLicensePage: pressUrl,
        creditText: PRESS_IMAGE_CREDIT_TEXT,
        copyrightNotice: PRESS_IMAGE_COPYRIGHT_NOTICE,
        creator: PRESS_IMAGE_CREATOR,
      },
      {
        '@type': 'ImageObject',
        '@id': `${pressSocialUrl}#image-${banner.id}-dark`,
        name: `${banner.title} (Dark)`,
        description: banner.altText,
        caption: banner.altText,
        contentUrl: banner.darkUrl,
        url: banner.darkUrl,
        encodingFormat: 'image/png',
        width: dimensions.width,
        height: dimensions.height,
        license: pressUrl,
        acquireLicensePage: pressUrl,
        creditText: PRESS_IMAGE_CREDIT_TEXT,
        copyrightNotice: PRESS_IMAGE_COPYRIGHT_NOTICE,
        creator: PRESS_IMAGE_CREATOR,
      },
    ];
  });

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode({ includePressContact: true }),
      webPage,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Press & Media Kit', path: '/press' },
        { name: 'Social, OG & Banners', path: '/press/social' },
      ]),
      ...ogCardNodes,
      ...bannerNodes,
    ],
  };
}

/**
 * Serializes a JSON-LD payload safely for embedding inside a script tag.
 * Escapes `<` and Unicode line separators so string values cannot break out of
 * `<script type="application/ld+json">` while keeping valid RFC 8259 JSON.
 */
export function serializeJsonLd(payload: unknown): string {
  const json = JSON.stringify(payload);
  if (typeof json !== 'string') {
    return '{}';
  }
  return json
    .replaceAll('<', '\\u003c')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029');
}
