import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { LANDING_FAQS, SUBJECTS } from '#lib/domain/curriculum/catalog.ts';
import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
import {
  CC_BY_SA_4_URL,
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  PRESS_CONTACT_EMAIL,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
  STUDY_TREE_WEBSITE_ID,
} from '#lib/domain/seo/structured-data.ts';
import LandingPage from './+page.svelte';
import LearnPage from './learn/+page.svelte';
import SubitizingPage from './learn/math/subitizing/+page.svelte';
import PressPage from './press/+page.svelte';
import SignupPage from './signup/+page.svelte';
import LoginPage from './login/+page.svelte';
import AccountPage from './account/+page.svelte';
import AdminPage from './admin/+page.svelte';

const APP_HTML_SOURCE = readFileSync(new URL('../app.html', import.meta.url), 'utf8');
const SITE_MANIFEST_SOURCE = readFileSync(
  new URL('../../static/site.webmanifest', import.meta.url),
  'utf8',
);

const guestLayoutData = {
  user: null,
  roles: [] as Role[],
  isAdmin: false,
  initialTheme: 'system' as const,
  learnLayout: 'default' as const,
  analyticsAllowedByAccount: true,
};

const adminFixtureData = {
  user: { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@studytree.example' },
  roles: ['learner', 'admin'] as Role[],
  isAdmin: true,
  initialTheme: 'system' as const,
  learnLayout: 'default' as const,
  analyticsAllowedByAccount: true,
  params: {
    tab: 'accounts' as const,
    q: '',
    role: 'all' as const,
    auditRole: 'all' as const,
    action: 'all' as const,
    page: 1,
    pageSize: 10 as const,
  },
  accounts: {
    items: [
      {
        id: 'usr_01j9x7k0000000000000000001',
        name: 'Alex Rivera',
        email: 'alex@studytree.example',
        roles: ['learner', 'admin'] as Role[],
        lastAuditActor: 'System seed',
        lastAuditAt: Date.UTC(2026, 11, 1, 9, 0),
      },
    ],
    totalCount: 1,
    matchingCount: 1,
    page: 1,
    pageSize: 10 as const,
    totalPages: 1,
  },
  audit: {
    items: [],
    totalCount: 1,
    matchingCount: 1,
    page: 1,
    pageSize: 10 as const,
    totalPages: 1,
  },
};

interface JsonLdGraphPayload {
  '@context': string;
  '@graph': Record<string, unknown>[];
}

function extractJsonLdScripts(head: string): string[] {
  return [
    ...head.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
  ].map((match) => match[1]);
}

function parseSingleJsonLdGraph(head: string): JsonLdGraphPayload {
  const scripts = extractJsonLdScripts(head);
  expect(scripts).toHaveLength(1);
  expect(scripts[0]).not.toContain('&quot;');
  const parsed = JSON.parse(scripts[0]) as JsonLdGraphPayload;
  expect(parsed['@context']).toBe('https://schema.org');
  expect(Array.isArray(parsed['@graph'])).toBe(true);
  return parsed;
}

function assertEducationalOrganizationNode(
  graph: Record<string, unknown>[],
  options: { readonly expectPressContact?: boolean } = {},
): void {
  const org = graph.find((node) => node['@type'] === 'EducationalOrganization');
  expect(org).toBeDefined();
  expect(org?.['@id']).toBe(STUDY_TREE_ORG_ID);
  expect(org?.['name']).toBe('StudyTree');
  expect(org?.['email']).toBe(ORGANIZATION_EMAIL);
  expect(org?.['parentOrganization']).toEqual({
    '@type': 'Organization',
    name: 'Quaint Studios LLC',
    url: QUAINT_STUDIOS_URL,
  });
  expect(org?.['sameAs']).toEqual([...ORGANIZATION_SAME_AS]);

  if (options.expectPressContact) {
    expect(org?.['contactPoint']).toEqual([
      {
        '@type': 'ContactPoint',
        contactType: 'press',
        email: PRESS_CONTACT_EMAIL,
      },
    ]);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertUniqueHeadMetadata(
  head: string,
  expected: {
    readonly canonical: string;
    readonly robots: 'index, follow' | 'noindex, follow' | 'noindex, nofollow';
    readonly imageUrl: string;
  },
): void {
  expect([...head.matchAll(/<title\b[^>]*>[\s\S]*?<\/title>/g)]).toHaveLength(1);
  expect([...head.matchAll(/<meta\b[^>]*\bname="description"[^>]*>/g)]).toHaveLength(1);
  expect([...head.matchAll(/<meta\b[^>]*\bname="robots"[^>]*>/g)]).toHaveLength(1);
  expect([...head.matchAll(/<link\b[^>]*\brel="canonical"[^>]*>/g)]).toHaveLength(1);
  expect([...head.matchAll(/<meta\b[^>]*\bproperty="og:image"[^>]*>/g)]).toHaveLength(1);
  expect([...head.matchAll(/<meta\b[^>]*\bname="twitter:image"[^>]*>/g)]).toHaveLength(1);

  expect(head).not.toContain('screenshots/og-image.png');
  expect(head).toMatch(
    new RegExp(`<link\\s+rel="canonical"\\s+href="${escapeRegExp(expected.canonical)}"\\s*/?>`),
  );
  expect(head).toMatch(
    new RegExp(`<meta\\s+name="robots"\\s+content="${escapeRegExp(expected.robots)}"\\s*/?>`),
  );
  expect(head).toMatch(
    new RegExp(
      `<meta\\s+property="og:url"\\s+content="${escapeRegExp(expected.canonical)}"\\s*/?>`,
    ),
  );
  expect(head).toMatch(
    new RegExp(
      `<meta\\s+property="og:image"\\s+content="${escapeRegExp(expected.imageUrl)}"\\s*/?>`,
    ),
  );
  expect(head).toMatch(
    new RegExp(
      `<meta\\s+name="twitter:image"\\s+content="${escapeRegExp(expected.imageUrl)}"\\s*/?>`,
    ),
  );
  expect(head).toMatch(/<meta\s+property="og:image:width"\s+content="1200"\s*\/?>/);
  expect(head).toMatch(/<meta\s+property="og:image:height"\s+content="630"\s*\/?>/);
  expect(head).toMatch(/<meta\s+name="twitter:card"\s+content="summary_large_image"\s*\/?>/);
}

describe('auth and workspace route SSR privacy and UI contracts', () => {
  it('/signup renders zero mention of Admin, Reviewer, or Moderator', () => {
    const { body } = render(SignupPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: null,
      },
    });

    expect(body).toContain('Create your free account');
    expect(body).toContain('auth-divider');
    expect(body).toContain('Optional extra roles');
    expect(body).toContain('Parent');
    expect(body).toContain('Instructor');
    expect(body).not.toMatch(/\bAdmin\b|\bReviewer\b|\bModerator\b/);
  });

  it('/login renders clean sign-in form with no account enumeration hints', () => {
    const { body } = render(LoginPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: {
          formError: 'Invalid email or password. Please try again.',
          values: { email: 'maya@studytree.example', redirectTo: '/learn' },
        },
      },
    });

    expect(body).toContain('Welcome back');
    expect(body).toContain('Invalid email or password. Please try again.');
  });

  it('/account omits elevated admin note from DOM for non-admins and renders it only for admins', () => {
    const learnerRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner', 'parent'],
          isAdmin: false,
          learnLayout: 'default',
          analyticsAllowedByAccount: false,
        },
        form: null,
      },
    });

    expect(learnerRender.body).toContain('Account Settings');
    expect(learnerRender.body).toContain('Always on');
    expect(learnerRender.body).toMatch(/<strong[^>]*>Default:<\/strong>/);
    expect(learnerRender.body).not.toContain('Log Out');
    expect(learnerRender.body).not.toContain('assigned by an administrator');
    expect(learnerRender.body).not.toMatch(/\bAdmin\b|\bReviewer\b|\bModerator\b/);

    const adminRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Alex Rivera', email: 'alex@studytree.example' },
          roles: ['learner', 'admin'],
          isAdmin: true,
          learnLayout: 'compact',
          analyticsAllowedByAccount: true,
        },
        form: null,
      },
    });

    expect(adminRender.body).toContain(
      'Reviewer, Moderator, and Admin roles are assigned by an administrator.',
    );
  });

  it('/admin renders tabbed Accounts & Audit History, custom Select, sticky Pagination, and zero native <select>', () => {
    const { body } = render(AdminPage, {
      props: {
        data: adminFixtureData,
        form: null,
      },
    });

    expect(body).toContain('Role Management');
    expect(body).toContain('Accounts');
    expect(body).toContain('Audit History');
    expect(body).toContain('10 / page');
    expect(body).not.toContain('<select');
  });
});

describe('site-wide SSR SEO, privacy, manifest, and structured data contracts', () => {
  it('src/app.html omits third-party fonts and legacy social tags while linking manifest and icons', () => {
    expect(APP_HTML_SOURCE).not.toContain('screenshots/og-image.png');
    expect(APP_HTML_SOURCE).not.toContain('plausible.quaintstudios.com');
    expect(APP_HTML_SOURCE).not.toContain('fonts.googleapis.com');
    expect(APP_HTML_SOURCE).not.toContain('fonts.gstatic.com');
    expect(APP_HTML_SOURCE).not.toMatch(/<meta\b[^>]*\bproperty="og:/i);
    expect(APP_HTML_SOURCE).not.toMatch(/<meta\b[^>]*\bname="twitter:/i);
    expect(APP_HTML_SOURCE).not.toMatch(/<title\b/i);
    expect(APP_HTML_SOURCE).not.toMatch(/<meta\b[^>]*\bname="description"/i);
    expect(APP_HTML_SOURCE).not.toMatch(/<link\b[^>]*\brel="canonical"/i);

    expect(APP_HTML_SOURCE).toContain('<link rel="manifest" href="/site.webmanifest" />');
    expect(APP_HTML_SOURCE).toContain('rel="apple-touch-icon"');
    expect(APP_HTML_SOURCE).toContain(
      'https://assets.studytree.org/press/brand/studytree-icon-180.png',
    );
  });

  it('static/site.webmanifest is valid JSON with StudyTree identity and R2 PNG icons', () => {
    const manifest = JSON.parse(SITE_MANIFEST_SOURCE) as {
      name: string;
      short_name: string;
      icons: { src: string; sizes: string; type: string }[];
    };

    expect(manifest.name).toBe('StudyTree');
    expect(manifest.short_name).toBe('StudyTree');
    expect(manifest.icons).toEqual(
      expect.arrayContaining([
        {
          src: 'https://assets.studytree.org/press/brand/studytree-icon-192.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'https://assets.studytree.org/press/brand/studytree-icon-512.png',
          sizes: '512x512',
          type: 'image/png',
        },
      ]),
    );
  });

  it('enforces unique head metadata, exact robots directives, and valid JSON-LD across all 8 routes', () => {
    const accountFixtureData = {
      user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
      initialTheme: 'system' as const,
      account: { name: 'Maya Chen', email: 'maya@studytree.example' },
      roles: ['learner'] as Role[],
      isAdmin: false,
      learnLayout: 'default' as const,
      analyticsAllowedByAccount: false,
    };

    const routeRenders = {
      landing: render(LandingPage).head,
      learn: render(LearnPage, {
        props: { data: { ...guestLayoutData, initialLayout: 'default' as const }, form: null },
      }).head,
      subitizing: render(SubitizingPage, { props: { data: guestLayoutData } }).head,
      press: render(PressPage).head,
      login: render(LoginPage, {
        props: { data: { ...guestLayoutData, redirectTo: '/learn' }, form: null },
      }).head,
      signup: render(SignupPage, {
        props: { data: { ...guestLayoutData, redirectTo: '/learn' }, form: null },
      }).head,
      account: render(AccountPage, {
        props: { data: accountFixtureData, form: null },
      }).head,
      admin: render(AdminPage, {
        props: { data: adminFixtureData, form: null },
      }).head,
    };

    assertUniqueHeadMetadata(routeRenders.landing, {
      canonical: 'https://studytree.org/',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.learn, {
      canonical: 'https://studytree.org/learn',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.subitizing, {
      canonical: 'https://studytree.org/learn/math/subitizing',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.press, {
      canonical: 'https://studytree.org/press',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.press.url,
    });
    assertUniqueHeadMetadata(routeRenders.login, {
      canonical: 'https://studytree.org/login',
      robots: 'noindex, follow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.signup, {
      canonical: 'https://studytree.org/signup',
      robots: 'noindex, follow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.account, {
      canonical: 'https://studytree.org/account',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.admin, {
      canonical: 'https://studytree.org/admin',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });

    const landingGraph = parseSingleJsonLdGraph(routeRenders.landing)['@graph'];
    assertEducationalOrganizationNode(landingGraph);
    const websiteNode = landingGraph.find((node) => node['@type'] === 'WebSite');
    const faqNode = landingGraph.find((node) => node['@type'] === 'FAQPage');
    expect(websiteNode?.['@id']).toBe(STUDY_TREE_WEBSITE_ID);
    expect(websiteNode?.['publisher']).toEqual({ '@id': STUDY_TREE_ORG_ID });
    expect((faqNode?.['mainEntity'] as unknown[] | undefined)?.length).toBe(LANDING_FAQS.length);

    const learnGraph = parseSingleJsonLdGraph(routeRenders.learn)['@graph'];
    assertEducationalOrganizationNode(learnGraph);
    const collectionNode = learnGraph.find((node) => node['@type'] === 'CollectionPage');
    const itemList = collectionNode?.['mainEntity'] as
      { '@type': string; numberOfItems: number; itemListElement: unknown[] } | undefined;
    expect(itemList?.['@type']).toBe('ItemList');
    expect(itemList?.numberOfItems).toBe(SUBJECTS.length);
    expect(itemList?.itemListElement).toHaveLength(SUBJECTS.length);

    const subitizingGraph = parseSingleJsonLdGraph(routeRenders.subitizing)['@graph'];
    assertEducationalOrganizationNode(subitizingGraph);
    const learningResource = subitizingGraph.find((node) => node['@type'] === 'LearningResource');
    expect(learningResource?.['name']).toBe('Subitizing');
    expect(learningResource?.['isAccessibleForFree']).toBe(true);
    expect(learningResource?.['license']).toBe(CC_BY_SA_4_URL);
    expect(learningResource?.['provider']).toEqual({ '@id': STUDY_TREE_ORG_ID });

    const pressGraph = parseSingleJsonLdGraph(routeRenders.press)['@graph'];
    assertEducationalOrganizationNode(pressGraph, { expectPressContact: true });
    const pressWebPage = pressGraph.find((node) => node['@type'] === 'WebPage');
    expect(pressWebPage?.['url']).toBe('https://studytree.org/press');

    expect(extractJsonLdScripts(routeRenders.login)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.signup)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.account)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.admin)).toHaveLength(0);
  });
});
