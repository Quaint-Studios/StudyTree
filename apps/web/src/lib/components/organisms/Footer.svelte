<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import BrandMark from '#lib/components/atoms/BrandMark.svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';

  function readPathname(): string {
    try {
      return page.url.pathname;
    } catch {
      return '/';
    }
  }

  const currentPath = $derived(readPathname());
  const homeHref = resolve('/');
  const subjectsHref = `${homeHref}#subjects`;
  const howItWorksHref = `${homeHref}#how-it-works`;
  const faqHref = `${homeHref}#faq`;

  const isLearnActive = $derived(currentPath === '/learn' || currentPath.startsWith('/learn/'));
  const isLoginActive = $derived(currentPath === '/login');
  const isSignupActive = $derived(currentPath === '/signup');
  const isPressActive = $derived(currentPath === '/press');
  const isPrivacyActive = $derived(currentPath === '/privacy');
  const isTermsActive = $derived(currentPath === '/terms');
</script>

<footer class="st-footer" aria-label="Site footer">
  <div class="st-footer__inner">
    <div class="st-footer__top">
      <div class="st-footer__brand">
        <BrandMark size="sm" />
        <p class="st-footer__tagline">
          Open-source structured learning across every developmental stage.
        </p>
      </div>

      <nav class="st-footer__cols" aria-label="Footer navigation">
        <div class="st-footer__col">
          <span class="st-footer__col-title">Platform</span>
          <a
            href={resolve('/learn')}
            class="st-footer__link"
            class:st-footer__link--active={isLearnActive}
            aria-current={isLearnActive ? 'page' : undefined}
          >
            Learn
          </a>
          <!-- eslint-disable svelte/no-navigation-without-resolve -->
          <a href={subjectsHref} class="st-footer__link">Subjects</a>
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
          <a
            href={resolve('/login')}
            class="st-footer__link"
            class:st-footer__link--active={isLoginActive}
            aria-current={isLoginActive ? 'page' : undefined}
          >
            Sign In
          </a>
          <a
            href={resolve('/signup')}
            class="st-footer__link"
            class:st-footer__link--active={isSignupActive}
            aria-current={isSignupActive ? 'page' : undefined}
          >
            Get Started
          </a>
        </div>

        <div class="st-footer__col">
          <span class="st-footer__col-title">Project</span>
          <!-- eslint-disable svelte/no-navigation-without-resolve -->
          <a href={howItWorksHref} class="st-footer__link">How It Works</a>
          <a href={faqHref} class="st-footer__link">FAQ</a>
          <a
            href={OPEN_SOURCE_REPO_URL}
            target="_blank"
            rel="noopener"
            class="st-footer__link"
            onclick={() => analytics.track('Outbound Link Click', { target: 'github_repo' })}
          >
            Open Source
          </a>
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
          <a
            href={resolve('/press')}
            class="st-footer__link"
            class:st-footer__link--active={isPressActive}
            aria-current={isPressActive ? 'page' : undefined}
          >
            Press
          </a>
        </div>
      </nav>
    </div>

    <div class="st-footer__utility">
      <p class="st-footer__attribution">
        Code: GNU AGPLv3 | Curriculum: CC BY-SA 4.0 | StudyTree&trade; name and mark reserved by
        Quaint Studios LLC.
      </p>
      <nav class="st-footer__utility-nav" aria-label="Legal and contact links">
        <a
          href={resolve('/privacy')}
          class="st-footer__utility-link"
          class:st-footer__link--active={isPrivacyActive}
          aria-current={isPrivacyActive ? 'page' : undefined}
        >
          Privacy
        </a>
        <a
          href={resolve('/terms')}
          class="st-footer__utility-link"
          class:st-footer__link--active={isTermsActive}
          aria-current={isTermsActive ? 'page' : undefined}
        >
          Terms
        </a>
        <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
        <a href="mailto:contact@studytree.org" class="st-footer__utility-link">Contact</a>
      </nav>
    </div>
  </div>
</footer>

<style>
  .st-footer {
    width: 100%;
    margin-top: auto;
    border-top: 1px solid var(--color-border);
    background-color: var(--color-bg);
  }

  .st-footer__inner {
    width: 100%;
    max-width: 1088px;
    margin: 0 auto;
    padding: 36px 24px 32px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .st-footer__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 24px;
    flex-wrap: wrap;
  }

  .st-footer__brand {
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 36ch;
  }

  .st-footer__tagline {
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .st-footer__cols {
    display: grid;
    grid-template-columns: repeat(2, minmax(110px, auto));
    gap: 24px 40px;
  }

  .st-footer__col {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .st-footer__col-title {
    font-size: 12px;
    font-weight: 700;
    color: var(--color-text);
    margin-bottom: 2px;
  }

  .st-footer__link {
    font-size: 13.5px;
    font-weight: 500;
    color: var(--color-text-secondary);
    transition: color 140ms ease;
    width: fit-content;
  }

  .st-footer__link:hover {
    color: var(--color-text);
  }

  .st-footer__link--active {
    color: var(--color-text);
    font-weight: 600;
  }

  .st-footer__link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 3px;
    border-radius: 4px;
  }

  .st-footer__utility {
    padding-top: 18px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px 28px;
    flex-wrap: wrap;
  }

  .st-footer__attribution {
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--color-text-muted);
  }

  .st-footer__utility-nav {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 20px;
    flex-shrink: 0;
  }

  .st-footer__utility-link {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary);
    white-space: nowrap;
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 4px;
    transition:
      color 140ms ease,
      text-decoration-color 140ms ease;
  }

  .st-footer__utility-link:hover {
    color: var(--color-text);
    text-decoration-color: var(--color-border);
  }

  .st-footer__utility-link.st-footer__link--active {
    color: var(--color-text);
    font-weight: 600;
    text-decoration-color: var(--color-brand);
  }

  .st-footer__utility-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 3px;
    border-radius: 4px;
  }

  @media (max-width: 768px) {
    .st-footer__utility {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      padding-top: 12px;
    }

    .st-footer__utility-nav {
      order: -1;
      gap: 4px 22px;
    }

    .st-footer__utility-link {
      min-height: 44px;
      min-width: 44px;
      padding: 0 4px;
    }
  }

  @media (max-width: 640px) {
    .st-footer__inner {
      padding: 28px 16px 24px;
      gap: 20px;
    }

    .st-footer__cols {
      width: 100%;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .st-footer__utility {
      padding-top: 10px;
    }

    .st-footer__utility-nav {
      width: 100%;
      gap: 0 18px;
    }

    .st-footer__utility-link {
      font-size: 13.5px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .st-footer__link,
    .st-footer__utility-link {
      transition: none;
    }
  }
</style>
