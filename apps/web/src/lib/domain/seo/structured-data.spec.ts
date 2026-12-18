import { describe, expect, it } from 'vitest';
import {
  LANDING_FAQS,
  MATH_CURRICULUM_LESSONS,
  SUBJECTS,
  SUBITIZING_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/catalog.ts';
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
  buildMathCourseJsonLd,
  buildMathLessonJsonLd,
  buildMathSubjectJsonLd,
  buildOrganizationNode,
  buildPressJsonLd,
  buildSubitizingJsonLd,
  buildWebSiteNode,
  serializeJsonLd,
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

  it('builds /learn JSON-LD graph with CollectionPage ItemList and BreadcrumbList', () => {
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
        url: 'https://studytree.org/learn',
      });
      expect(collection.mainEntity.itemListElement[1]?.url).toBeUndefined();
    }

    const breadcrumb = learn['@graph'][2];
    expect(breadcrumb['@type']).toBe('BreadcrumbList');
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual(['Home', 'Learn']);
    }
  });

  it('builds /learn/math JSON-LD graph with CollectionPage ItemList and BreadcrumbList', () => {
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
      expect(collection.mainEntity.itemListElement[1]?.url).toBe(
        'https://studytree.org/learn/math/counting-cardinality',
      );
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

  it('builds /learn/math/subitizing JSON-LD graph with LearningResource, BreadcrumbList, and FAQPage', () => {
    const subitizing = buildSubitizingJsonLd();
    expect(subitizing['@context']).toBe('https://schema.org');
    expect(subitizing['@graph'].map((node) => node['@type'])).toEqual([
      'EducationalOrganization',
      'LearningResource',
      'BreadcrumbList',
      'FAQPage',
    ]);

    const resource = subitizing['@graph'][1];
    expect(resource['@type']).toBe('LearningResource');
    if (resource['@type'] === 'LearningResource') {
      expect(resource.name).toBe('Subitizing');
      expect(resource.url).toBe('https://studytree.org/learn/math/subitizing');
      expect(resource.educationalLevel).toBe('Pre-K to Grade 1');
      expect(resource.about).toBe('Mathematics');
      expect(resource.teaches.length).toBeGreaterThanOrEqual(3);
      expect(resource.interactivityType).toBe('active');
      expect(resource.learningResourceType).toBe('interactive exercise');
      expect(resource.isAccessibleForFree).toBe(true);
      expect(resource.license).toBe(CC_BY_SA_4_URL);
      expect(resource.inLanguage).toBe('en');
      expect(resource.provider).toEqual({ '@id': STUDY_TREE_ORG_ID });
    }

    const breadcrumb = subitizing['@graph'][2];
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

    const faqPage = subitizing['@graph'][3];
    expect(faqPage['@type']).toBe('FAQPage');
    if (faqPage['@type'] === 'FAQPage') {
      expect(faqPage.mainEntity).toHaveLength(SUBITIZING_OVERVIEW_CONTENT.faqs.length);
      expect(faqPage.mainEntity).toHaveLength(4);
      expect(faqPage.mainEntity[0]?.name).toBe(SUBITIZING_OVERVIEW_CONTENT.faqs[0]?.question);
    }
  });

  it('builds Course Hub JSON-LD graph with Course, hasPart, and 4-level BreadcrumbList', () => {
    const courseGraph = buildMathCourseJsonLd({
      slug: 'subitizing',
      title: 'Subitizing',
      description: 'Recognize small quantities of 1 to 8 at a glance.',
      educationalLevel: 'Pre-K to Grade 1',
      lessons: [
        {
          title: 'Flash & Five-Frames (1 to 8)',
          description: 'Eight untimed interactive rounds.',
          overviewHref: '/learn/math/subitizing/flash-and-five-frames',
        },
        {
          title: 'Scattered vs. dice patterns (1 to 4)',
          description: 'Planned lesson.',
          overviewHref: null,
        },
        {
          title: 'Practice guard check',
          description: 'Must never emit practice URL.',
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
      expect(courseNode.educationalLevel).toBe('Pre-K to Grade 1');
      expect(courseNode.about).toBe('Mathematics');
      expect(courseNode.isAccessibleForFree).toBe(true);
      expect(courseNode.license).toBe(CC_BY_SA_4_URL);
      expect(courseNode.inLanguage).toBe('en');
      expect(courseNode.provider).toEqual({ '@id': STUDY_TREE_ORG_ID });
      expect(courseNode.hasPart).toEqual([
        {
          '@type': 'LearningResource',
          name: 'Flash & Five-Frames (1 to 8)',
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

  it('builds Lesson Overview JSON-LD graph with LearningResource, 5-level BreadcrumbList, and optional FAQPage', () => {
    const lessonGraph = buildMathLessonJsonLd({
      courseSlug: 'subitizing',
      courseTitle: 'Subitizing',
      lessonSlug: 'flash-and-five-frames',
      title: 'Flash & Five-Frames (1 to 8)',
      description: SUBITIZING_OVERVIEW_CONTENT.seoDescription,
      educationalLevel: 'Pre-K to Grade 1',
      teaches: ['Perceptual subitizing (1 to 4)', 'Five-frames and ten-frames'],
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
      expect(resource.name).toBe('Flash & Five-Frames (1 to 8)');
      expect(resource.url).toBe(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames',
      );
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
        'Flash & Five-Frames (1 to 8)',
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

  it('builds /press JSON-LD graph with press ContactPoint, WebPage, and BreadcrumbList', () => {
    const press = buildPressJsonLd();
    expect(press['@context']).toBe('https://schema.org');
    expect(press['@graph'].map((node) => node['@type'])).toEqual([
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
      expect(webPage.url).toBe('https://studytree.org/press');
      expect(webPage.publisher).toEqual({ '@id': STUDY_TREE_ORG_ID });
    }

    const breadcrumb = press['@graph'][2];
    if (breadcrumb['@type'] === 'BreadcrumbList') {
      expect(breadcrumb.itemListElement.map((item) => item.name)).toEqual(['Home', 'Press']);
    }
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
