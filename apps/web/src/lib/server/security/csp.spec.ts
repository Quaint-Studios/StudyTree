import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRawSnippet } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { PLAUSIBLE_EVENT_ENDPOINT, PLAUSIBLE_SCRIPT_SRC } from '#lib/domain/analytics/index.ts';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  type ActiveLearnerContext,
  type ChildProfileSummary,
} from '#lib/domain/family/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';

const mockedPage = vi.hoisted(() => ({
  url: new URL('https://studytree.org/'),
}));

vi.mock('$app/state', () => ({
  page: mockedPage,
}));

import RootLayout from '../../../routes/+layout.svelte';
import {
  CSP_ASSETS_ORIGIN,
  CSP_CONFIG,
  CSP_DIRECTIVES,
  CSP_PLAUSIBLE_ORIGIN,
  NON_HTML_CSP_HEADER_VALUE,
  PLAUSIBLE_INIT_SCRIPT_PATH,
} from './csp.ts';

const APP_HTML_SOURCE = readFileSync(new URL('../../../app.html', import.meta.url), 'utf8');
const VITE_CONFIG_SOURCE = readFileSync(
  new URL('../../../../vite.config.ts', import.meta.url),
  'utf8',
);
const ROOT_LAYOUT_SOURCE = readFileSync(
  new URL('../../../routes/+layout.svelte', import.meta.url),
  'utf8',
);
const PLAUSIBLE_INIT_SOURCE = readFileSync(
  new URL('../../../../static/plausible-init.js', import.meta.url),
  'utf8',
);

const selfActiveLearner: ActiveLearnerContext = {
  mode: 'self',
  profileId: DEFAULT_PROGRESS_PROFILE_ID,
  child: null,
};

const emptyChildSnippet = createRawSnippet(() => ({
  render: () => '<div>Test content</div>',
}));

function makeLayoutProps(analyticsAllowedByAccount: boolean) {
  return {
    data: {
      user: null,
      roles: [] as Role[],
      isAdmin: false,
      initialTheme: 'system' as const,
      learnLayout: 'default' as const,
      analyticsAllowedByAccount,
      activeLearner: selfActiveLearner,
      canAccessFamily: false,
      canAccessFeedback: false,
      familySettings: DEFAULT_FAMILY_SETTINGS,
      childProfiles: [] as ChildProfileSummary[],
    },
    children: emptyChildSnippet,
    params: {},
  };
}

function collectExecutableScriptTags(html: string): string[] {
  const matches = [...html.matchAll(/<script\b([^>]*)>/gi)];
  return matches
    .filter((match) => !/\btype\s*=\s*["']application\/ld\+json["']/i.test(match[1] ?? ''))
    .map((match) => match[0]);
}

describe('enforcing nonce-based CSP configuration', () => {
  it('enforces nonce mode and exact least-privilege directives across all runtime origins', () => {
    expect(CSP_CONFIG.mode).toBe('nonce');
    expect(CSP_CONFIG.directives).toBe(CSP_DIRECTIVES);
    expect(CSP_CONFIG.reportOnly).toBeUndefined();

    expect(CSP_DIRECTIVES).toEqual({
      'default-src': ['self'],
      'base-uri': ['self'],
      'object-src': ['none'],
      'frame-src': ['none'],
      'frame-ancestors': ['none'],
      'form-action': ['self'],
      'manifest-src': ['self'],
      'script-src': ['self', CSP_PLAUSIBLE_ORIGIN],
      'style-src': ['self', 'unsafe-inline'],
      'img-src': ['self', 'data:', CSP_ASSETS_ORIGIN],
      'media-src': ['self', CSP_ASSETS_ORIGIN],
      'font-src': ['self', 'data:'],
      'connect-src': ['self', CSP_PLAUSIBLE_ORIGIN],
    });
    expect(NON_HTML_CSP_HEADER_VALUE).toBe("default-src 'none'; frame-ancestors 'none'");
    expect(CSP_DIRECTIVES['upgrade-insecure-requests']).toBeUndefined();
  });

  it('forbids unsafe-eval, script unsafe-inline, wildcards, and bare network schemes across all directives', () => {
    expect(CSP_DIRECTIVES['script-src']).not.toContain('unsafe-inline');
    expect(CSP_DIRECTIVES['default-src']).not.toContain('unsafe-inline');

    const forbiddenGlobalSources = new Set(['unsafe-eval', '*', 'https:', 'http:', 'ws:', 'wss:']);

    for (const [directive, sources] of Object.entries(CSP_DIRECTIVES)) {
      if (!Array.isArray(sources)) {
        continue;
      }
      for (const source of sources) {
        expect(
          forbiddenGlobalSources.has(source),
          `${directive} must not include "${source}"`,
        ).toBe(false);
        expect(source.includes('*'), `${directive} must not contain wildcard "${source}"`).toBe(
          false,
        );
      }
    }
  });

  it('wires CSP_CONFIG directly into vite.config.ts sveltekit plugin', () => {
    expect(VITE_CONFIG_SOURCE).toContain(
      "import { CSP_CONFIG } from './src/lib/server/security/csp.ts';",
    );
    expect(VITE_CONFIG_SOURCE).toMatch(/\bcsp:\s*CSP_CONFIG\b/);
  });
});

describe('app.html and static Plausible initializer CSP compliance', () => {
  it('applies %sveltekit.nonce% to every executable script tag in src/app.html and omits inline event handlers', () => {
    const executableScripts = collectExecutableScriptTags(APP_HTML_SOURCE);
    expect(executableScripts).toHaveLength(1);
    expect(executableScripts[0]).toBe('<script nonce="%sveltekit.nonce%">');
    expect(APP_HTML_SOURCE).not.toMatch(/\bon[a-z]+\s*=\s*["']/i);
  });

  it('static/plausible-init.js initializes the Plausible queue with autoCapturePageviews disabled idempotently', () => {
    interface MockPlausibleFn {
      (...args: unknown[]): void;
      q?: unknown[][];
      init?: (options?: Record<string, unknown>) => void;
      o?: Record<string, unknown>;
    }

    const sandboxWindow: {
      plausible?: MockPlausibleFn;
      __stPlausibleTransformRequest?: (payload: Record<string, unknown>) => unknown;
    } = {};
    const context = vm.createContext({ window: sandboxWindow });

    vm.runInContext(PLAUSIBLE_INIT_SOURCE, context);

    expect(typeof sandboxWindow.plausible).toBe('function');
    expect(typeof sandboxWindow.plausible?.init).toBe('function');
    expect(sandboxWindow.plausible?.o).toMatchObject({
      endpoint: PLAUSIBLE_EVENT_ENDPOINT,
      autoCapturePageviews: false,
      outboundLinks: false,
      fileDownloads: false,
      formSubmissions: false,
    });
    expect(typeof sandboxWindow.plausible?.o?.transformRequest).toBe('function');

    // Fails closed before the client analytics gate attaches.
    const transformFn = sandboxWindow.plausible?.o?.transformRequest as (
      payload: Record<string, unknown>,
    ) => unknown;
    expect(transformFn({ n: 'pageview', u: 'https://studytree.org/' })).toBeNull();

    // Delegates once the client analytics gate registers on window.
    sandboxWindow.__stPlausibleTransformRequest = (payload) => ({
      ...payload,
      u: 'https://studytree.org/learn',
    });
    expect(transformFn({ n: 'pageview', u: 'https://studytree.org/learn?secret=1' })).toEqual({
      n: 'pageview',
      u: 'https://studytree.org/learn',
    });

    sandboxWindow.plausible?.('pageview', { url: 'https://studytree.org/' });
    expect(sandboxWindow.plausible?.q).toEqual([['pageview', { url: 'https://studytree.org/' }]]);

    // Re-running the initializer must not overwrite queued events or re-invoke init.
    const initSpy = vi.fn();
    if (sandboxWindow.plausible) {
      sandboxWindow.plausible.init = initSpy;
    }
    vm.runInContext(PLAUSIBLE_INIT_SOURCE, context);
    expect(initSpy).not.toHaveBeenCalled();
    expect(sandboxWindow.plausible?.q).toEqual([['pageview', { url: 'https://studytree.org/' }]]);
  });
});

describe('root layout CSP compliance and Plausible gating parity', () => {
  it('keeps +layout.svelte free of @html and inline executable script tags', () => {
    expect(ROOT_LAYOUT_SOURCE).not.toContain('{@html');
    expect(ROOT_LAYOUT_SOURCE).not.toContain('PLAUSIBLE_INIT_STUB');
  });

  it('emits external deferred Plausible init before the Plausible script on permitted public routes', () => {
    for (const pathname of ['/', '/learn', '/learn/math', '/press', '/privacy', '/terms']) {
      mockedPage.url = new URL(`https://studytree.org${pathname}`);
      const { head } = render(RootLayout, {
        props: makeLayoutProps(true),
      });

      const initMatch = head.match(
        new RegExp(
          `<script\\s+defer(?:="")?\\s+src="${PLAUSIBLE_INIT_SCRIPT_PATH.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"><\\/script>`,
        ),
      );
      const plausibleMatch = head.match(
        new RegExp(
          `<script\\s+defer(?:="")?\\s+src="${PLAUSIBLE_SCRIPT_SRC.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"><\\/script>`,
        ),
      );

      expect(initMatch, `${pathname} should include external Plausible init`).not.toBeNull();
      expect(plausibleMatch, `${pathname} should include Plausible script`).not.toBeNull();
      expect(plausibleMatch!.index!).toBeGreaterThan(initMatch!.index!);

      // Every script tag rendered by +layout.svelte must load an external src (zero inline scripts).
      const scripts = collectExecutableScriptTags(head);
      expect(scripts).toHaveLength(2);
      for (const tag of scripts) {
        expect(tag).toMatch(/\bsrc="/);
      }
    }
  });

  it('omits both Plausible init and Plausible script on child-directed routes, private routes, and minor/child sessions', () => {
    const blockedRoutes = [
      '/learn/math/subitizing',
      '/learn/math/subitizing/flash-and-five-frames',
      '/learn/math/subitizing/flash-and-five-frames/practice',
      '/learn/math/subitizing/flash-and-five-frames/practice/',
      '/learn/math/pre-algebra-expressions',
      '/learn/math/ratios-rates-proportions',
      '/learn/math/algebra-i/unit-1/practice',
      '/account',
      '/family',
      '/feedback',
      '/feedback/unsubscribe',
      '/admin',
      '/admin/feedback',
      '/verify-email',
      '/forgot-password',
      '/reset-password',
    ];

    for (const pathname of blockedRoutes) {
      mockedPage.url = new URL(`https://studytree.org${pathname}`);
      const { head } = render(RootLayout, {
        props: makeLayoutProps(true),
      });

      expect(head, `${pathname} must omit plausible-init.js`).not.toContain(
        PLAUSIBLE_INIT_SCRIPT_PATH,
      );
      expect(head, `${pathname} must omit Plausible script`).not.toContain(PLAUSIBLE_SCRIPT_SRC);
      expect(head, `${pathname} must omit Plausible origin`).not.toContain(CSP_PLAUSIBLE_ORIGIN);
    }

    for (const pathname of ['/', '/learn', '/learn/math', '/press']) {
      mockedPage.url = new URL(`https://studytree.org${pathname}`);
      const { head } = render(RootLayout, {
        props: makeLayoutProps(false),
      });

      expect(head, `blocked session on ${pathname} must omit plausible-init.js`).not.toContain(
        PLAUSIBLE_INIT_SCRIPT_PATH,
      );
      expect(head, `blocked session on ${pathname} must omit Plausible script`).not.toContain(
        PLAUSIBLE_SCRIPT_SRC,
      );
      expect(head, `blocked session on ${pathname} must omit Plausible origin`).not.toContain(
        CSP_PLAUSIBLE_ORIGIN,
      );
    }
  });

  it('renders Navbar and Footer on catalog/overview routes and isolates only 4-level /practice routes', () => {
    const standardChromeRoutes = [
      '/learn',
      '/learn/math',
      '/learn/math/subitizing',
      '/learn/math/subitizing/flash-and-five-frames',
      '/learn/math/subitizing/practice',
    ];

    for (const pathname of standardChromeRoutes) {
      mockedPage.url = new URL(`https://studytree.org${pathname}`);
      const { body } = render(RootLayout, {
        props: makeLayoutProps(true),
      });

      expect(body, `${pathname} should render Navbar`).toContain('Main Navigation');
      expect(body, `${pathname} should render Footer`).toContain('Site footer');
      expect(body, `${pathname} should not enter lesson-viewport`).not.toContain('lesson-viewport');
      if (pathname === '/learn') {
        expect(body).toContain('data-surface="study"');
      } else {
        expect(body, `${pathname} should use editorial surface`).not.toContain(
          'data-surface="study"',
        );
      }
    }

    for (const pathname of [
      '/learn/math/subitizing/flash-and-five-frames/practice',
      '/learn/math/subitizing/flash-and-five-frames/practice/',
    ]) {
      mockedPage.url = new URL(`https://studytree.org${pathname}`);
      const { body, head } = render(RootLayout, {
        props: makeLayoutProps(true),
      });

      expect(body, `${pathname} should isolate practice inside lesson-viewport`).toContain(
        'lesson-viewport',
      );
      expect(body, `${pathname} should use study surface`).toContain('data-surface="study"');
      expect(body, `${pathname} must omit Navbar`).not.toContain('Main Navigation');
      expect(body, `${pathname} must omit Footer`).not.toContain('Site footer');
      expect(head, `${pathname} must omit Plausible script`).not.toContain(PLAUSIBLE_SCRIPT_SRC);
    }
  });
});
