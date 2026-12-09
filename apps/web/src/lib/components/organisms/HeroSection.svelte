<script lang="ts">
  import type { Snippet } from 'svelte';
  import { resolve } from '$app/paths';
  import { ArrowRight, Pi } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';

  type Props = {
    class?: string;
    children?: Snippet;
  };

  let { class: className = '', children }: Props = $props();

  const learnHref = resolve('/learn');
  const subjectsHref = `${resolve('/')}#subjects`;
</script>

<div class="hero-block {className}">
  <section class="hero" aria-label="Introduction">
    <h1 class="hero__title">Master STEM, languages, and art from beginner to graduate level.</h1>

    <p class="hero__lead">
      StudyTree is an open-source educational platform designed for structured learning across every
      developmental stage. We also help you fill in your knowledge gaps.
    </p>

    <div class="hero__ctas">
      <Button variant="primary" size="lg" fullWidth href={learnHref}>
        <span>Start Learning</span>
        <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
      </Button>

      <Button variant="outline" size="lg" fullWidth href={subjectsHref}>
        <span>Browse Subjects</span>
      </Button>
    </div>
  </section>

  <section class="showcase-frame" data-surface="study" aria-label="Interactive Lesson Preview">
    {#if children}
      {@render children()}
    {:else}
      <div class="showcase-card">
        <span class="showcase-card__icon" aria-hidden="true">
          <Pi size={24} strokeWidth={1.75} />
        </span>
        <h2 class="showcase-card__title">Interactive lessons are on the way</h2>
        <p class="showcase-card__sub">
          Start learning today. Try out one of our lessons now, or explore the curriculum roadmap
          below. We're actively adding more for you to learn.
        </p>
        <div class="showcase-card__cta">
          <Button variant="primary" size="lg" href={learnHref}>
            <span>Learn Mathematics</span>
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </div>
    {/if}
  </section>
</div>

<style>
  .hero-block {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 44px;
  }

  .hero {
    width: 100%;
    max-width: 760px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 20px;
  }

  .hero__title {
    font-family: var(--font-display);
    font-size: var(--font-size-hero);
    font-weight: 700;
    line-height: 1.12;
    letter-spacing: -0.035em;
    color: var(--color-text);
    max-width: 22ch;
    text-wrap: balance;
  }

  .hero__lead {
    font-size: var(--font-size-lg);
    font-weight: 400;
    line-height: 1.6;
    letter-spacing: -0.005em;
    color: var(--color-text-secondary);
    max-width: 58ch;
  }

  .hero__ctas {
    margin-top: var(--space-xs);
    display: grid;
    grid-template-columns: repeat(2, minmax(190px, 1fr));
    gap: var(--space-sm);
    width: 100%;
    max-width: 420px;
  }

  .showcase-frame {
    width: 100%;
    max-width: 980px;
    aspect-ratio: 16 / 9;
    border-radius: var(--radius-xl);
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    background-image: radial-gradient(
      color-mix(in srgb, var(--color-text) 7%, transparent) 1px,
      transparent 1px
    );
    background-size: 24px 24px;
    box-shadow: var(--shadow-md);
    padding: 40px var(--space-xl);
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    overflow: hidden;
  }

  .showcase-card {
    width: 100%;
    max-width: 560px;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 36px var(--space-xl);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 14px;
    box-shadow: var(--shadow-sm);
  }

  .showcase-card__icon {
    width: 48px;
    height: 48px;
    border-radius: var(--radius-md);
    border: 1px solid var(--color-brand-subtle-border);
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .showcase-card__title {
    font-family: var(--font-display);
    font-size: 1.75rem;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .showcase-card__sub {
    font-size: 0.9375rem;
    line-height: 1.6;
    color: var(--color-text-secondary);
    max-width: 48ch;
  }

  .showcase-card__cta {
    margin-top: 6px;
  }

  @media (max-width: 640px) {
    .hero-block {
      gap: var(--space-xl);
    }

    .hero__title {
      font-size: 2rem;
      line-height: 1.16;
    }

    .hero__lead {
      font-size: var(--font-size-base);
    }

    .hero__ctas {
      grid-template-columns: 1fr;
      max-width: 100%;
    }

    .showcase-frame {
      aspect-ratio: auto;
      min-height: 350px;
      border-radius: var(--radius-lg);
      padding: var(--space-lg) 18px;
    }

    .showcase-card {
      padding: var(--space-lg) 18px;
      gap: var(--space-sm);
    }

    .showcase-card__title {
      font-size: 1.375rem;
    }

    .showcase-card__sub {
      font-size: var(--font-size-sm);
    }

    .showcase-card__cta,
    .showcase-card__cta :global(.btn) {
      width: 100%;
    }
  }
</style>
