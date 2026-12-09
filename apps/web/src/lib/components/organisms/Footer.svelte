<script lang="ts">
  import { resolve } from '$app/paths';
  import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
  import BrandMark from '#lib/components/atoms/BrandMark.svelte';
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

      <nav class="st-footer__links" aria-label="Footer navigation">
        <a href={resolve('/learn')} class="st-footer__link">Learn</a>
        <a href={resolve('/login')} class="st-footer__link">Sign In</a>
        <a href={resolve('/signup')} class="st-footer__link">Get Started</a>
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a
          href={OPEN_SOURCE_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          class="st-footer__link"
        >
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
          Open Source
        </a>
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
    max-width: 38ch;
  }

  .st-footer__tagline {
    font-size: 14px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .st-footer__links {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 18px;
    padding-top: 4px;
  }

  .st-footer__link {
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-secondary);
    transition: color 140ms ease;
  }

  .st-footer__link:hover {
    color: var(--color-text);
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
  }

  @media (prefers-reduced-motion: reduce) {
    .st-footer__link {
      transition: none;
    }
  }
</style>
