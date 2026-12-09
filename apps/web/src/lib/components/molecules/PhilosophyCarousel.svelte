<script lang="ts">
  import {
    BookCheck,
    ChevronLeft,
    ChevronRight,
    GraduationCap,
    Layers,
    Wrench,
  } from '@lucide/svelte';
  import { LANDING_PILLARS } from '#lib/domain/curriculum/catalog.ts';

  type Props = {
    class?: string;
  };

  let { class: className = '' }: Props = $props();

  let currentIndex = $state(0);
  let isPaused = $state(false);

  const currentSlide = $derived(LANDING_PILLARS[currentIndex]);

  const next = () => {
    currentIndex = (currentIndex + 1) % LANDING_PILLARS.length;
  };

  const prev = () => {
    currentIndex = (currentIndex - 1 + LANDING_PILLARS.length) % LANDING_PILLARS.length;
  };

  const goTo = (index: number) => {
    currentIndex = index;
  };

  // Auto-advance every 6.5s when not hovered.
  $effect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      next();
    }, 6500);

    return () => clearInterval(timer);
  });
</script>

<div
  class="philosophy-carousel {className}"
  onmouseenter={() => (isPaused = true)}
  onmouseleave={() => (isPaused = false)}
  role="region"
  aria-roledescription="carousel"
  aria-label="StudyTree Learning Philosophy"
>
  <div class="carousel__header">
    <div class="carousel__icon-box" aria-hidden="true">
      {#if currentSlide?.icon === 'layers'}
        <Layers size={24} strokeWidth={1.75} />
      {:else if currentSlide?.icon === 'wrench'}
        <Wrench size={24} strokeWidth={1.75} />
      {:else if currentSlide?.icon === 'graduation-cap'}
        <GraduationCap size={24} strokeWidth={1.75} />
      {:else}
        <BookCheck size={24} strokeWidth={1.75} />
      {/if}
    </div>

    <div class="carousel__controls">
      <button type="button" class="carousel__nav-btn" onclick={prev} aria-label="Previous slide">
        <ChevronLeft size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>

      <button type="button" class="carousel__nav-btn" onclick={next} aria-label="Next slide">
        <ChevronRight size={20} strokeWidth={1.75} aria-hidden="true" />
      </button>
    </div>
  </div>

  <div class="carousel__stage">
    {#each LANDING_PILLARS as slide, i (slide.id)}
      <div
        class="carousel__slide"
        class:carousel__slide--active={i === currentIndex}
        aria-hidden={i !== currentIndex}
      >
        <h3 class="carousel__title">{slide.title}</h3>
        <p class="carousel__description">{slide.description}</p>

        <div class="carousel__highlight-box">
          <span class="carousel__highlight-dot" aria-hidden="true"></span>
          <span class="carousel__highlight-text">{slide.highlight}</span>
        </div>
      </div>
    {/each}
  </div>

  <div class="carousel__indicators" role="tablist" aria-label="Slide Selector">
    {#each LANDING_PILLARS as slide, i (slide.id)}
      <button
        type="button"
        role="tab"
        class="carousel__indicator-tab"
        class:carousel__indicator-tab--active={i === currentIndex}
        onclick={() => goTo(i)}
        aria-selected={i === currentIndex}
        aria-label="Slide {i + 1}: {slide.tag}"
      >
        <span class="carousel__indicator-bar"></span>
      </button>
    {/each}
  </div>
</div>

<style>
  .philosophy-carousel {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    width: 100%;
    max-width: 580px;
    height: 400px;
    min-height: 400px;
    max-height: 400px;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: var(--space-xl);
    box-shadow: var(--shadow-sm);
    box-sizing: border-box;
    transition: border-color var(--transition-normal);
    overflow: hidden;
  }

  .philosophy-carousel:hover {
    border-color: var(--color-brand-focus-border);
  }

  .carousel__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    margin-bottom: var(--space-md);
    flex-shrink: 0;
  }

  .carousel__icon-box {
    width: 3.25rem;
    height: 3.25rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-md);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    flex-shrink: 0;
  }

  .carousel__controls {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
  }

  .carousel__nav-btn {
    width: 2.25rem;
    height: 2.25rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: var(--radius-full);
    border: 1px solid var(--color-border);
    background-color: var(--color-surface);
    color: var(--color-text-secondary);
    cursor: pointer;
    transition:
      background-color var(--transition-fast),
      border-color var(--transition-fast),
      color var(--transition-fast);
  }

  .carousel__nav-btn:hover {
    background-color: var(--color-surface-hover);
    border-color: var(--color-brand);
    color: var(--color-brand-subtle-fg);
  }

  .carousel__nav-btn:focus-visible,
  .carousel__indicator-tab:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .carousel__stage {
    position: relative;
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
    flex: 1;
    min-height: 0;
    padding: var(--space-xs) 0;
    overflow: hidden;
  }

  .carousel__slide {
    grid-column: 1;
    grid-row: 1;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    gap: var(--space-sm);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
      opacity var(--transition-normal),
      visibility var(--transition-normal);
  }

  .carousel__slide--active {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
  }

  .carousel__title {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(1.25rem, 1.6vw, 1.45rem);
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.025em;
    color: var(--color-text);
    min-height: 2.5em;
    display: flex;
    align-items: flex-start;
  }

  .carousel__description {
    margin: 0;
    font-size: clamp(0.925rem, 1.05vw, 0.975rem);
    line-height: 1.6;
    color: var(--color-text-secondary);
    min-height: 6.4em;
  }

  .carousel__highlight-box {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    border-radius: var(--radius-md);
    padding: 0.55rem 0.95rem;
    margin-top: var(--space-2xs);
    width: fit-content;
    box-sizing: border-box;
  }

  .carousel__highlight-dot {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-dot);
    flex-shrink: 0;
  }

  .carousel__highlight-text {
    font-family: var(--font-sans);
    font-size: var(--font-size-xs);
    font-weight: 600;
    color: var(--color-text);
    letter-spacing: 0.01em;
  }

  .carousel__indicators {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    padding-top: var(--space-md);
    margin-top: auto;
    flex-shrink: 0;
  }

  .carousel__indicator-tab {
    flex: 1;
    height: 1.25rem;
    display: flex;
    align-items: center;
    background: transparent;
    border: none;
    cursor: pointer;
    padding: 0;
  }

  .carousel__indicator-bar {
    width: 100%;
    height: 3.5px;
    border-radius: var(--radius-full);
    background-color: var(--color-border);
    transition: background-color var(--transition-normal);
  }

  .carousel__indicator-tab--active .carousel__indicator-bar {
    background-color: var(--color-brand);
  }

  .carousel__indicator-tab:hover .carousel__indicator-bar {
    background-color: var(--color-brand-hover);
  }

  @media (max-width: 640px) {
    .philosophy-carousel {
      padding: var(--space-lg);
      height: 460px;
      min-height: 460px;
      max-height: 460px;
    }

    .carousel__title {
      font-size: 1.2rem;
      min-height: 2.6em;
    }

    .carousel__description {
      font-size: 0.875rem;
      min-height: 6.4em;
    }

    .carousel__highlight-box {
      width: 100%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .philosophy-carousel,
    .carousel__nav-btn,
    .carousel__slide,
    .carousel__indicator-bar {
      transition: none;
    }
  }
</style>
