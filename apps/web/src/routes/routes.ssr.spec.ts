import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  LANDING_FAQS,
  SUBJECTS,
  SUBITIZING_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/catalog.ts';
import { MATH_COURSES } from '#lib/domain/curriculum/math-courses.ts';
import {
  isMathCourseIndexable,
  loadMathCourseManifest,
  type CurriculumCourseManifest,
} from '#lib/domain/curriculum/math-manifests.ts';
import { FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST } from '#lib/domain/curriculum/manifests/fractions-decimals-percentages.ts';
import { SUBITIZING_MANIFEST } from '#lib/domain/curriculum/manifests/subitizing.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  EMPTY_PARENTAL_CONSENT_SUMMARY,
  MAX_CHILD_PROFILES,
  type ActiveLearnerContext,
  type ChildProfileSummary,
} from '#lib/domain/family/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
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
import MathSubjectPage from './learn/math/+page.svelte';
import MathCoursePage from './learn/math/[course]/+page.svelte';
import MathLessonPage from './learn/math/[course]/[lesson]/+page.svelte';
import MathPracticePage from './learn/math/[course]/[lesson]/practice/+page.svelte';
import PressPage from './press/+page.svelte';
import PressSocialPage from './press/social/+page.svelte';
import PrivacyPage from './privacy/+page.svelte';
import TermsPage from './terms/+page.svelte';
import SignupPage from './signup/+page.svelte';
import LoginPage from './login/+page.svelte';
import AccountPage from './account/+page.svelte';
import AdminPage from './admin/+page.svelte';
import AdminFeedbackPage from './admin/feedback/+page.svelte';
import FamilyPage from './family/+page.svelte';
import FamilyConsentPage from './family/consent/+page.svelte';
import FeedbackPage from './feedback/+page.svelte';
import FeedbackUnsubscribePage from './feedback/unsubscribe/+page.svelte';
import ForgotPasswordPage from './forgot-password/+page.svelte';
import ResetPasswordPage from './reset-password/+page.svelte';
import VerifyEmailPage from './verify-email/+page.svelte';
import Footer from '#lib/components/organisms/Footer.svelte';

const APP_HTML_SOURCE = readFileSync(new URL('../app.html', import.meta.url), 'utf8');
const SITE_MANIFEST_SOURCE = readFileSync(
  new URL('../../static/site.webmanifest', import.meta.url),
  'utf8',
);
const ROBOTS_TXT_SOURCE = readFileSync(new URL('../../static/robots.txt', import.meta.url), 'utf8');
const PRIVACY_PAGE_SOURCE = readFileSync(
  new URL('./privacy/+page.svelte', import.meta.url),
  'utf8',
);
const TERMS_PAGE_SOURCE = readFileSync(new URL('./terms/+page.svelte', import.meta.url), 'utf8');
const FEEDBACK_PAGE_SOURCE = readFileSync(
  new URL('./feedback/+page.svelte', import.meta.url),
  'utf8',
);
const ADMIN_FEEDBACK_PAGE_SOURCE = readFileSync(
  new URL('./admin/feedback/+page.svelte', import.meta.url),
  'utf8',
);

const selfActiveLearner: ActiveLearnerContext = {
  mode: 'self',
  profileId: DEFAULT_PROGRESS_PROFILE_ID,
  child: null,
};

const baseFamilyLayoutFields = {
  activeLearner: selfActiveLearner,
  canAccessFamily: false,
  canAccessFeedback: false,
  familySettings: DEFAULT_FAMILY_SETTINGS,
  childProfiles: [] as ChildProfileSummary[],
};

const guestLayoutData = {
  user: null,
  roles: [] as Role[],
  isAdmin: false,
  initialTheme: 'system' as const,
  learnLayout: 'default' as const,
  analyticsAllowedByAccount: true,
  ...baseFamilyLayoutFields,
};

const adminFixtureData = {
  user: { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@studytree.example' },
  roles: ['learner', 'admin'] as Role[],
  isAdmin: true,
  initialTheme: 'system' as const,
  learnLayout: 'default' as const,
  analyticsAllowedByAccount: true,
  ...baseFamilyLayoutFields,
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
  it('/signup enforces age-gated role visibility, hides personal inputs for under_13, and omits elevated role or internal jargon', () => {
    const initial = render(SignupPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: null,
      },
    });

    expect(initial.body).toContain('Create your free account');
    expect(initial.body).toContain('Under 13');
    expect(initial.body).toContain('13 to 17');
    expect(initial.body).toContain('18 or older');
    expect(initial.body).toContain('id="signup-terms-accepted"');
    expect(initial.body).toContain('name="termsAccepted"');
    expect(initial.body).toContain('href="/terms"');
    expect(initial.body).toContain('href="/privacy"');
    expect(initial.body).not.toContain('Optional extra roles');
    expect(initial.body).not.toContain('guardianConfirmed');
    expect(initial.body).not.toMatch(/\bAdmin\b|\bReviewer\b|\bModerator\b/);

    const under13 = render(SignupPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: {
          errors: {
            ageBand:
              'Learners under 13 can practice all lessons free without an account. Parents and guardians can create an adult account instead.',
          },
          formError: undefined,
          values: {
            displayName: '',
            email: '',
            ageBand: 'under_13',
            guardianConfirmed: false,
            termsAccepted: false,
            parent: false,
            instructor: false,
            redirectTo: '/learn',
          },
        },
      },
    });

    expect(under13.body).toContain('Practice free without an account');
    expect(under13.body).toContain('Start practicing as a guest');
    expect(under13.body).toContain('set up a child learning profile in Family Settings.');
    expect(under13.body).not.toContain('name="displayName"');
    expect(under13.body).not.toContain('name="email"');
    expect(under13.body).not.toContain('name="password"');
    expect(under13.body).not.toContain('name="termsAccepted"');
    expect(under13.body).not.toContain('Create Account');
    expect(under13.body).not.toContain('Optional extra roles');

    const teen = render(SignupPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: {
          errors: {
            termsAccepted:
              'Please agree to the Terms of Service and acknowledge the Privacy Policy to create an account.',
          },
          formError: undefined,
          values: {
            displayName: 'Jordan',
            email: 'jordan@studytree.example',
            ageBand: '13_to_17',
            guardianConfirmed: false,
            termsAccepted: false,
            parent: false,
            instructor: false,
            redirectTo: '/learn',
          },
        },
      },
    });

    expect(teen.body).toContain('Teen accounts keep analytics off automatically');
    expect(teen.body).toContain('name="displayName"');
    expect(teen.body).toContain('name="termsAccepted"');
    expect(teen.body).toContain('please review these with a parent or guardian');
    expect(teen.body).toContain('id="signup-terms-error"');
    expect(teen.body).not.toContain('Optional extra roles');

    const adult = render(SignupPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: {
          errors: {},
          formError: undefined,
          values: {
            displayName: 'Maya Chen',
            email: 'maya@studytree.example',
            ageBand: '18_plus',
            guardianConfirmed: false,
            termsAccepted: true,
            parent: true,
            instructor: false,
            redirectTo: '/learn',
          },
        },
      },
    });

    expect(adult.body).toContain('auth-divider');
    expect(adult.body).toContain('Optional extra roles');
    expect(adult.body).toContain('Parent');
    expect(adult.body).toContain('Instructor');
    expect(adult.body).toContain(
      'Opt in early for upcoming educator tools for classrooms and study groups (in development).',
    );
    expect(adult.body).not.toMatch(/\bAdmin\b|\bReviewer\b|\bModerator\b/);
  });

  it('/login renders clean sign-in form with no account enumeration hints, reset banner, and support links', () => {
    const { body } = render(LoginPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn', passwordReset: true },
        form: {
          formError: 'Invalid email or password. Please try again.',
          values: { email: 'maya@studytree.example', redirectTo: '/learn' },
        },
      },
    });

    expect(body).toContain('Welcome back');
    expect(body).toContain('Invalid email or password. Please try again.');
    expect(body).not.toContain('Your password has been reset.');
    expect(body).toContain('Forgot password?');
    expect(body).toContain('href="/forgot-password"');
    expect(body).toContain('Need help with your account?');
    expect(body).toMatch(/Need help with your account\?<br\s*\/?>\s*Email/);
    expect(body).toContain('mailto:contact@studytree.org');
    expect(body).toContain('mailto:privacy@studytree.org');

    const rateLimitedLogin = render(LoginPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn', passwordReset: false },
        form: {
          formError: 'Too many sign-in attempts. Please wait a few minutes and try again.',
          values: { email: 'maya@studytree.example', redirectTo: '/learn' },
        },
      },
    });
    expect(rateLimitedLogin.body).toContain(
      'Too many sign-in attempts. Please wait a few minutes and try again.',
    );

    const resetSuccess = render(LoginPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn', passwordReset: true },
        form: null,
      },
    });
    expect(resetSuccess.body).toContain(
      'Your password has been reset. You can sign in with your new password.',
    );
  });

  it('/forgot-password, /reset-password, and /verify-email render safe recovery states without reflecting tokens into head metadata', () => {
    const forgotInitial = render(ForgotPasswordPage, {
      props: {
        form: null,
      },
    });
    expect(forgotInitial.body).toContain('Reset your password');
    expect(forgotInitial.body).toContain('Send Reset Link');
    expect(forgotInitial.body).toContain('href="/login"');

    const forgotSubmitted = render(ForgotPasswordPage, {
      props: {
        form: {
          submitted: true,
          message: 'If an account exists for that email, we sent a password reset link.',
        },
      },
    });
    expect(forgotSubmitted.body).toContain(
      'If an account exists for that email, we sent a password reset link.',
    );

    const forgotRateLimited = render(ForgotPasswordPage, {
      props: {
        form: {
          formError: 'Too many requests. Please wait a few minutes and try again.',
          email: 'maya@studytree.example',
        },
      },
    });
    expect(forgotRateLimited.body).toContain(
      'Too many requests. Please wait a few minutes and try again.',
    );
    expect(forgotRateLimited.body).toContain('value="maya@studytree.example"');

    const secretResetToken = 'tok_sensitive_reset_value_999';
    const resetWithToken = render(ResetPasswordPage, {
      props: {
        data: { ...guestLayoutData, hasToken: true, token: secretResetToken },
        form: null,
      },
    });
    expect(resetWithToken.body).toContain('Choose a new password');
    expect(resetWithToken.body).toContain('name="password"');
    expect(resetWithToken.body).toContain('name="confirmPassword"');
    expect(resetWithToken.body).toContain('name="token"');
    expect(resetWithToken.head).not.toContain(secretResetToken);

    const resetMissingToken = render(ResetPasswordPage, {
      props: {
        data: { ...guestLayoutData, hasToken: false, token: '' },
        form: null,
      },
    });
    expect(resetMissingToken.body).toContain('This password reset link is missing or invalid.');
    expect(resetMissingToken.body).not.toContain('name="password"');
    expect(resetMissingToken.body).toContain('Request a new reset link');

    const secretVerifyToken = 'tok_sensitive_verify_value_888';
    const verifyWithToken = render(VerifyEmailPage, {
      props: {
        data: {
          ...guestLayoutData,
          hasToken: true,
          token: secretVerifyToken,
          alreadyVerified: false,
        },
        form: null,
      },
    });
    expect(verifyWithToken.body).toContain('Confirm Email Address');
    expect(verifyWithToken.body).toContain('method="POST"');
    expect(verifyWithToken.head).not.toContain(secretVerifyToken);

    const verifyMissing = render(VerifyEmailPage, {
      props: {
        data: { ...guestLayoutData, hasToken: false, token: '', alreadyVerified: false },
        form: null,
      },
    });
    expect(verifyMissing.body).toContain('This verification link is missing or invalid.');
    expect(verifyMissing.body).not.toContain('Confirm Email Address');

    const verifyConfirmed = render(VerifyEmailPage, {
      props: {
        data: { ...guestLayoutData, hasToken: false, token: '', alreadyVerified: false },
        form: { verified: true },
      },
    });
    expect(verifyConfirmed.body).toContain('Email verified');
    expect(verifyConfirmed.body).toContain('Your email address is verified.');
  });

  it('/account omits elevated admin note for non-admins and renders all four protection tiers accurately', () => {
    const adultLearnerRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner', 'parent'],
          isAdmin: false,
          learnLayout: 'default',
          ageBand: '18_plus',
          isAdult: true,
          analyticsAllowedByAccount: true,
          ...baseFamilyLayoutFields,
          canAccessFamily: true,
          familySummary: {
            consentStatus: 'active',
            childCount: 2,
            maxChildren: MAX_CHILD_PROFILES,
            childExitLock: 'password',
            allowSiblingSwitch: false,
            emailVerified: true,
          },
        },
        form: null,
      },
    });

    expect(adultLearnerRender.body).toContain('Account Settings');
    expect(adultLearnerRender.body).toContain('Family &amp; Child Profiles');
    expect(adultLearnerRender.body).toContain('Consent active | 2 of 6');
    expect(adultLearnerRender.body).toContain('href="/family"');
    expect(adultLearnerRender.body).toContain('Manage Family');
    expect(adultLearnerRender.body).toContain('Email verification');
    expect(adultLearnerRender.body).toContain('Not verified yet');
    expect(adultLearnerRender.body).toContain('action="?/resendVerification"');
    expect(adultLearnerRender.body).toContain('Resend verification email');
    expect(adultLearnerRender.body).toContain('Always on');
    expect(adultLearnerRender.body).toContain('Save Role Settings');
    expect(adultLearnerRender.body).toContain('Adult account (18 and older)');
    expect(adultLearnerRender.body).toContain('mailto:privacy@studytree.org');
    expect(adultLearnerRender.body).toContain('Your data &amp; account');
    expect(adultLearnerRender.body).toContain('feedback threads and messages');
    expect(adultLearnerRender.body).toContain('href="/account/export"');
    expect(adultLearnerRender.body).toContain('download="studytree-account-export.json"');
    expect(adultLearnerRender.body).toContain('data-sveltekit-reload');
    expect(adultLearnerRender.body).toContain('Delete account');
    expect(adultLearnerRender.body).not.toContain('action="?/deleteAccount"');
    expect(adultLearnerRender.body).toMatch(/<strong[^>]*>Default:<\/strong>/);
    expect(adultLearnerRender.body).not.toContain('Log Out');
    expect(adultLearnerRender.body).not.toContain('assigned by an administrator');
    expect(adultLearnerRender.body).not.toMatch(/\bAdmin\b|\bReviewer\b|\bModerator\b/);
    expect(adultLearnerRender.body).not.toMatch(/\b18_plus\b|\b13_to_17\b|\bunder_13\b/);

    const deleteErrorRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'],
          isAdmin: false,
          learnLayout: 'default',
          ageBand: '18_plus',
          isAdult: true,
          analyticsAllowedByAccount: true,
          ...baseFamilyLayoutFields,
          familySummary: null,
          lastSignInAt: '2026-12-12T10:00:00.000Z',
        },
        form: {
          deleteError: 'Incorrect password. Your account was not deleted.',
        },
      },
    });

    const normalizedDeleteErrorBody = deleteErrorRender.body.replace(/\s+/g, ' ');
    expect(deleteErrorRender.body).toContain('action="?/deleteAccount"');
    expect(normalizedDeleteErrorBody).toContain('feedback threads');
    expect(normalizedDeleteErrorBody).toContain('any child profiles');
    expect(deleteErrorRender.body).toContain('name="password"');
    expect(deleteErrorRender.body).toContain('autocomplete="current-password"');
    expect(deleteErrorRender.body).toContain('Permanently Delete Account');
    expect(deleteErrorRender.body).toContain('Incorrect password. Your account was not deleted.');

    const minorTiers: readonly {
      ageBand: '13_to_17' | 'under_13' | null;
      expectedLabel: string;
    }[] = [
      {
        ageBand: '13_to_17',
        expectedLabel: 'Teen account (ages 13 to 17, analytics disabled)',
      },
      {
        ageBand: 'under_13',
        expectedLabel: 'Youth protection active (analytics disabled)',
      },
      {
        ageBand: null,
        expectedLabel: 'Protection status pending (analytics disabled)',
      },
    ];

    for (const tier of minorTiers) {
      const rendered = render(AccountPage, {
        props: {
          data: {
            user: { id: 'usr_minor', name: 'Jordan Lee', email: 'jordan@studytree.example' },
            initialTheme: 'system',
            account: { name: 'Jordan Lee', email: 'jordan@studytree.example' },
            roles: ['learner'],
            isAdmin: false,
            learnLayout: 'default',
            ageBand: tier.ageBand,
            isAdult: false,
            analyticsAllowedByAccount: false,
            ...baseFamilyLayoutFields,
            familySummary: null,
          },
          form: null,
        },
      });

      expect(rendered.body).toContain(tier.expectedLabel);
      expect(rendered.body).toContain(
        'Parent and Instructor roles are available only for adult accounts (18 and older).',
      );
      expect(rendered.body).not.toContain('Save Role Settings');
      expect(rendered.body).not.toContain('action="?/updateRoles"');
    }

    const adminRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Alex Rivera', email: 'alex@studytree.example' },
          roles: ['learner', 'admin'],
          isAdmin: true,
          learnLayout: 'compact',
          ageBand: '18_plus',
          isAdult: true,
          analyticsAllowedByAccount: true,
          ...baseFamilyLayoutFields,
          familySummary: null,
        },
        form: null,
      },
    });

    expect(adminRender.body).toContain(
      'Reviewer, Moderator, and Admin roles are assigned by an administrator.',
    );
    expect(adminRender.body).not.toContain('Manage Family');

    const verifiedRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_verified', name: 'Maya Verified', email: 'maya@studytree.example' },
          initialTheme: 'system',
          account: {
            name: 'Maya Verified',
            email: 'maya@studytree.example',
            emailVerified: true,
          },
          roles: ['learner'],
          isAdmin: false,
          learnLayout: 'default',
          ageBand: '18_plus',
          isAdult: true,
          analyticsAllowedByAccount: true,
          ...baseFamilyLayoutFields,
          familySummary: null,
        },
        form: null,
      },
    });
    expect(verifiedRender.body).toContain('Verified');
    expect(verifiedRender.body).not.toContain('Not verified yet');
    expect(verifiedRender.body).not.toContain('action="?/resendVerification"');

    const accountRateLimitedRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Maya Chen', email: 'maya@studytree.example', emailVerified: false },
          roles: ['learner'],
          isAdmin: false,
          learnLayout: 'default',
          ageBand: '18_plus',
          isAdult: true,
          analyticsAllowedByAccount: true,
          ...baseFamilyLayoutFields,
          familySummary: null,
        },
        form: {
          layoutError:
            'Too many layout changes in a short time. Please wait a few minutes and try again.',
        },
      },
    });
    expect(accountRateLimitedRender.body).toContain(
      'Too many layout changes in a short time. Please wait a few minutes and try again.',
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
    expect(body).toContain('Feedback');
    expect(body).toContain('href="/admin/feedback"');
    expect(body).toContain('10 / page');
    expect(body).not.toContain('<select');
  });

  it('/feedback, /feedback/unsubscribe, and /admin/feedback render plain-text safe UI without @html or leaked tokens', () => {
    const under18Render = render(FeedbackPage, {
      props: {
        data: {
          ...guestLayoutData,
          user: { id: 'usr_teen', name: 'Sam Teen', email: 'sam@studytree.example' },
          roles: ['learner'] as Role[],
          accessStatus: 'under_18' as const,
          emailVerified: true,
          accountEmail: '',
          threads: [],
          activeThread: null,
          openThreadCount: 0,
          maxOpenThreads: 3,
          maxMessagesPerThread: 50,
        },
        form: null,
      },
    });
    expect(under18Render.body).toContain('Available for adult accounts (18+)');
    expect(under18Render.body).toContain(
      'Direct feedback notes are available to parents, instructors, and learners 18 and older.',
    );
    expect(under18Render.body).toContain('Back to Learn');
    expect(under18Render.body).not.toContain('Send a new note');

    const adultThreadRender = render(FeedbackPage, {
      props: {
        data: {
          ...guestLayoutData,
          user: { id: 'usr_adult', name: 'Alex Rivera', email: 'alex@studytree.example' },
          roles: ['learner', 'parent'] as Role[],
          canAccessFeedback: true,
          accessStatus: 'allowed' as const,
          emailVerified: false,
          accountEmail: 'alex@studytree.example',
          threads: [
            {
              id: 'fbt_01jfeedbackdemo000000000001',
              topic: 'curriculum' as const,
              status: 'open' as const,
              notifyByEmail: false,
              notifyOptInAt: null,
              messageCount: 1,
              lastMessageAt: '2026-12-16T10:00:00.000Z',
              lastSenderRole: 'user' as const,
              hasUnreadReply: false,
              closedAt: null,
              createdAt: '2026-12-16T10:00:00.000Z',
              updatedAt: '2026-12-16T10:00:00.000Z',
            },
          ],
          activeThread: {
            id: 'fbt_01jfeedbackdemo000000000001',
            topic: 'curriculum' as const,
            status: 'open' as const,
            notifyByEmail: false,
            notifyOptInAt: null,
            messageCount: 1,
            lastMessageAt: '2026-12-16T10:00:00.000Z',
            lastSenderRole: 'user' as const,
            hasUnreadReply: false,
            closedAt: null,
            createdAt: '2026-12-16T10:00:00.000Z',
            updatedAt: '2026-12-16T10:00:00.000Z',
            messages: [
              {
                id: 'fbm_01jfeedbackdemo000000000001',
                threadId: 'fbt_01jfeedbackdemo000000000001',
                senderRole: 'user' as const,
                senderLabel: 'You' as const,
                body: '<script>alert(1)</script> Loved Subitizing!',
                redacted: false,
                createdAt: '2026-12-16T10:00:00.000Z',
              },
            ],
          },
          openThreadCount: 1,
          maxOpenThreads: 3,
          maxMessagesPerThread: 50,
        },
        form: null,
      },
    });
    expect(adultThreadRender.body).toContain('Feedback &amp; direct notes');
    expect(adultThreadRender.body).toContain(
      'Our founder Kris and the StudyTree team read every note and reply when we can.',
    );
    expect(adultThreadRender.body).toContain('&lt;script>alert(1)&lt;/script>');
    expect(adultThreadRender.body).not.toContain('<script>alert(1)</script>');
    expect(adultThreadRender.head).toContain(
      'Private direct feedback inbox for adult StudyTree accounts (18+).',
    );
    expect(adultThreadRender.head).not.toContain('verified adult StudyTree accounts');
    expect(FEEDBACK_PAGE_SOURCE).not.toContain('{@html');
    assertUniqueHeadMetadata(adultThreadRender.head, {
      canonical: 'https://studytree.org/feedback',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });

    const secretUnsubToken = 'v1.sensitive_unsub_token_payload.abcdef';
    const unsubRender = render(FeedbackUnsubscribePage, {
      props: {
        data: {
          ...guestLayoutData,
          status: 'ready' as const,
          token: secretUnsubToken,
        },
        form: null,
      },
    });
    expect(unsubRender.body).toContain('Turn off feedback email notifications?');
    expect(unsubRender.body).toContain('method="POST"');
    expect(unsubRender.body).toContain('name="token"');
    expect(unsubRender.head).not.toContain(secretUnsubToken);
    assertUniqueHeadMetadata(unsubRender.head, {
      canonical: 'https://studytree.org/feedback/unsubscribe',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });

    const adminFbRender = render(AdminFeedbackPage, {
      props: {
        data: {
          ...guestLayoutData,
          user: { id: 'usr_admin', name: 'Kris Admin', email: 'kris@studytree.org' },
          roles: ['learner', 'admin'] as Role[],
          isAdmin: true,
          canAccessFeedback: true,
          filter: 'needs_reply' as const,
          counts: { needsReply: 1, open: 1, closed: 0, preserved: 0, total: 1 },
          queue: [
            {
              id: 'fbt_01jfeedbackdemo000000000001',
              userId: 'usr_adult',
              userName: 'Alex Rivera',
              userEmail: 'alex@studytree.example',
              userEmailVerified: true,
              userRoles: ['learner', 'parent'] as Role[],
              topic: 'curriculum' as const,
              status: 'open' as const,
              notifyByEmail: true,
              notifyOptInAt: '2026-12-16T10:00:00.000Z',
              preserved: false,
              messageCount: 1,
              lastMessageAt: '2026-12-16T10:00:00.000Z',
              lastSenderRole: 'user' as const,
              needsReply: true,
              unreadByAdmin: true,
              closedAt: null,
              createdAt: '2026-12-16T10:00:00.000Z',
              updatedAt: '2026-12-16T10:00:00.000Z',
            },
          ],
          selectedThread: {
            id: 'fbt_01jfeedbackdemo000000000001',
            userId: 'usr_adult',
            userName: 'Alex Rivera',
            userEmail: 'alex@studytree.example',
            userEmailVerified: true,
            userRoles: ['learner', 'parent'] as Role[],
            topic: 'curriculum' as const,
            status: 'open' as const,
            notifyByEmail: true,
            notifyOptInAt: '2026-12-16T10:00:00.000Z',
            preserved: false,
            messageCount: 1,
            lastMessageAt: '2026-12-16T10:00:00.000Z',
            lastSenderRole: 'user' as const,
            needsReply: true,
            unreadByAdmin: false,
            closedAt: null,
            createdAt: '2026-12-16T10:00:00.000Z',
            updatedAt: '2026-12-16T10:00:00.000Z',
            messages: [
              {
                id: 'fbm_01jfeedbackdemo000000000001',
                threadId: 'fbt_01jfeedbackdemo000000000001',
                senderRole: 'user' as const,
                senderUserId: 'usr_adult',
                body: 'Great Stage 1 math work!',
                redactedAt: null,
                createdAt: '2026-12-16T10:00:00.000Z',
              },
            ],
          },
        },
        form: null,
      },
    });
    expect(adminFbRender.body).toContain('Retention schedule: 365-day inactivity auto-purge');
    expect(adminFbRender.body).not.toContain('setAutoPurge');
    expect(adminFbRender.body).not.toContain('Save all');
    expect(adminFbRender.body).toContain('Export log (.json)');
    expect(adminFbRender.body).toContain('href="/admin/feedback/export"');
    expect(adminFbRender.body).toContain('Purge PII');
    expect(ADMIN_FEEDBACK_PAGE_SOURCE).not.toContain('{@html');
    assertUniqueHeadMetadata(adminFbRender.head, {
      canonical: 'https://studytree.org/admin/feedback',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });
  });

  it('/family and /family/consent render Direct Notice, active dashboard with preset badges, and token-safe confirmation', () => {
    const parentBase = {
      user: { id: 'usr_parent', name: 'Jordan Parent', email: 'parent@studytree.example' },
      roles: ['learner', 'parent'] as Role[],
      isAdmin: false,
      initialTheme: 'system' as const,
      learnLayout: 'default' as const,
      analyticsAllowedByAccount: true,
      activeLearner: selfActiveLearner,
      canAccessFamily: true,
      canAccessFeedback: true,
      familySettings: DEFAULT_FAMILY_SETTINGS,
      childProfiles: [] as ChildProfileSummary[],
    };

    const directNotice = render(FamilyPage, {
      props: {
        data: {
          ...parentBase,
          emailVerified: true,
          parentEmail: 'parent@studytree.example',
          consent: EMPTY_PARENTAL_CONSENT_SUMMARY,
          children: [],
          maxChildren: MAX_CHILD_PROFILES,
          consentConfirmedBanner: false,
        },
        form: null,
      },
    });
    const normalizedNotice = directNotice.body.replace(/\s+/g, ' ');
    expect(normalizedNotice).toContain('Parental Consent Notice');
    expect(normalizedNotice).toContain('COPPA Direct Notice');
    expect(directNotice.body).toContain('href="/privacy"');
    expect(normalizedNotice).toContain(
      '5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States',
    );
    expect(normalizedNotice).toContain('verification link');
    expect(normalizedNotice).toContain('valid for 72 hours');
    expect(normalizedNotice).toContain('within 96 hours');
    expect(normalizedNotice).toContain('12 to 36 hours');
    expect(normalizedNotice.toLowerCase()).not.toContain('one-click');
    expect(normalizedNotice).toContain('+1 (813) 773-3339');
    expect(directNotice.body).toContain('href="tel:+18137733339"');
    expect(directNotice.body).not.toContain('<code>/family</code>');
    expect(directNotice.body).not.toContain('<code>+1 (813) 773-3339</code>');
    expect(normalizedNotice).toContain('privacy@studytree.org');
    expect(directNotice.body).toContain('action="?/requestConsent"');

    const activeDashboard = render(FamilyPage, {
      props: {
        data: {
          ...parentBase,
          emailVerified: true,
          parentEmail: 'parent@studytree.example',
          consent: {
            status: 'active',
            noticeVersion: '2026-04-v1',
            requestedAt: '2026-12-14T08:00:00.000Z',
            expiresAt: null,
            confirmedAt: '2026-12-14T08:05:00.000Z',
            followUpSentAt: null,
          },
          children: [
            {
              id: 'chd_0123456789abcdef0123456789abcdef',
              nickname: 'Mia',
              avatarIcon: 'sprout',
              avatarColor: 'sage',
              ageBand: 'under_13',
              createdAt: '2026-12-14T08:10:00.000Z',
              updatedAt: '2026-12-14T08:10:00.000Z',
              lessonProgressById: {
                'math-s1-01-subitizing': {
                  profileId: 'chd_0123456789abcdef0123456789abcdef',
                  lessonId: 'math-s1-01-subitizing',
                  status: 'mastered',
                  sessionsCompleted: 2,
                  bestTier: 'strong',
                  lastTier: 'strong',
                  lastMode: 'flash',
                  lastCompletedAt: '2026-12-14T09:00:00.000Z',
                  updatedAt: '2026-12-14T09:00:00.000Z',
                },
              },
            },
            {
              id: 'chd_fedcba9876543210fedcba9876543210',
              nickname: 'Leo',
              avatarIcon: 'star',
              avatarColor: 'sky',
              ageBand: 'under_13',
              createdAt: '2026-12-14T08:15:00.000Z',
              updatedAt: '2026-12-14T08:15:00.000Z',
              lessonProgressById: {},
            },
          ],
          maxChildren: MAX_CHILD_PROFILES,
          consentConfirmedBanner: true,
        },
        form: null,
      },
    });
    expect(activeDashboard.body).toContain('Parental consent confirmed');
    expect(activeDashboard.body).toContain('Practice as Mia');
    expect(activeDashboard.body).toContain('Practice as Leo');
    expect(activeDashboard.body).toContain('1 of 12 lessons completed');
    expect(activeDashboard.body).toContain('Not started yet');
    expect(activeDashboard.body).toContain('Export JSON');
    expect(activeDashboard.body).toContain('Preview behavior');
    expect(activeDashboard.body).toContain(
      'Allow switching between child profiles without parent check',
    );
    expect(activeDashboard.body).not.toMatch(/\b\d+\s*%/);
    expect(activeDashboard.body).not.toMatch(/\b\d+\s*\/\s*\d+\b/);

    const secretConsentToken = 'tok_coppa_confirm_secret_999';
    const consentConfirm = render(FamilyConsentPage, {
      props: {
        data: {
          ...parentBase,
          hasToken: true,
          token: secretConsentToken,
          consentStatus: 'pending',
        },
        form: null,
      },
    });
    expect(consentConfirm.body).toContain('Confirm parental consent');
    expect(consentConfirm.body).toContain('method="POST"');
    expect(consentConfirm.body).toContain('name="token"');
    expect(consentConfirm.head).not.toContain(secretConsentToken);
    assertUniqueHeadMetadata(consentConfirm.head, {
      canonical: 'https://studytree.org/family/consent',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(activeDashboard.head, {
      canonical: 'https://studytree.org/family',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });
  });
  it('/privacy, /terms, Footer, and robots.txt satisfy legal disclosures, safe external link rules, and crawl boundaries', () => {
    const privacy = render(PrivacyPage);
    const normalizedPrivacy = privacy.body.replace(/\s+/g, ' ');
    expect(normalizedPrivacy).toContain('Privacy Policy');
    expect(normalizedPrivacy).toContain('Effective date: December 14, 2026');
    expect(normalizedPrivacy).toContain('Last updated: December 30, 2026');
    expect(normalizedPrivacy).toContain('GitHub Private Vulnerability Reporting');
    expect(privacy.body).toContain(
      'https://github.com/Quaint-Studios/StudyTree/security/advisories/new',
    );
    expect(normalizedPrivacy).toContain('<code>SECURITY.md</code>');
    expect(normalizedPrivacy).toContain('parent or learner 13 or older');
    expect(normalizedPrivacy).toContain('(for parents and learners 13+)');
    expect(normalizedPrivacy).toContain('one-click unsubscribe button');
    expect(normalizedPrivacy).toContain('session, action-token, and child-mode cookies');
    expect(normalizedPrivacy).not.toContain('last practice mode (flash or steady)');
    expect(normalizedPrivacy).toContain('Terms acceptance timestamp and version');
    expect(normalizedPrivacy).toContain('created on demand');
    expect(normalizedPrivacy).toContain('Terms acceptance record');
    expect(normalizedPrivacy).toContain('14 to 15 days');
    expect(normalizedPrivacy).toContain(
      'No deletion confirmation email is sent to unverified email addresses.',
    );
    expect(normalizedPrivacy).toContain('Terms acceptance metadata');
    expect(normalizedPrivacy).toContain('temporary JSON snapshots');
    expect(normalizedPrivacy).toContain('encrypted administrator devices');
    expect(normalizedPrivacy).not.toContain('for six account and safety events:');
    expect(normalizedPrivacy).toContain('opt-in adult feedback');
    expect(normalizedPrivacy).toContain(
      'unconditionally blocked whenever a child learning profile is active',
    );
    expect(normalizedPrivacy).toContain('Mathematics subject hub');
    expect(normalizedPrivacy).toContain(
      'Stage 1, Stage 2, and Stage 3 child- and youth-directed courses (ages 2 to 14)',
    );
    expect(normalizedPrivacy).not.toContain('Stage 1 and Stage 2 child-directed courses');
    expect(normalizedPrivacy).not.toContain('ages 2 to 11');
    expect(normalizedPrivacy).not.toContain('Stage 1 and Stage 2 course guides');
    expect(normalizedPrivacy).not.toContain('Stage 1 child-directed courses');
    expect(normalizedPrivacy).not.toContain('Stage 1 child-directed lessons');
    expect(normalizedPrivacy).toContain('st_guest_progress');
    expect(normalizedPrivacy).toContain('opt-in functional');
    expect(normalizedPrivacy).toContain('no passive <code>localStorage</code> writes');
    expect(normalizedPrivacy).toContain('opt-in local guest progress storage');
    expect(normalizedPrivacy).toContain('st_reset_password_token');
    expect(normalizedPrivacy).toContain('st_verify_email_token');
    expect(normalizedPrivacy).toContain('st_family_consent_token');
    expect(normalizedPrivacy).toContain('st_feedback_unsub_token');
    expect(normalizedPrivacy).toContain(
      'processes no on-site payments, subscriptions, or checkout cards',
    );
    expect(normalizedPrivacy).toContain('arranged off-site by email');
    expect(normalizedPrivacy).toContain('progress API, data-export, and administrative routes');
    expect(normalizedPrivacy).toContain('dismiss and clear it on sign-in');
    expect(normalizedPrivacy).not.toContain('clear it at any time in one click');
    expect(normalizedPrivacy).toContain('365 to 366 days');
    expect(normalizedPrivacy).toContain(
      '5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States',
    );
    expect(normalizedPrivacy).toContain('+1 (813) 773-3339');
    expect(privacy.body).toContain('mailto:privacy@studytree.org');
    expect(privacy.body).toContain('mailto:contact@studytree.org');
    expect(normalizedPrivacy).toContain('7 to 8 days after expiration');
    expect(normalizedPrivacy).toContain('24 to 48 hours after expiration');
    expect(normalizedPrivacy).toContain('72 to 96 hours');
    expect(normalizedPrivacy).toContain('12 to 36 hours');
    expect(normalizedPrivacy).toContain('10 days');
    expect(normalizedPrivacy).toContain('5 days');
    expect(normalizedPrivacy).toContain('\u00a7');
    expect(privacy.body).toContain('href="https://ico.org.uk"');
    expect(privacy.body).toMatch(
      /<a\b[^>]*href="https:\/\/ico\.org\.uk"[^>]*rel="noopener noreferrer"[^>]*>/,
    );
    expect(privacy.body).not.toMatch(/<code[^>]*>privacy@studytree\.org<\/code>/);
    expect(privacy.body).not.toMatch(/<code[^>]*>contact@studytree\.org<\/code>/);
    expect(privacy.body).not.toMatch(/<code[^>]*>\+1 \(813\) 773-3339<\/code>/);
    for (const leaked of [
      '10 tables',
      '4 tables',
      'user_tenant',
      'user_profile',
      'rate_limit_bucket',
      'role_audit_log',
      'learner_profile',
      'child_profile',
      'family_settings',
      'parental_consent',
      'user_role',
      'user_activity',
      'lesson_progress',
      'feedback_thread',
      'feedback_message',
      'control_setting',
      'unused profile image',
      'OAuth token columns',
      'Workers Free tier',
      'Turso Developer plan',
      '03:00 UTC',
      'PARAGLIDE_LOCALE',
      '11 non-identifying',
      'full HTTP blocking',
      'SSRF-hardened',
      'scrypt',
      'pii_scrubbed',
      'ON DELETE CASCADE',
      'struggle',
      'tricky',
      'growing',
      'math-s1-01-subitizing',
    ]) {
      expect(normalizedPrivacy, `privacy should omit "${leaked}"`).not.toContain(leaked);
    }
    expect(privacy.body).not.toMatch(/\b18_plus\b|\b13_to_17\b|\bunder_13\b/);
    expect(privacy.body).not.toMatch(/\(R\)|&reg;/i);
    expect(privacy.head).toContain('application/ld+json');
    expect(privacy.head).toContain('https://studytree.org/privacy#webpage');
    expect(PRIVACY_PAGE_SOURCE).not.toContain('{@html');

    const terms = render(TermsPage);
    const normalizedTerms = terms.body.replace(/\s+/g, ' ');
    expect(normalizedTerms).toContain('Terms of Service');
    expect(normalizedTerms).toContain('opt-in local browser saving');
    expect(normalizedTerms).toContain('<code>LICENSE</code>');
    expect(normalizedTerms).toContain('<code>curriculum/LICENSE</code>');
    expect(normalizedTerms).toContain('<code>NOTICE.md</code>');
    expect(normalizedTerms).toContain('<code>REUSE.toml</code>');
    expect(normalizedTerms).not.toContain('LICENSE.md');
    expect(normalizedTerms).toContain('Effective date: December 14, 2026');
    expect(normalizedTerms).toContain('Last updated: December 23, 2026');
    expect(normalizedTerms).toContain('GitHub Private Vulnerability Reporting');
    expect(terms.body).toContain(
      'https://github.com/Quaint-Studios/StudyTree/security/advisories/new',
    );
    expect(normalizedTerms).toContain('<code>SECURITY.md</code>');
    expect(normalizedTerms).toContain(
      'unverified accounts with no sign-in activity for 14 days, no active sign-in session',
    );
    expect(normalizedTerms).toContain('without sending a deletion email to the unverified address');
    expect(normalizedTerms).toContain('Private adult feedback inbox and emailed suggestions');
    expect(normalizedTerms).toContain('No guaranteed reply time and not for emergencies');
    expect(normalizedTerms).toContain('not monitored 24/7');
    expect(normalizedTerms).toContain(
      '5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States',
    );
    expect(normalizedTerms).toContain('+1 (813) 773-3339');
    expect(terms.body).toContain('mailto:privacy@studytree.org');
    expect(terms.body).toContain('mailto:contact@studytree.org');
    expect(normalizedTerms).toContain(
      '1. Open Licenses, Brand Boundaries, and Open-License Precedence',
    );
    expect(normalizedTerms).toContain('StudyTree\u2122');
    expect(normalizedTerms).toContain('\u00a7');
    expect(normalizedTerms).toContain('Open-License Precedence Clause');
    expect(normalizedTerms).toContain('Hillsborough County (Tampa), Florida');
    expect(normalizedTerms).toContain('no mandatory arbitration clause');
    expect(normalizedTerms).toContain(
      'We aim to resolve concerns directly and in good faith before either party turns to formal litigation, and these Terms do not impose mandatory arbitration.',
    );
    expect(normalizedTerms).not.toContain('like reasonable people');
    expect(normalizedTerms).toContain('AS IS');
    expect(normalizedTerms).toContain('AS AVAILABLE');
    expect(normalizedTerms).toContain('OUR TOTAL AGGREGATE LIABILITY WILL NOT EXCEED $100 USD.');
    expect(terms.body).toMatch(/<div[^>]*class="legal-conspicuous[^"]*"[\s\S]*<strong\b/);
    expect(terms.body).not.toMatch(/<code[^>]*>contact@studytree\.org<\/code>/);
    expect(terms.body).not.toMatch(/<code[^>]*>privacy@studytree\.org<\/code>/);
    expect(terms.head).toContain('application/ld+json');
    expect(terms.head).toContain('https://studytree.org/terms#webpage');
    expect(terms.body).not.toMatch(/\(R\)|&reg;/i);
    expect(TERMS_PAGE_SOURCE).not.toContain('{@html');

    const footer = render(Footer);
    expect(footer.body).toContain('Open Source');
    expect(footer.body).toContain('href="/privacy"');
    expect(footer.body).toContain('href="/terms"');
    expect(footer.body).toContain('href="mailto:contact@studytree.org"');
    expect(footer.body).toContain('Privacy');
    expect(footer.body).toContain('Terms');
    expect(footer.body).toContain('Contact');

    for (const disallowedPath of [
      '/admin',
      '/account',
      '/family',
      '/feedback',
      '/logout',
      '/verify-email',
      '/forgot-password',
      '/reset-password',
      '/api/',
    ]) {
      expect(ROBOTS_TXT_SOURCE).toContain(`Disallow: ${disallowedPath}`);
    }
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

  it('enforces unique head metadata, exact robots directives, and valid JSON-LD across all 16 routes', () => {
    const accountFixtureData = {
      user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
      initialTheme: 'system' as const,
      account: { name: 'Maya Chen', email: 'maya@studytree.example' },
      roles: ['learner'] as Role[],
      isAdmin: false,
      learnLayout: 'default' as const,
      ageBand: '13_to_17' as const,
      isAdult: false,
      analyticsAllowedByAccount: false,
      ...baseFamilyLayoutFields,
      familySummary: null,
    };

    const subitizingUnit = SUBITIZING_MANIFEST.units[0];
    const subitizingLesson = subitizingUnit.lessons[0];
    const unit2 = SUBITIZING_MANIFEST.units[1];
    const u2l2Lesson = unit2.lessons[1];
    const unit4 = SUBITIZING_MANIFEST.units[3];
    const u4l1Lesson = unit4.lessons[0];

    const mathRender = render(MathSubjectPage, {
      props: {
        data: {
          ...guestLayoutData,
          lessonProgressById: {},
        },
      },
    });
    const subitizingCourseRender = render(MathCoursePage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: SUBITIZING_MANIFEST,
          lessonProgressById: {},
        },
      },
    });
    const subitizingLessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: SUBITIZING_MANIFEST,
          unit: subitizingUnit,
          lesson: subitizingLesson,
          lessonProgress: null,
        },
      },
    });
    const subitizingPracticeRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestLayoutData,
          courseSlug: SUBITIZING_MANIFEST.course.slug,
          courseTitle: SUBITIZING_MANIFEST.course.title,
          lesson: subitizingLesson,
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
        },
      },
    });
    const u2l2LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: SUBITIZING_MANIFEST,
          unit: unit2,
          lesson: u2l2Lesson,
          lessonProgress: null,
        },
      },
    });
    const u2l2PracticeRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestLayoutData,
          courseSlug: SUBITIZING_MANIFEST.course.slug,
          courseTitle: SUBITIZING_MANIFEST.course.title,
          lesson: u2l2Lesson,
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/building-six-to-ten-ten-frame',
          practiceHref: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
        },
      },
    });
    const u4l1LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: SUBITIZING_MANIFEST,
          unit: unit4,
          lesson: u4l1Lesson,
          lessonProgress: null,
        },
      },
    });
    const u4l1PracticeRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestLayoutData,
          courseSlug: SUBITIZING_MANIFEST.course.slug,
          courseTitle: SUBITIZING_MANIFEST.course.title,
          lesson: u4l1Lesson,
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/parts-that-make-the-same-whole',
          practiceHref: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
        },
      },
    });
    const fractionsUnit1 = FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST.units[0];
    const fractionsL1Lesson = fractionsUnit1.lessons[0];
    const fractionsL2Lesson = fractionsUnit1.lessons[1];
    const fractionsUnit2 = FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST.units[1];
    const fractionsL3Lesson = fractionsUnit2.lessons[0];
    const fractionsL4Lesson = fractionsUnit2.lessons[1];
    const fractionsCourseRender = render(MathCoursePage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST,
          lessonProgressById: {},
        },
      },
    });
    const fractionsL1LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST,
          unit: fractionsUnit1,
          lesson: fractionsL1Lesson,
          lessonProgress: null,
        },
      },
    });
    const fractionsL2LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST,
          unit: fractionsUnit1,
          lesson: fractionsL2Lesson,
          lessonProgress: null,
        },
      },
    });
    const fractionsL3LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST,
          unit: fractionsUnit2,
          lesson: fractionsL3Lesson,
          lessonProgress: null,
        },
      },
    });
    const fractionsL4LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: FRACTIONS_DECIMALS_PERCENTAGES_MANIFEST,
          unit: fractionsUnit2,
          lesson: fractionsL4Lesson,
          lessonProgress: null,
        },
      },
    });

    const routeRenders = {
      landing: render(LandingPage).head,
      learn: render(LearnPage, {
        props: {
          data: {
            ...guestLayoutData,
            initialLayout: 'default' as const,
            lessonProgressById: {},
          },
          form: null,
        },
      }).head,
      math: mathRender.head,
      subitizingCourse: subitizingCourseRender.head,
      subitizingLesson: subitizingLessonRender.head,
      subitizingPractice: subitizingPracticeRender.head,
      u2l2Lesson: u2l2LessonRender.head,
      u2l2Practice: u2l2PracticeRender.head,
      u4l1Lesson: u4l1LessonRender.head,
      u4l1Practice: u4l1PracticeRender.head,
      fractionsCourse: fractionsCourseRender.head,
      fractionsL1Lesson: fractionsL1LessonRender.head,
      fractionsL2Lesson: fractionsL2LessonRender.head,
      fractionsL3Lesson: fractionsL3LessonRender.head,
      fractionsL4Lesson: fractionsL4LessonRender.head,
      press: render(PressPage).head,
      pressSocial: render(PressSocialPage).head,
      privacy: render(PrivacyPage).head,
      terms: render(TermsPage).head,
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
      forgotPassword: render(ForgotPasswordPage, {
        props: { form: null },
      }).head,
      resetPassword: render(ResetPasswordPage, {
        props: { data: { ...guestLayoutData, hasToken: false, token: '' }, form: null },
      }).head,
      verifyEmail: render(VerifyEmailPage, {
        props: {
          data: { ...guestLayoutData, hasToken: false, token: '', alreadyVerified: false },
          form: null,
        },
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
    assertUniqueHeadMetadata(routeRenders.math, {
      canonical: 'https://studytree.org/learn/math',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.subitizingCourse, {
      canonical: 'https://studytree.org/learn/math/subitizing',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.subitizingLesson, {
      canonical: 'https://studytree.org/learn/math/subitizing/flash-and-five-frames',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.subitizingPractice, {
      canonical: 'https://studytree.org/learn/math/subitizing/flash-and-five-frames/practice',
      robots: 'noindex, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.u2l2Lesson, {
      canonical: 'https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.u2l2Practice, {
      canonical:
        'https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
      robots: 'noindex, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.u4l1Lesson, {
      canonical: 'https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.u4l1Practice, {
      canonical:
        'https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole/practice',
      robots: 'noindex, follow',
      imageUrl: OG_IMAGES.subitizing.url,
    });
    assertUniqueHeadMetadata(routeRenders.fractionsCourse, {
      canonical: 'https://studytree.org/learn/math/fractions-decimals-percentages',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.fractions.url,
    });
    assertUniqueHeadMetadata(routeRenders.fractionsL1Lesson, {
      canonical:
        'https://studytree.org/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.fractions.url,
    });
    assertUniqueHeadMetadata(routeRenders.fractionsL2Lesson, {
      canonical:
        'https://studytree.org/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.fractions.url,
    });
    assertUniqueHeadMetadata(routeRenders.fractionsL3Lesson, {
      canonical:
        'https://studytree.org/learn/math/fractions-decimals-percentages/same-size-different-cuts',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.fractions.url,
    });
    assertUniqueHeadMetadata(routeRenders.fractionsL4Lesson, {
      canonical:
        'https://studytree.org/learn/math/fractions-decimals-percentages/benchmark-comparing',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.fractions.url,
    });
    assertUniqueHeadMetadata(routeRenders.press, {
      canonical: 'https://studytree.org/press',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.press.url,
    });
    assertUniqueHeadMetadata(routeRenders.pressSocial, {
      canonical: 'https://studytree.org/press/social',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.press.url,
    });
    assertUniqueHeadMetadata(routeRenders.privacy, {
      canonical: 'https://studytree.org/privacy',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.terms, {
      canonical: 'https://studytree.org/terms',
      robots: 'index, follow',
      imageUrl: OG_IMAGES.general.url,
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
    assertUniqueHeadMetadata(routeRenders.forgotPassword, {
      canonical: 'https://studytree.org/forgot-password',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.resetPassword, {
      canonical: 'https://studytree.org/reset-password',
      robots: 'noindex, nofollow',
      imageUrl: OG_IMAGES.general.url,
    });
    assertUniqueHeadMetadata(routeRenders.verifyEmail, {
      canonical: 'https://studytree.org/verify-email',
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
      | {
          '@type': string;
          numberOfItems: number;
          itemListElement: Array<{ name?: string; url?: string }>;
        }
      | undefined;
    expect(itemList?.['@type']).toBe('ItemList');
    expect(itemList?.numberOfItems).toBe(SUBJECTS.length);
    expect(itemList?.itemListElement).toHaveLength(SUBJECTS.length);
    const mathSubjectItem = itemList?.itemListElement.find((item) => item.name === 'Mathematics');
    expect(mathSubjectItem?.url).toBe('https://studytree.org/learn/math');
    for (const item of itemList?.itemListElement ?? []) {
      if (item.name !== 'Mathematics') {
        expect(item.url).toBeUndefined();
      }
    }

    const mathGraph = parseSingleJsonLdGraph(routeRenders.math)['@graph'];
    assertEducationalOrganizationNode(mathGraph);
    const mathCollection = mathGraph.find((node) => node['@type'] === 'CollectionPage');
    const mathItemList = mathCollection?.['mainEntity'] as
      | {
          '@type': string;
          numberOfItems: number;
          itemListElement: Array<{ name?: string; url?: string }>;
        }
      | undefined;
    expect(mathItemList?.['@type']).toBe('ItemList');
    expect(mathItemList?.numberOfItems).toBe(MATH_COURSES.length);
    expect(mathItemList?.itemListElement).toHaveLength(MATH_COURSES.length);
    const mathItemsWithUrl = (mathItemList?.itemListElement ?? []).filter(
      (item) => typeof item.url === 'string',
    );
    expect(mathItemsWithUrl).toHaveLength(MATH_COURSES.length);
    expect(MATH_COURSES.filter((course) => isMathCourseIndexable(course.slug))).toHaveLength(
      MATH_COURSES.length,
    );
    expect(mathItemList?.itemListElement.find((item) => item.name === 'Subitizing')?.url).toBe(
      'https://studytree.org/learn/math/subitizing',
    );
    expect(mathItemList?.itemListElement.find((item) => item.name === 'Algebra I')?.url).toBe(
      'https://studytree.org/learn/math/algebra-i',
    );
    expect(
      mathItemList?.itemListElement.find((item) => item.name === 'Representation Theory')?.url,
    ).toBe('https://studytree.org/learn/math/representation-theory');
    const mathBreadcrumb = mathGraph.find((node) => node['@type'] === 'BreadcrumbList');
    expect((mathBreadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(3);

    const subitizingCourseGraph = parseSingleJsonLdGraph(routeRenders.subitizingCourse)['@graph'];
    assertEducationalOrganizationNode(subitizingCourseGraph);
    const courseNode = subitizingCourseGraph.find((node) => node['@type'] === 'Course');
    expect(courseNode?.['@id']).toBe('https://studytree.org/learn/math/subitizing#course');
    expect(courseNode?.['name']).toBe('Subitizing');
    expect(courseNode?.['isAccessibleForFree']).toBe(true);
    expect(courseNode?.['license']).toBe(CC_BY_SA_4_URL);
    expect(courseNode?.['provider']).toEqual({ '@id': STUDY_TREE_ORG_ID });
    expect(courseNode?.['offers']).toEqual({
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'USD',
      category: 'Free',
    });
    expect(courseNode?.['hasCourseInstance']).toEqual([
      {
        '@type': 'CourseInstance',
        courseMode: 'online',
        courseWorkload: 'PT15M',
      },
    ]);
    const courseBreadcrumb = subitizingCourseGraph.find(
      (node) => node['@type'] === 'BreadcrumbList',
    );
    expect((courseBreadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(4);
    const courseFaq = subitizingCourseGraph.find((node) => node['@type'] === 'FAQPage');
    const courseFaqEntities =
      (courseFaq?.['mainEntity'] as Array<{ name?: string }> | undefined) ?? [];
    expect(courseFaqEntities).toHaveLength(SUBITIZING_MANIFEST.faqs?.length ?? 0);
    expect(courseFaqEntities).toHaveLength(4);

    const subitizingLessonGraph = parseSingleJsonLdGraph(routeRenders.subitizingLesson)['@graph'];
    assertEducationalOrganizationNode(subitizingLessonGraph);
    const learningResource = subitizingLessonGraph.find(
      (node) => node['@type'] === 'LearningResource',
    );
    expect(learningResource?.['@id']).toBe(
      'https://studytree.org/learn/math/subitizing/flash-and-five-frames#learning-resource',
    );
    expect(learningResource?.['isPartOf']).toEqual({
      '@id': 'https://studytree.org/learn/math/subitizing#course',
    });
    expect(learningResource?.['name']).toBe('Flash & Five-Frames (2 to 8)');
    expect(learningResource?.['isAccessibleForFree']).toBe(true);
    expect(learningResource?.['license']).toBe(CC_BY_SA_4_URL);
    expect(learningResource?.['provider']).toEqual({ '@id': STUDY_TREE_ORG_ID });
    const lessonBreadcrumb = subitizingLessonGraph.find(
      (node) => node['@type'] === 'BreadcrumbList',
    );
    expect((lessonBreadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(5);
    const subitizingFaq = subitizingLessonGraph.find((node) => node['@type'] === 'FAQPage');
    const lessonFaqEntities =
      (subitizingFaq?.['mainEntity'] as Array<{ name?: string }> | undefined) ?? [];
    expect(lessonFaqEntities).toHaveLength(SUBITIZING_OVERVIEW_CONTENT.faqs.length);
    const courseFaqQuestionNames = new Set(courseFaqEntities.map((entry) => entry.name));
    for (const entry of lessonFaqEntities) {
      expect(courseFaqQuestionNames.has(entry.name)).toBe(false);
    }

    expect(mathRender.body).toContain('Mathematics');
    expect(mathRender.body).toContain('structured open math courses');
    expect(mathRender.body).not.toContain('planned courses');
    expect(mathRender.body).toContain('Stage 1: Early Childhood');
    expect(mathRender.body).toContain('Stage 6: Graduate &amp; Beyond');
    expect(mathRender.body).toContain('Math Courses in Order');
    for (let stageNumber = 1; stageNumber <= 6; stageNumber += 1) {
      expect(mathRender.body).toContain(`href="/learn/math?stage=${stageNumber}"`);
    }
    expect(mathRender.body).toContain('Mathematics curriculum questions');
    expect(mathRender.body).toContain('What order should I take StudyTree math courses in?');
    expect(mathRender.body).toContain('How do prerequisites work across the 77 math courses?');
    expect(mathRender.body).toContain('What comes after Geometry and Algebra II?');
    expect(mathRender.body).toContain(
      'Are the math courses free, and can I start without an account?',
    );
    expect(mathRender.body).toContain('href="/learn"');
    expect(mathRender.body).toContain('href="/learn/math/subitizing"');
    expect(mathRender.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice"',
    );

    const escapeSvelteText = (value: string): string =>
      value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

    expect(subitizingCourseRender.body).toContain('Units &amp; lessons');
    expect(subitizingCourseRender.body).toContain('What you will be able to do');
    expect(subitizingCourseRender.body).toContain('Common misconceptions to watch for');
    expect(subitizingCourseRender.body).toContain('Where this course fits');
    expect(subitizingCourseRender.body).toContain('Common questions');
    expect(subitizingCourseRender.body).toContain('Start Lesson');
    expect(subitizingCourseRender.body).toContain('Back to Mathematics');
    expect(subitizingCourseRender.body).not.toContain('Open syllabus preview');
    expect(subitizingCourseRender.body).not.toContain('Open course guide.');
    expect(subitizingCourseRender.body).not.toContain('Try StudyTree or help shape this course');
    for (const milestone of SUBITIZING_MANIFEST.milestones ?? []) {
      expect(subitizingCourseRender.body).toContain(escapeSvelteText(milestone));
    }
    for (const misconception of SUBITIZING_MANIFEST.misconceptions ?? []) {
      expect(subitizingCourseRender.body).toContain(escapeSvelteText(misconception.title));
    }
    for (const faq of SUBITIZING_MANIFEST.faqs ?? []) {
      expect(subitizingCourseRender.body).toContain(escapeSvelteText(faq.question));
    }
    expect(subitizingCourseRender.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames"',
    );
    expect(subitizingCourseRender.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice"',
    );
    expect(subitizingCourseRender.body).not.toContain('plausible.quaintstudios.com');

    expect(subitizingLessonRender.body).toContain('What happens in the 9 rounds');
    expect(subitizingLessonRender.body).toContain('For parents and instructors');
    expect(subitizingLessonRender.body).toContain('Where this fits in Mathematics');
    expect(subitizingLessonRender.body).toContain('Before this');
    expect(subitizingLessonRender.body).toContain('Builds toward');
    expect(subitizingLessonRender.body).toContain('Common questions about subitizing');
    for (const faq of SUBITIZING_OVERVIEW_CONTENT.faqs) {
      expect(subitizingLessonRender.body).toContain(escapeSvelteText(faq.question));
    }
    expect(subitizingLessonRender.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice"',
    );
    expect(subitizingLessonRender.body).toContain('href="/learn/math/subitizing"');
    expect(subitizingLessonRender.body).not.toContain('plausible.quaintstudios.com');

    expect(subitizingPracticeRender.body).toContain('data-example-pill="true"');
    expect(subitizingPracticeRender.body).toContain('Skip Example');
    expect(subitizingPracticeRender.body).toContain('First, 3 green counters.');
    expect(subitizingPracticeRender.body).toContain('Show Next');
    expect(subitizingPracticeRender.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames"',
    );
    expect(subitizingPracticeRender.body).not.toContain('In Review');
    expect(subitizingPracticeRender.body).not.toContain('plausible.quaintstudios.com');
    expect(extractJsonLdScripts(routeRenders.subitizingPractice)).toHaveLength(0);

    expect(u2l2LessonRender.body).toContain('Building 6 to 10 on a Ten-Frame');
    expect(u2l2LessonRender.body).toContain(
      'href="/learn/math/subitizing/building-six-to-ten-ten-frame/practice"',
    );
    expect(u2l2LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(u2l2PracticeRender.body).not.toContain('plausible.quaintstudios.com');
    expect(extractJsonLdScripts(routeRenders.u2l2Practice)).toHaveLength(0);

    expect(u4l1LessonRender.body).toContain('Parts That Make the Same Whole');
    expect(u4l1LessonRender.body).toContain(
      'href="/learn/math/subitizing/parts-that-make-the-same-whole/practice"',
    );
    expect(u4l1LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(u4l1LessonRender.body).not.toMatch(/\son[a-z]+\s*=/i);
    expect(u4l1PracticeRender.body).not.toContain('plausible.quaintstudios.com');
    expect(u4l1PracticeRender.body).not.toMatch(/\son[a-z]+\s*=/i);
    expect(extractJsonLdScripts(routeRenders.u4l1Practice)).toHaveLength(0);

    expect(fractionsCourseRender.body).toContain('Fractions, Decimals &amp; Percentages');
    expect(fractionsCourseRender.body).toContain('Why More Cuts Shrink Each Piece');
    expect(fractionsCourseRender.body).toContain('Fractions on the Number Line');
    expect(fractionsCourseRender.body).toContain('Same Size, Different Cuts');
    expect(fractionsCourseRender.body).toContain('Smart Comparing and Benchmarks');
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces"',
    );
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice"',
    );
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line"',
    );
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice"',
    );
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts"',
    );
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice"',
    );
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/benchmark-comparing"',
    );
    expect(fractionsCourseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/benchmark-comparing/practice"',
    );
    expect(fractionsCourseRender.body).not.toContain('plausible.quaintstudios.com');
    expect(fractionsL1LessonRender.body).toContain('Why More Cuts Shrink Each Piece');
    expect(fractionsL1LessonRender.body).toContain('What happens in the 6 puzzles');
    expect(fractionsL1LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice"',
    );
    expect(fractionsL1LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line"',
    );
    expect(fractionsL1LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(fractionsL2LessonRender.body).toContain('Fractions on the Number Line');
    expect(fractionsL2LessonRender.body).toContain('What happens in the 6 puzzles');
    expect(fractionsL2LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice"',
    );
    expect(fractionsL2LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces"',
    );
    expect(fractionsL2LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts"',
    );
    expect(fractionsL2LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(fractionsL3LessonRender.body).toContain('Same Size, Different Cuts');
    expect(fractionsL3LessonRender.body).toContain('What happens in the 6 puzzles');
    expect(fractionsL3LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice"',
    );
    expect(fractionsL3LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line"',
    );
    expect(fractionsL3LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/benchmark-comparing"',
    );
    expect(fractionsL3LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(fractionsL4LessonRender.body).toContain('Smart Comparing and Benchmarks');
    expect(fractionsL4LessonRender.body).toContain('What happens in the 6 puzzles');
    expect(fractionsL4LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/benchmark-comparing/practice"',
    );
    expect(fractionsL4LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts"',
    );
    expect(fractionsL4LessonRender.body).not.toContain('plausible.quaintstudios.com');

    const pressGraph = parseSingleJsonLdGraph(routeRenders.press)['@graph'];
    assertEducationalOrganizationNode(pressGraph, { expectPressContact: true });
    const pressWebPage = pressGraph.find((node) => node['@type'] === 'WebPage');
    expect(pressWebPage?.['url']).toBe('https://studytree.org/press');

    const pressSocialGraph = parseSingleJsonLdGraph(routeRenders.pressSocial)['@graph'];
    assertEducationalOrganizationNode(pressSocialGraph, { expectPressContact: true });
    const pressSocialWebPage = pressSocialGraph.find((node) => node['@type'] === 'WebPage');
    expect(pressSocialWebPage?.['url']).toBe('https://studytree.org/press/social');
    const pressSocialBreadcrumb = pressSocialGraph.find(
      (node) => node['@type'] === 'BreadcrumbList',
    );
    expect((pressSocialBreadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(3);
    const pressSocialImages = pressSocialGraph.filter((node) => node['@type'] === 'ImageObject');
    expect(pressSocialImages).toHaveLength(15);

    const privacyGraph = parseSingleJsonLdGraph(routeRenders.privacy)['@graph'];
    assertEducationalOrganizationNode(privacyGraph);
    const privacyWebPage = privacyGraph.find((node) => node['@type'] === 'WebPage');
    expect(privacyWebPage?.['url']).toBe('https://studytree.org/privacy');

    const termsGraph = parseSingleJsonLdGraph(routeRenders.terms)['@graph'];
    assertEducationalOrganizationNode(termsGraph);
    const termsWebPage = termsGraph.find((node) => node['@type'] === 'WebPage');
    expect(termsWebPage?.['url']).toBe('https://studytree.org/terms');
    expect(extractJsonLdScripts(routeRenders.login)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.signup)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.account)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.admin)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.forgotPassword)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.resetPassword)).toHaveLength(0);
    expect(extractJsonLdScripts(routeRenders.verifyEmail)).toHaveLength(0);
  });

  it('renders authored Stage 4 and Stage 6 Open Syllabus pages with indexable syllabus JSON-LD and preserves fail-closed noindex for synthetic unauthored stubs', async () => {
    for (const slug of ['algebra-i', 'representation-theory'] as const) {
      const manifest = await loadMathCourseManifest(slug);
      expect(manifest, slug).not.toBeNull();
      if (!manifest) continue;

      expect(manifest.isSynthesized, slug).toBe(false);
      expect(manifest.hasRichSyllabus, slug).toBe(true);

      const { head, body } = render(MathCoursePage, {
        props: {
          data: {
            ...guestLayoutData,
            manifest,
            lessonProgressById: {},
          },
        },
      });

      assertUniqueHeadMetadata(head, {
        canonical: `https://studytree.org/learn/math/${slug}`,
        robots: 'index, follow',
        imageUrl: OG_IMAGES[manifest.ogImageKey].url,
      });

      const graph = parseSingleJsonLdGraph(head)['@graph'];
      assertEducationalOrganizationNode(graph);
      const syllabusNode = graph.find((node) => node['@type'] === 'LearningResource');
      const faqNode = graph.find((node) => node['@type'] === 'FAQPage');
      expect(syllabusNode?.['@id']).toBe(`https://studytree.org/learn/math/${slug}#syllabus`);
      expect(syllabusNode?.['learningResourceType']).toBe('syllabus');
      expect((faqNode?.['mainEntity'] as unknown[] | undefined)?.length).toBe(
        manifest.faqs?.length ?? 0,
      );
      expect(graph.some((node) => node['@type'] === 'Course')).toBe(false);

      expect(body).toContain(
        'Open course guide. Interactive practice lessons for this course are being authored.',
      );
      expect(body).toContain('What you will be able to do');
      expect(body).toContain('Common misconceptions to watch for');
      expect(body).toContain('Try StudyTree or help shape this course');
      expect(body).toContain(
        'href="/learn/math/subitizing/flash-and-five-frames/practice?from=learn"',
      );
      expect(body).toContain(
        'href="https://github.com/Quaint-Studios/StudyTree/tree/main/curriculum"',
      );
      expect(body).toContain('Back to Mathematics');
      expect(body).toContain('aria-label="Course navigation (top)"');
      expect(body).toContain('aria-label="Course navigation"');
    }

    const syntheticStubManifest: CurriculumCourseManifest = {
      ...SUBITIZING_MANIFEST,
      isSynthesized: true,
      hasRichSyllabus: false,
      readyLessonCount: 0,
      totalLessonCount: 0,
      units: [
        {
          id: 'synthetic-stub-u1',
          unitNumber: 1,
          label: 'Unit 1',
          title: 'Unit 1',
          description: 'Coming soon.',
          status: 'upcoming',
          lessons: [],
        },
      ],
      milestones: undefined,
      misconceptions: undefined,
      faqs: undefined,
    };

    const syntheticRender = render(MathCoursePage, {
      props: {
        data: {
          ...guestLayoutData,
          manifest: syntheticStubManifest,
          lessonProgressById: {},
        },
      },
    });
    assertUniqueHeadMetadata(syntheticRender.head, {
      canonical: 'https://studytree.org/learn/math/subitizing',
      robots: 'noindex, follow',
      imageUrl: OG_IMAGES[syntheticStubManifest.ogImageKey].url,
    });
    expect(extractJsonLdScripts(syntheticRender.head)).toHaveLength(0);
  });

  it('declares stable crawlable ICO, SVG, and 96x96 PNG favicons in app.html backed by static files', () => {
    const appHtml = readFileSync(new URL('../app.html', import.meta.url), 'utf8');
    const layoutSource = readFileSync(new URL('./+layout.svelte', import.meta.url), 'utf8');

    expect(appHtml).toContain('<link rel="icon" href="/favicon.ico" sizes="48x48" />');
    expect(appHtml).toContain('<link rel="icon" href="/favicon.svg" type="image/svg+xml" />');
    expect(appHtml).toContain(
      '<link rel="icon" href="/favicon-96x96.png" type="image/png" sizes="96x96" />',
    );
    expect(layoutSource).not.toContain('rel="icon"');
    expect(layoutSource).not.toContain('favicon.svg');

    const ico = readFileSync(new URL('../../static/favicon.ico', import.meta.url));
    expect(ico.readUInt16LE(0)).toBe(0);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(3);
    expect([ico.readUInt8(6), ico.readUInt8(22), ico.readUInt8(38)]).toEqual([16, 32, 48]);

    const png = readFileSync(new URL('../../static/favicon-96x96.png', import.meta.url));
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.readUInt32BE(16)).toBe(96);
    expect(png.readUInt32BE(20)).toBe(96);

    const svg = readFileSync(new URL('../../static/favicon.svg', import.meta.url), 'utf8');
    expect(svg).toContain('<svg ');
    expect(svg).toContain('viewBox="0 0 36 36"');
  });
});
