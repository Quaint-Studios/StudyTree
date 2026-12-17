import { SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
import { ASSETS_ORIGIN, SITE_NAME, SITE_ORIGIN } from '#lib/domain/seo/metadata.ts';
import { normalizeRoutePath } from '#lib/domain/seo/sitemap.ts';

export const STUDY_TREE_ORG_ID = `${SITE_ORIGIN}/#organization`;
export const STUDY_TREE_WEBSITE_ID = `${SITE_ORIGIN}/#website`;
export const ORGANIZATION_EMAIL = 'contact@studytree.org';
export const PRESS_CONTACT_EMAIL = 'press@studytree.org';
export const QUAINT_STUDIOS_URL = 'https://quaintstudios.com';
export const ORGANIZATION_LOGO_URL = `${ASSETS_ORIGIN}/press/brand/studytree-mark-light@2x.png`;
export const ORGANIZATION_SAME_AS: readonly string[] = [
  'https://github.com/Quaint-Studios/StudyTree',
];
export const CC_BY_SA_4_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';

export interface IdReference {
  readonly '@id': string;
}

export interface ImageObjectNode {
  readonly '@type': 'ImageObject';
  readonly url: string;
  readonly width: number;
  readonly height: number;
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
}

export interface MathCourseLessonPartInput {
  readonly title: string;
  readonly description: string;
  readonly overviewHref?: string | null;
}

export interface MathCourseSchemaInput {
  readonly slug: string;
  readonly title: string;
  readonly description: string;
  readonly educationalLevel: string;
  readonly lessons?: readonly MathCourseLessonPartInput[];
}

export interface MathLessonSchemaInput {
  readonly courseSlug: string;
  readonly courseTitle: string;
  readonly lessonSlug: string;
  readonly title: string;
  readonly description: string;
  readonly educationalLevel: string;
  readonly teaches?: readonly string[];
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
  readonly educationalLevel: string;
  readonly about: string;
  readonly isAccessibleForFree: boolean;
  readonly license: string;
  readonly inLanguage: string;
  readonly provider: IdReference;
  readonly hasPart?: readonly LearningResourcePartNode[];
}

export interface LearningResourceNode {
  readonly '@type': 'LearningResource';
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly educationalLevel: string;
  readonly about: string;
  readonly teaches: readonly string[];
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
  | WebPageNode;

export interface JsonLdGraph<TNode extends StructuredDataNode = StructuredDataNode> {
  readonly '@context': 'https://schema.org';
  readonly '@graph': readonly TNode[];
}

function buildCanonicalUrl(path: string): string {
  const normalized = normalizeRoutePath(path);
  return normalized === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${normalized}`;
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
    const canonicalLessonPath =
      lesson.courseHref !== undefined
        ? lesson.courseHref
        : lesson.overviewHref !== undefined
          ? lesson.overviewHref
          : (lesson.href ?? null);
    if (canonicalLessonPath) {
      return {
        ...entry,
        url: buildCanonicalUrl(canonicalLessonPath),
      };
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

export function buildMathCourseJsonLd(
  input: MathCourseSchemaInput,
): JsonLdGraph<EducationalOrganizationNode | CourseNode | BreadcrumbListNode> {
  const coursePath = `/learn/math/${input.slug}`;
  const courseUrl = buildCanonicalUrl(coursePath);

  const hasPart: LearningResourcePartNode[] = [];
  for (const lesson of input.lessons ?? []) {
    const partBase: LearningResourcePartNode = {
      '@type': 'LearningResource',
      name: lesson.title,
      description: lesson.description,
    };
    const normalizedOverview =
      typeof lesson.overviewHref === 'string' && lesson.overviewHref.trim().length > 0
        ? normalizeRoutePath(lesson.overviewHref)
        : null;
    if (
      normalizedOverview &&
      !normalizedOverview.toLowerCase().endsWith('/practice') &&
      !normalizedOverview.toLowerCase().includes('/practice/')
    ) {
      hasPart.push({
        ...partBase,
        url: buildCanonicalUrl(normalizedOverview),
      });
    } else {
      hasPart.push(partBase);
    }
  }

  const courseNode: CourseNode = {
    '@type': 'Course',
    '@id': `${courseUrl}#course`,
    name: input.title,
    description: input.description,
    url: courseUrl,
    educationalLevel: input.educationalLevel,
    about: 'Mathematics',
    isAccessibleForFree: true,
    license: CC_BY_SA_4_URL,
    inLanguage: 'en',
    provider: { '@id': STUDY_TREE_ORG_ID },
    ...(hasPart.length > 0 ? { hasPart } : {}),
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(),
      courseNode,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Learn', path: '/learn' },
        { name: 'Mathematics', path: '/learn/math' },
        { name: input.title, path: coursePath },
      ]),
    ],
  };
}

export function buildMathLessonJsonLd(
  input: MathLessonSchemaInput,
): JsonLdGraph<
  EducationalOrganizationNode | LearningResourceNode | BreadcrumbListNode | FaqPageNode
> {
  const coursePath = `/learn/math/${input.courseSlug}`;
  const lessonPath = `${coursePath}/${input.lessonSlug}`;
  const lessonUrl = buildCanonicalUrl(lessonPath);

  const learningResource: LearningResourceNode = {
    '@type': 'LearningResource',
    name: input.title,
    description: input.description,
    url: lessonUrl,
    educationalLevel: input.educationalLevel,
    about: 'Mathematics',
    teaches: input.teaches && input.teaches.length > 0 ? [...input.teaches] : [input.title],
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

export function buildSubitizingJsonLd(
  faqs: readonly FaqItemInput[] = SUBITIZING_OVERVIEW_CONTENT.faqs,
): JsonLdGraph<
  EducationalOrganizationNode | LearningResourceNode | BreadcrumbListNode | FaqPageNode
> {
  const lessonUrl = buildCanonicalUrl('/learn/math/subitizing');
  const learningResource: LearningResourceNode = {
    '@type': 'LearningResource',
    name: 'Subitizing',
    description: SUBITIZING_OVERVIEW_CONTENT.seoDescription,
    url: lessonUrl,
    educationalLevel: 'Pre-K to Grade 1',
    about: 'Mathematics',
    teaches: [
      'Perceptual subitizing (1 to 4)',
      'Conceptual subitizing and groupitizing (5 to 8)',
      'Five-frames and ten-frames',
    ],
    interactivityType: 'active',
    learningResourceType: 'interactive exercise',
    isAccessibleForFree: true,
    license: CC_BY_SA_4_URL,
    inLanguage: 'en',
    provider: { '@id': STUDY_TREE_ORG_ID },
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode(),
      learningResource,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Learn', path: '/learn' },
        { name: 'Mathematics', path: '/learn/math' },
        { name: 'Subitizing', path: '/learn/math/subitizing' },
      ]),
      buildFaqPageNode(faqs),
    ],
  };
}

export function buildPressJsonLd(): JsonLdGraph<
  EducationalOrganizationNode | WebPageNode | BreadcrumbListNode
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

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationNode({ includePressContact: true }),
      webPage,
      buildBreadcrumbNode([
        { name: 'Home', path: '/' },
        { name: 'Press', path: '/press' },
      ]),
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
