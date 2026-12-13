<script lang="ts">
  import type { Snippet } from 'svelte';
  import { resolve } from '$app/paths';
  import { ArrowRight } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import HeroShowcase from '#lib/components/molecules/HeroShowcase.svelte';
  import { analytics } from '#lib/client/analytics.ts';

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
      <Button
        variant="primary"
        size="lg"
        fullWidth
        href={learnHref}
        onclick={() => analytics.track('Hero CTA Click', { target: 'start_learning' })}
      >
        <span>Start Learning</span>
        <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
      </Button>

      <Button
        variant="outline"
        size="lg"
        fullWidth
        href={subjectsHref}
        onclick={() => analytics.track('Hero CTA Click', { target: 'browse_subjects' })}
      >
        <span>Browse Subjects</span>
      </Button>
    </div>
  </section>

  <section class="showcase-frame" data-surface="study" aria-label="Interactive Lesson Preview">
    {#if children}
      {@render children()}
    {:else}
      <HeroShowcase />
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
    min-height: 460px;
    border-radius: var(--radius-xl);
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    background-image: radial-gradient(
      color-mix(in srgb, var(--color-text) 7%, transparent) 1px,
      transparent 1px
    );
    background-size: 24px 24px;
    box-shadow: var(--shadow-md);
    padding: 24px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: center;
    position: relative;
    overflow: hidden;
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
      min-height: 0;
      border-radius: var(--radius-lg);
      padding: 16px 14px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .showcase-frame {
      aspect-ratio: auto;
      min-height: 306px;
      border-radius: 14px;
      padding: 12px 16px;
    }
  }
</style>
