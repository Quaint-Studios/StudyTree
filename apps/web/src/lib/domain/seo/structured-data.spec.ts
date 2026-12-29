import { describe, expect, it } from 'vitest';
import {
  LANDING_FAQS,
  MATH_CURRICULUM_LESSONS,
  SUBJECTS,
  SUBITIZING_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/catalog.ts';
import {
  PRESS_ALT_TEXTS,
  PRESS_BRAND_MARKS,
  PRESS_CHANNEL_BANNERS,
  PRESS_OG_CARDS,
  PRESS_SCREENSHOTS,
  PRESS_VIDEO_LOOPS,
  type PressChannelBannerId,
} from '#lib/domain/press/press-kit-data.ts';
import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
import {
  CC_BY_SA_4_URL,
  ORGANIZATION_EMAIL,
  ORGANIZATION_LOGO_URL,
  ORGANIZATION_SAME_AS,
  PRESS_CONTACT_EMAIL,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
  STUDY_TREE_WEBSITE_ID,
  buildBreadcrumbNode,
  buildFaqPageNode,
  buildLandingJsonLd,
  buildLearnJsonLd,
  buildLegalPageJsonLd,
  buildMathCourseJsonLd,
  buildMathLessonJsonLd,
  buildMathSubjectJsonLd,
  buildMathSyllabusJsonLd,
  buildOrganizationNode,
  buildPressJsonLd,
  buildPressMediaJsonLd,
  buildPressSocialJsonLd,
  buildWebSiteNode,
  serializeJsonLd,
  type ImageObjectNode,
  type VideoObjectNode,
} from '#lib/domain/seo/structured-data.ts';

describe('SEO structured data (JSON-LD) builders', () => {
  it('builds EducationalOrganization node with canonical identifiers and optional press contact', () => {
    const org = buildOrganizationNode();
    expect(org).toEqual({
      '@type': 'EducationalOrganization',
      '@id': STUDY_TREE_ORG_ID,
      name: 'StudyTree',
      url: 'https://studytree.org/',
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
    });
    expect(org.contactPoint).toBeUndefined();

    const pressOrg = buildOrganizationNode({ includePressContact: true });
    expect(pressOrg.contactPoint).toEqual([
      {
        '@type': 'ContactPoint',
        contactType: 'press',
        email: PRESS_CONTACT_EMAIL,
      },
    ]);
  });

  it('builds WebSite node referencing the organization @id', () => {
    expect(buildWebSiteNode()).toEqual({
      '@type': 'WebSite',
      '@id': STUDY_TREE_WEBSITE_ID,
      name: 'StudyTree',
      url: 'https://studytree.org/',
      publisher: { '@id': STUDY_TREE_ORG_ID },
    });
  });

  it('builds 1-based BreadcrumbList with normalized canonical URLs', () => {
    const breadcrumb = buildBreadcrumbNode([
      { name: 'Home', path: '/?ref=nav' },
      { name: 'Learn', path: '/learn/' },
      { name: 'Subitizing', path: 'learn/math/subitizing/#start' },
    ]);

    expect(breadcrumb).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://studytree.org/' },
        { '@type': 'ListItem', position: 2, name: 'Learn', item: 'https://studytree.org/learn' },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Subitizing',
          item: 'https://studytree.org/learn/math/subitizing',
        },
      ],
    });
  });

  it('builds FAQPage directly from LANDING_FAQS and embeds it in the landing @graph', () => {
    const faqNode = buildFaqPageNode(LANDING_FAQS);
    expect(faqNode['@type']).toBe('FAQPage');
    expect(faqNode.mainEntity).toHaveLength(LANDING_FAQS.length);
    expect(faqNode.mainEntity[0]).toEqual({
      '@type': 'Question',
      name: LANDING_FAQS[0]?.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: LANDING_FAQS[0]?.answer,
      },
    });

    const landing = buildLandingJsonLd(LANDING_FAQS);
    expect(landing['@context']).toBe('https://schema.org');
    expect(landing['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'WebSite',
      'FAQPage',
    ]);
  });

  it('builds /learn JSON-LD graph with CollectionPage ItemList pointing Mathematics to /learn/math', () => {
    const learn = buildLearnJsonLd(SUBJECTS);
    expect(learn['@context']).toBe('https://schema.org');
    expect(learn['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'CollectionPage',
      'BreadcrumbList',
    ]);

    const collection = learn['@graph'][1];
    expect(collection['@type']).toBe('CollectionPage');
    if (collection['@type'] === 'CollectionPage') {
      expect(collection.url).toBe('https://studytree.org/learn');
      expect(collection.mainEntity.numberOfItems).toBe(SUBJECTS.length);
      expect(collection.mainEntity.itemListElement[0]).toEqual({
        '@type': 'ListItem',
        position: 1,
        name: SUBJECTS[0]?.title,
        description: SUBJECTS[0]?.description,
        url: 'https://studytree.org/learn/math',
      });
      expect(collection.mainEntity.itemListElement[1]?.url).toBeUndefined();
    }

    const breadcrumb = learn['@graph'][2];
    expect(breadcrumb['@type']).toBe('BreadcrumbList');
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual(['Home', 'Learn']);
    }
  });

  it('builds /learn/math JSON-LD graph emitting url only for indexable or ready entries', () => {
    const math = buildMathSubjectJsonLd(MATH_CURRICULUM_LESSONS);
    expect(math['@context']).toBe('https://schema.org');
    expect(math['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'CollectionPage',
      'BreadcrumbList',
    ]);

    const collection = math['@graph'][1];
    expect(collection['@type']).toBe('CollectionPage');
    if (collection['@type'] === 'CollectionPage') {
      expect(collection.url).toBe('https://studytree.org/learn/math');
      expect(collection.mainEntity.numberOfItems).toBe(MATH_CURRICULUM_LESSONS.length);
      expect(collection.mainEntity.itemListElement[0]).toEqual({
        '@type': 'ListItem',
        position: 1,
        name: MATH_CURRICULUM_LESSONS[0]?.title,
        description: MATH_CURRICULUM_LESSONS[0]?.description,
        url: 'https://studytree.org/learn/math/subitizing',
      });
      expect(collection.mainEntity.itemListElement[1]?.url).toBeUndefined();
    }

    const mixedGraph = buildMathSubjectJsonLd([
      {
        title: 'Subitizing',
        description: 'Live course',
        courseHref: '/learn/math/subitizing',
        isIndexable: true,
        status: 'ready',
      },
      {
        title: 'Counting & Cardinality',
        description: 'Authored Open Syllabus',
        courseHref: '/learn/math/counting-cardinality',
        isIndexable: true,
        status: 'upcoming',
      },
      {
        title: 'Algebra I',
        description: 'Unauthored course',
        courseHref: '/learn/math/algebra-i',
        isIndexable: false,
        status: 'upcoming',
      },
      {
        title: 'Unspecified status guard',
        description: 'Must not leak unauthored url when flags omitted',
        courseHref: '/learn/math/measure-theory',
      },
      {
        title: 'Practice URL guard',
        description: 'Must never emit practice url',
        courseHref: '/learn/math/subitizing/flash-and-five-frames/practice',
        isIndexable: true,
      },
    ]);

    const mixedCollection = mixedGraph['@graph'][1];
    if (mixedCollection['@type'] === 'CollectionPage') {
      expect(mixedCollection.mainEntity.itemListElement[0]?.url).toBe(
        'https://studytree.org/learn/math/subitizing',
      );
      expect(mixedCollection.mainEntity.itemListElement[1]?.url).toBe(
        'https://studytree.org/learn/math/counting-cardinality',
      );
      expect(mixedCollection.mainEntity.itemListElement[2]?.url).toBeUndefined();
      expect(mixedCollection.mainEntity.itemListElement[3]?.url).toBeUndefined();
      expect(mixedCollection.mainEntity.itemListElement[4]?.url).toBeUndefined();
    }

    const breadcrumb = math['@graph'][2];
    expect(breadcrumb['@type']).toBe('BreadcrumbList');
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Learn',
        'Mathematics',
      ]);
      expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
        'https://studytree.org/',
        'https://studytree.org/learn',
        'https://studytree.org/learn/math',
      ]);
    }
  });

  it('builds legal WebPage JSON-LD graph with EducationalOrganization, WebPage, and BreadcrumbList', () => {
    expect(ORGANIZATION_SAME_AS).toContain('https://github.com/Quaint-Studios/StudyTree');
    expect(ORGANIZATION_SAME_AS).toContain('https://quaintstudios.com/software/studytree');

    const legal = buildLegalPageJsonLd({
      path: '/privacy',
      name: 'Privacy Policy',
      description: 'How StudyTree protects learner privacy.',
    });
    expect(legal['@context']).toBe('https://schema.org');
    expect(legal['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'WebPage',
      'BreadcrumbList',
    ]);

    const webPage = legal['@graph'][1];
    expect(webPage['@type']).toBe('WebPage');
    if (webPage['@type'] === 'WebPage') {
      expect(webPage['@id']).toBe('https://studytree.org/privacy#webpage');
      expect(webPage.name).toBe('Privacy Policy');
      expect(webPage.url).toBe('https://studytree.org/privacy');
      expect(webPage.isPartOf).toEqual({ '@id': STUDY_TREE_WEBSITE_ID });
      expect(webPage.publisher).toEqual({ '@id': STUDY_TREE_ORG_ID });
    }

    const breadcrumb = legal['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Privacy Policy',
      ]);
      expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
        'https://studytree.org/',
        'https://studytree.org/privacy',
      ]);
    }
  });

  it('builds Course Hub JSON-LD graph with free Offer, CourseInstance, audience, image, and guarded hasPart', () => {
    const courseGraph = buildMathCourseJsonLd({
      slug: 'subitizing',
      title: 'Subitizing',
      description: 'Recognize small quantities of 2 to 8 at a glance.',
      educationalLevel: 'Pre-K to Grade 1',
      typicalAgeRange: '2-6',
      courseWorkload: 'PT15M',
      ogImageKey: 'subitizing',
      lessons: [
        {
          title: 'Flash & Five-Frames (2 to 8)',
          description: 'Eight untimed interactive rounds.',
          status: 'ready',
          overviewHref: '/learn/math/subitizing/flash-and-five-frames',
        },
        {
          title: 'Scattered vs. dice patterns (1 to 4)',
          description: 'Planned lesson.',
          status: 'upcoming',
          overviewHref: '/learn/math/subitizing/scattered-vs-dice-patterns',
        },
        {
          title: 'Practice guard check',
          description: 'Must never emit practice URL.',
          status: 'ready',
          overviewHref: '/learn/math/subitizing/flash-and-five-frames/practice',
        },
      ],
    });

    expect(courseGraph['@context']).toBe('https://schema.org');
    expect(courseGraph['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'Course',
      'BreadcrumbList',
    ]);

    const courseNode = courseGraph['@graph'][1];
    expect(courseNode['@type']).toBe('Course');
    if (courseNode['@type'] === 'Course') {
      expect(courseNode['@id']).toBe('https://studytree.org/learn/math/subitizing#course');
      expect(courseNode.name).toBe('Subitizing');
      expect(courseNode.url).toBe('https://studytree.org/learn/math/subitizing');
      expect(courseNode.image).toBe(OG_IMAGES.subitizing.url);
      expect(courseNode.educationalLevel).toBe('Pre-K to Grade 1');
      expect(courseNode.typicalAgeRange).toBe('2-6');
      expect(courseNode.educationalAudience).toEqual({
        '@type': 'EducationalAudience',
        educationalRole: 'student',
      });
      expect(courseNode.about).toBe('Mathematics');
      expect(courseNode.isAccessibleForFree).toBe(true);
      expect(courseNode.license).toBe(CC_BY_SA_4_URL);
      expect(courseNode.inLanguage).toBe('en');
      expect(courseNode.provider).toEqual({ '@id': STUDY_TREE_ORG_ID });
      expect(courseNode.offers).toEqual({
        '@type': 'Offer',
        price: 0,
        priceCurrency: 'USD',
        category: 'Free',
      });
      expect(courseNode.hasCourseInstance).toEqual([
        {
          '@type': 'CourseInstance',
          courseMode: 'online',
          courseWorkload: 'PT15M',
        },
      ]);
      expect(courseNode.hasPart).toEqual([
        {
          '@type': 'LearningResource',
          name: 'Flash & Five-Frames (2 to 8)',
          description: 'Eight untimed interactive rounds.',
          url: 'https://studytree.org/learn/math/subitizing/flash-and-five-frames',
        },
        {
          '@type': 'LearningResource',
          name: 'Scattered vs. dice patterns (1 to 4)',
          description: 'Planned lesson.',
        },
        {
          '@type': 'LearningResource',
          name: 'Practice guard check',
          description: 'Must never emit practice URL.',
        },
      ]);
    }

    const breadcrumb = courseGraph['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Learn',
        'Mathematics',
        'Subitizing',
      ]);
      expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
        'https://studytree.org/',
        'https://studytree.org/learn',
        'https://studytree.org/learn/math',
        'https://studytree.org/learn/math/subitizing',
      ]);
    }
  });

  it('emits FAQPage in Course Hub JSON-LD when faqs are provided and omits it when absent or empty', () => {
    const withFaqs = buildMathCourseJsonLd({
      slug: 'subitizing',
      title: 'Subitizing',
      description: 'Recognize small quantities of 1 to 8 at a glance.',
      educationalLevel: 'Pre-K to Grade 1',
      typicalAgeRange: '2-6',
      courseWorkload: 'PT15M',
      ogImageKey: 'subitizing',
      faqs: [
        {
          question: 'What is perceptual subitizing?',
          answer: 'Recognizing 1 to 4 objects immediately without counting one by one.',
        },
        {
          question: 'What is conceptual subitizing?',
          answer: 'Combining small familiar visual groups to recognize sets up to 10.',
        },
      ],
    });

    expect(withFaqs['@context']).toBe('https://schema.org');
    expect(withFaqs['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'Course',
      'BreadcrumbList',
      'FAQPage',
    ]);
    const faqNode = withFaqs['@graph'][3];
    expect(faqNode?.['@type']).toBe('FAQPage');
    if (faqNode?.['@type'] === 'FAQPage') {
      expect(faqNode.mainEntity).toHaveLength(2);
      expect(faqNode.mainEntity[0]).toEqual({
        '@type': 'Question',
        name: 'What is perceptual subitizing?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Recognizing 1 to 4 objects immediately without counting one by one.',
        },
      });
    }

    const withEmptyFaqs = buildMathCourseJsonLd({
      slug: 'subitizing',
      title: 'Subitizing',
      description: 'Recognize small quantities of 1 to 8 at a glance.',
      educationalLevel: 'Pre-K to Grade 1',
      faqs: [],
    });
    expect(withEmptyFaqs['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'Course',
      'BreadcrumbList',
    ]);

    const withoutFaqs = buildMathCourseJsonLd({
      slug: 'subitizing',
      title: 'Subitizing',
      description: 'Recognize small quantities of 1 to 8 at a glance.',
      educationalLevel: 'Pre-K to Grade 1',
    });
    expect(withoutFaqs['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'Course',
      'BreadcrumbList',
    ]);
  });

  it('builds Open Syllabus JSON-LD graph with LearningResource (syllabus) and FAQPage without Course or CourseInstance', () => {
    const syllabusGraph = buildMathSyllabusJsonLd({
      slug: 'counting-cardinality',
      title: 'Counting & Cardinality',
      description: 'Open syllabus covering one-to-one counting, numerals, and number bonds.',
      educationalLevel: 'Early Childhood (Ages 2 to 6)',
      typicalAgeRange: '2-6',
      unitTitles: ['Stable count sequence', 'One-to-one correspondence', 'Cardinality to 20'],
      prerequisiteTitles: ['Subitizing'],
      faqs: [
        {
          question: 'What is cardinality in early math?',
          answer: 'Cardinality means the last number spoken tells how many objects are in the set.',
        },
      ],
    });

    expect(syllabusGraph['@context']).toBe('https://schema.org');
    expect(syllabusGraph['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'LearningResource',
      'BreadcrumbList',
      'FAQPage',
    ]);
    expect(JSON.stringify(syllabusGraph)).not.toContain('CourseInstance');
    expect(syllabusGraph['@graph'].map((node) => node['@type'])).not.toContain('Course');

    const syllabusNode = syllabusGraph['@graph'][1];
    if (syllabusNode['@type'] === 'LearningResource') {
      expect(syllabusNode['@id']).toBe(
        'https://studytree.org/learn/math/counting-cardinality#syllabus',
      );
      expect(syllabusNode.url).toBe('https://studytree.org/learn/math/counting-cardinality');
      expect(syllabusNode.learningResourceType).toBe('syllabus');
      expect(syllabusNode.interactivityType).toBe('expositive');
      expect(syllabusNode.typicalAgeRange).toBe('2-6');
      expect(syllabusNode.educationalAudience).toEqual({
        '@type': 'EducationalAudience',
        educationalRole: 'student',
      });
      expect(syllabusNode.teaches).toEqual([
        'Stable count sequence',
        'One-to-one correspondence',
        'Cardinality to 20',
      ]);
      expect(syllabusNode.competencyRequired).toEqual(['Subitizing']);
      expect(syllabusNode.image).toBe(OG_IMAGES.general.url);
      expect(syllabusNode.isAccessibleForFree).toBe(true);
      expect(syllabusNode.license).toBe(CC_BY_SA_4_URL);
      expect(syllabusNode.inLanguage).toBe('en');
      expect(syllabusNode.provider).toEqual({ '@id': STUDY_TREE_ORG_ID });
    }

    const breadcrumb = syllabusGraph['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Learn',
        'Mathematics',
        'Counting & Cardinality',
      ]);
    }
  });

  it('builds Lesson Overview JSON-LD graph with @id, isPartOf, timeRequired, audience, image, and optional FAQPage', () => {
    const lessonGraph = buildMathLessonJsonLd({
      courseSlug: 'subitizing',
      courseTitle: 'Subitizing',
      lessonSlug: 'flash-and-five-frames',
      title: 'Flash & Five-Frames (2 to 8)',
      description: SUBITIZING_OVERVIEW_CONTENT.seoDescription,
      educationalLevel: 'Pre-K to Grade 1',
      typicalAgeRange: '2-6',
      timeRequired: 'PT5M',
      ogImageKey: 'subitizing',
      teaches: ['Perceptual subitizing (1 to 4)', 'Five-frames and ten-frames'],
      prerequisiteTitles: ['Visual comparison'],
      faqs: SUBITIZING_OVERVIEW_CONTENT.faqs,
    });

    expect(lessonGraph['@context']).toBe('https://schema.org');
    expect(lessonGraph['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'LearningResource',
      'BreadcrumbList',
      'FAQPage',
    ]);

    const resource = lessonGraph['@graph'][1];
    if (resource['@type'] === 'LearningResource') {
      expect(resource['@id']).toBe(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames#learning-resource',
      );
      expect(resource.isPartOf).toEqual({
        '@id': 'https://studytree.org/learn/math/subitizing#course',
      });
      expect(resource.name).toBe('Flash & Five-Frames (2 to 8)');
      expect(resource.url).toBe(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames',
      );
      expect(resource.image).toBe(OG_IMAGES.subitizing.url);
      expect(resource.timeRequired).toBe('PT5M');
      expect(resource.typicalAgeRange).toBe('2-6');
      expect(resource.educationalAudience).toEqual({
        '@type': 'EducationalAudience',
        educationalRole: 'student',
      });
      expect(resource.competencyRequired).toEqual(['Visual comparison']);
      expect(resource.teaches).toEqual([
        'Perceptual subitizing (1 to 4)',
        'Five-frames and ten-frames',
      ]);
      expect(resource.license).toBe(CC_BY_SA_4_URL);
      expect(resource.isAccessibleForFree).toBe(true);
    }

    const breadcrumb = lessonGraph['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Learn',
        'Mathematics',
        'Subitizing',
        'Flash & Five-Frames (2 to 8)',
      ]);
      expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
        'https://studytree.org/',
        'https://studytree.org/learn',
        'https://studytree.org/learn/math',
        'https://studytree.org/learn/math/subitizing',
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames',
      ]);
    }

    const withoutFaq = buildMathLessonJsonLd({
      courseSlug: 'algebra-i',
      courseTitle: 'Algebra I',
      lessonSlug: 'factoring-quadratics',
      title: 'Factoring Quadratics',
      description: 'Factor quadratic polynomials with visual area models.',
      educationalLevel: 'High School (Ages 14 to 18)',
    });
    expect(withoutFaq['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'LearningResource',
      'BreadcrumbList',
    ]);
  });

  it('builds /press JSON-LD graph with press ContactPoint, WebPage, 2-item BreadcrumbList, and 4 brand mark ImageObjects', () => {
    const press = buildPressJsonLd();
    expect(press['@context']).toBe('https://schema.org');
    expect(press['@graph']).toHaveLength(3 + PRESS_BRAND_MARKS.length);
    expect(press['@graph'].slice(0, 3).map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'WebPage',
      'BreadcrumbList',
    ]);

    const org = press['@graph'][0];
    if (org['@type'] === 'EducationalOrganization') {
      expect(org.contactPoint).toEqual([
        {
          '@type': 'ContactPoint',
          contactType: 'press',
          email: PRESS_CONTACT_EMAIL,
        },
      ]);
    }

    const webPage = press['@graph'][1];
    if (webPage['@type'] === 'WebPage') {
      expect(webPage['@id']).toBe('https://studytree.org/press#webpage');
      expect(webPage.name).toBe('Press & Media Kit');
      expect(webPage.url).toBe('https://studytree.org/press');
      expect(webPage.publisher).toEqual({ '@id': STUDY_TREE_ORG_ID });
    }

    const breadcrumb = press['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual(['Home', 'Press']);
      expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
        'https://studytree.org/',
        'https://studytree.org/press',
      ]);
    }

    const imageNodes = press['@graph'].filter(
      (node): node is ImageObjectNode => node['@type'] === 'ImageObject',
    );
    expect(imageNodes).toHaveLength(PRESS_BRAND_MARKS.length);
    for (const mark of PRESS_BRAND_MARKS) {
      const isTreeMark = mark.kind === 'tree-mark';
      const expectedCaption = isTreeMark
        ? PRESS_ALT_TEXTS.brandMarkTransparent
        : PRESS_ALT_TEXTS.wordmarkPair;
      const node = imageNodes.find(
        (item) => item['@id'] === `https://studytree.org/press#image-${mark.id}`,
      );
      expect(node, `missing ImageObject for ${mark.id}`).toEqual({
        '@type': 'ImageObject',
        '@id': `https://studytree.org/press#image-${mark.id}`,
        name: mark.title,
        description: expectedCaption,
        caption: expectedCaption,
        contentUrl: mark.pngUrl,
        url: mark.pngUrl,
        encodingFormat: 'image/png',
        width: isTreeMark ? 1024 : 2400,
        height: isTreeMark ? 1024 : 600,
        license: 'https://studytree.org/press',
        acquireLicensePage: 'https://studytree.org/press',
        creditText: 'StudyTree (Quaint Studios LLC)',
        copyrightNotice: 'Copyright Quaint Studios LLC',
        creator: {
          '@type': 'Organization',
          name: 'Quaint Studios LLC',
          url: QUAINT_STUDIOS_URL,
        },
      });
      expect(node?.url.startsWith('https://assets.studytree.org/')).toBe(true);
    }

    expect(
      press['@graph'].some(
        (node) => (node as { readonly '@type': string })['@type'] === 'VideoObject',
      ),
    ).toBe(false);

    const serialized = serializeJsonLd(press);
    expect(serialized).not.toContain('<');
    expect(JSON.parse(serialized)).toEqual(press);
  });

  it('builds /press/media JSON-LD graph with press ContactPoint, WebPage, 3-item BreadcrumbList, 22 ImageObjects, and 11 VideoObjects', () => {
    const pressMedia = buildPressMediaJsonLd();
    expect(pressMedia['@context']).toBe('https://schema.org');
    expect(pressMedia['@graph']).toHaveLength(
      3 + PRESS_SCREENSHOTS.length + PRESS_VIDEO_LOOPS.length,
    );
    expect(pressMedia['@graph'].slice(0, 3).map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'WebPage',
      'BreadcrumbList',
    ]);

    const org = pressMedia['@graph'][0];
    if (org['@type'] === 'EducationalOrganization') {
      expect(org.contactPoint).toEqual([
        {
          '@type': 'ContactPoint',
          contactType: 'press',
          email: PRESS_CONTACT_EMAIL,
        },
      ]);
    }

    const webPage = pressMedia['@graph'][1];
    if (webPage['@type'] === 'WebPage') {
      expect(webPage['@id']).toBe('https://studytree.org/press/media#webpage');
      expect(webPage.name).toBe('Press Screenshots & Videos');
      expect(webPage.url).toBe('https://studytree.org/press/media');
      expect(webPage.publisher).toEqual({ '@id': STUDY_TREE_ORG_ID });
    }

    const breadcrumb = pressMedia['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Press',
        'Screenshots & Videos',
      ]);
      expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
        'https://studytree.org/',
        'https://studytree.org/press',
        'https://studytree.org/press/media',
      ]);
    }

    const imageNodes = pressMedia['@graph'].filter(
      (node): node is ImageObjectNode => node['@type'] === 'ImageObject',
    );
    expect(imageNodes).toHaveLength(PRESS_SCREENSHOTS.length);
    for (const shot of PRESS_SCREENSHOTS) {
      const node = imageNodes.find(
        (item) => item['@id'] === `https://studytree.org/press/media#image-${shot.id}`,
      );
      expect(node, `missing ImageObject for ${shot.id}`).toEqual({
        '@type': 'ImageObject',
        '@id': `https://studytree.org/press/media#image-${shot.id}`,
        name: shot.title,
        description: shot.altText,
        caption: shot.altText,
        contentUrl: shot.url,
        url: shot.url,
        encodingFormat: 'image/png',
        width: 2880,
        height: 1800,
        license: 'https://studytree.org/press',
        acquireLicensePage: 'https://studytree.org/press',
        creditText: 'StudyTree (Quaint Studios LLC)',
        copyrightNotice: 'Copyright Quaint Studios LLC',
        creator: {
          '@type': 'Organization',
          name: 'Quaint Studios LLC',
          url: QUAINT_STUDIOS_URL,
        },
      });
      expect(node?.url.startsWith('https://assets.studytree.org/')).toBe(true);
    }

    const videoNodes = pressMedia['@graph'].filter(
      (node): node is VideoObjectNode => node['@type'] === 'VideoObject',
    );
    expect(videoNodes).toHaveLength(PRESS_VIDEO_LOOPS.length);
    for (const loop of PRESS_VIDEO_LOOPS) {
      const expectedSeconds = Number.parseInt(loop.durationLabel, 10);
      const node = videoNodes.find(
        (item) => item['@id'] === `https://studytree.org/press/media#video-${loop.id}`,
      );
      expect(node, `missing VideoObject for ${loop.id}`).toEqual({
        '@type': 'VideoObject',
        '@id': `https://studytree.org/press/media#video-${loop.id}`,
        name: loop.title,
        description: loop.altText,
        thumbnailUrl: [loop.posterUrl],
        contentUrl: loop.url,
        encodingFormat: 'video/mp4',
        duration: `PT${expectedSeconds}S`,
        uploadDate: '2026-12-21T00:00:00Z',
        isAccessibleForFree: true,
        publisher: { '@id': STUDY_TREE_ORG_ID },
      });
      expect(node?.duration).toMatch(/^PT\d+S$/);
      expect(node?.contentUrl.startsWith('https://assets.studytree.org/')).toBe(true);
      expect(node?.thumbnailUrl[0]?.startsWith('https://assets.studytree.org/')).toBe(true);
    }

    const serialized = serializeJsonLd(pressMedia);
    expect(serialized).not.toContain('<');
    expect(JSON.parse(serialized)).toEqual(pressMedia);
  });

  it('builds /press/social JSON-LD graph with press ContactPoint, WebPage, 3-item BreadcrumbList, and ImageObjects for all 5 OG cards and 5 Light/Dark banners', () => {
    const pressSocial = buildPressSocialJsonLd();
    expect(pressSocial['@context']).toBe('https://schema.org');
    expect(pressSocial['@graph']).toHaveLength(
      3 + PRESS_OG_CARDS.length + PRESS_CHANNEL_BANNERS.length * 2,
    );
    expect(pressSocial['@graph'].slice(0, 3).map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'WebPage',
      'BreadcrumbList',
    ]);

    const org = pressSocial['@graph'][0];
    if (org['@type'] === 'EducationalOrganization') {
      expect(org.contactPoint).toEqual([
        {
          '@type': 'ContactPoint',
          contactType: 'press',
          email: PRESS_CONTACT_EMAIL,
        },
      ]);
    }

    const webPage = pressSocial['@graph'][1];
    if (webPage['@type'] === 'WebPage') {
      expect(webPage['@id']).toBe('https://studytree.org/press/social#webpage');
      expect(webPage.name).toBe('Social Cards, OG Images & Channel Banners');
      expect(webPage.url).toBe('https://studytree.org/press/social');
      expect(webPage.publisher).toEqual({ '@id': STUDY_TREE_ORG_ID });
    }

    const breadcrumb = pressSocial['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual([
        'Home',
        'Press & Media Kit',
        'Social, OG & Banners',
      ]);
      expect(breadcrumb.itemListElement.map((item) => item.item)).toEqual([
        'https://studytree.org/',
        'https://studytree.org/press',
        'https://studytree.org/press/social',
      ]);
    }

    const imageNodes = pressSocial['@graph'].filter(
      (node): node is ImageObjectNode => node['@type'] === 'ImageObject',
    );
    expect(imageNodes).toHaveLength(PRESS_OG_CARDS.length + PRESS_CHANNEL_BANNERS.length * 2);

    for (const card of PRESS_OG_CARDS) {
      const expectedWidth = card.id === 'github-social' ? 1280 : 1200;
      const expectedHeight = card.id === 'github-social' ? 640 : 630;
      const node = imageNodes.find(
        (item) => item['@id'] === `https://studytree.org/press/social#image-${card.id}`,
      );
      expect(node, `missing OG ImageObject for ${card.id}`).toEqual({
        '@type': 'ImageObject',
        '@id': `https://studytree.org/press/social#image-${card.id}`,
        name: card.title,
        description: card.altText,
        caption: card.altText,
        contentUrl: card.pngUrl,
        url: card.pngUrl,
        encodingFormat: 'image/png',
        width: expectedWidth,
        height: expectedHeight,
        license: 'https://studytree.org/press',
        acquireLicensePage: 'https://studytree.org/press',
        creditText: 'StudyTree (Quaint Studios LLC)',
        copyrightNotice: 'Copyright Quaint Studios LLC',
        creator: {
          '@type': 'Organization',
          name: 'Quaint Studios LLC',
          url: QUAINT_STUDIOS_URL,
        },
      });
    }

    const expectedBannerDimensions: Record<
      PressChannelBannerId,
      { readonly width: number; readonly height: number }
    > = {
      'banner-x': { width: 1500, height: 500 },
      'banner-linkedin': { width: 2256, height: 382 },
      'banner-youtube': { width: 2560, height: 1440 },
      'banner-discord': { width: 1920, height: 1080 },
      'banner-bluesky': { width: 1500, height: 500 },
    };

    for (const banner of PRESS_CHANNEL_BANNERS) {
      const dims = expectedBannerDimensions[banner.id];
      for (const variant of [
        { suffix: 'light', label: 'Light', url: banner.lightUrl },
        { suffix: 'dark', label: 'Dark', url: banner.darkUrl },
      ] as const) {
        const node = imageNodes.find(
          (item) =>
            item['@id'] ===
            `https://studytree.org/press/social#image-${banner.id}-${variant.suffix}`,
        );
        expect(node, `missing banner ImageObject for ${banner.id}-${variant.suffix}`).toEqual({
          '@type': 'ImageObject',
          '@id': `https://studytree.org/press/social#image-${banner.id}-${variant.suffix}`,
          name: `${banner.title} (${variant.label})`,
          description: banner.altText,
          caption: banner.altText,
          contentUrl: variant.url,
          url: variant.url,
          encodingFormat: 'image/png',
          width: dims.width,
          height: dims.height,
          license: 'https://studytree.org/press',
          acquireLicensePage: 'https://studytree.org/press',
          creditText: 'StudyTree (Quaint Studios LLC)',
          copyrightNotice: 'Copyright Quaint Studios LLC',
          creator: {
            '@type': 'Organization',
            name: 'Quaint Studios LLC',
            url: QUAINT_STUDIOS_URL,
          },
        });
      }
    }

    expect(
      pressSocial['@graph'].some(
        (node) => (node as { readonly '@type': string })['@type'] === 'VideoObject',
      ),
    ).toBe(false);

    const serialized = serializeJsonLd(pressSocial);
    expect(serialized).not.toContain('<');
    expect(JSON.parse(serialized)).toEqual(pressSocial);
  });

  it('escapes HTML script-breakout characters and Unicode line separators in serializeJsonLd', () => {
    const hostilePayload = {
      name: '</script><script>alert(1)</script><!--comment-->',
      note: 'line1\u2028line2\u2029line3',
    };

    const serialized = serializeJsonLd(hostilePayload);
    expect(serialized).not.toContain('<');
    expect(serialized).not.toContain('</script>');
    expect(serialized).not.toContain('\u2028');
    expect(serialized).not.toContain('\u2029');
    expect(serialized).toContain('\\u003c/script>');
    expect(serialized).toContain('\\u2028');
    expect(serialized).toContain('\\u2029');

    expect(JSON.parse(serialized)).toEqual(hostilePayload);
    expect(serializeJsonLd(undefined)).toBe('{}');
  });
});
