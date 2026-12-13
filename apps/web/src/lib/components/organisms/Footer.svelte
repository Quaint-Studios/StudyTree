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

    <div class="st-footer__legal">
      Code: GNU AGPLv3 | Curriculum: CC BY-SA 4.0 | StudyTree&trade; name and mark reserved by
      Quaint Studios LLC.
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

  .st-footer__legal {
    padding-top: 18px;
    border-top: 1px solid var(--color-border-subtle);
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--color-text-muted);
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
  }

  @media (prefers-reduced-motion: reduce) {
    .st-footer__link {
      transition: none;
    }
  }
</style>
