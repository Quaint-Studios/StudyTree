<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    title: string;
    subtitle?: string;
    maxWidth?: 'sm' | 'md';
    footerLayout?: 'inline' | 'stack';
    children: Snippet;
    footer?: Snippet;
  };

  let {
    title,
    subtitle,
    maxWidth = 'sm',
    footerLayout = 'inline',
    children,
    footer,
  }: Props = $props();
</script>

<section class="auth-page" class:auth-page--md={maxWidth === 'md'}>
  <div class="auth-card">
    <header class="auth-card__head">
      <h1 class="auth-card__title">{title}</h1>
      {#if subtitle}
        <p class="auth-card__sub">{subtitle}</p>
      {/if}
    </header>

    {@render children()}

    {#if footer}
      <footer class="auth-card__foot" class:auth-card__foot--stack={footerLayout === 'stack'}>
        {@render footer()}
      </footer>
    {/if}
  </div>
</section>

<style>
  .auth-page {
    width: 100%;
    max-width: 440px;
    margin: 0 auto;
    padding: 16px 0 32px;
  }

  .auth-page--md {
    max-width: 496px;
  }

  .auth-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 32px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .auth-card__head {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .auth-card__title {
    font-family: var(--font-display);
    font-size: 28px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .auth-card__sub {
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .auth-card :global(.auth-form) {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .auth-card :global(.auth-actions) {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .auth-card__foot {
    padding-top: 18px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 14px;
    color: var(--color-text-secondary);
    text-align: center;
  }

  .auth-card__foot--stack {
    flex-direction: column;
    flex-wrap: nowrap;
    gap: 12px;
  }

  .auth-card :global(.auth-card__link) {
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .auth-card :global(.auth-card__link:hover) {
    opacity: 0.85;
  }

  .auth-card :global(.auth-card__link:focus-visible) {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  @media (max-width: 520px) {
    .auth-page {
      padding: 0 0 16px;
    }

    .auth-card {
      padding: 22px 18px;
      gap: 20px;
    }

    .auth-card__title {
      font-size: 24px;
    }
  }
</style>
