<script lang="ts">
  import { ArrowRight, Check, Info, RotateCcw } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';

  type Props = {
    variant?: 'sheet' | 'inline';
    visible?: boolean;
    tone: 'success' | 'miss';
    title: string;
    subtitle?: string;
    nextLabel?: string;
    isRetry?: boolean;
    onNext?: () => void;
    class?: string;
  };

  let {
    variant = 'sheet',
    visible = true,
    tone,
    title,
    subtitle,
    nextLabel = 'Next',
    isRetry = false,
    onNext,
    class: className = '',
  }: Props = $props();

  const isMiss = $derived(tone === 'miss');
</script>

{#snippet statusBody()}
  <div class="fb-left">
    <span class="fb-icon {isMiss ? 'fb-icon--miss' : 'fb-icon--check'}" aria-hidden="true">
      {#if isMiss}
        <Info size={17} strokeWidth={2.2} />
      {:else}
        <Check size={17} strokeWidth={2.6} />
      {/if}
    </span>
    <div class="fb-copy">
      <div class="fb-title">{title}</div>
      {#if subtitle}
        <div class="fb-sub">{subtitle}</div>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet nextButton()}
  <Button variant="primary" size="md" class="fb-next-btn" onclick={onNext}>
    {#if isRetry}
      <RotateCcw size={16} strokeWidth={2.3} aria-hidden="true" />
      <span>{nextLabel}</span>
    {:else}
      <span>{nextLabel}</span>
      <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
    {/if}
  </Button>
{/snippet}

{#if variant === 'inline'}
  {#if visible}
    <div
      class="fb-card-inline {isMiss ? 'fb-card-inline--miss' : ''} {className}"
      role="status"
      aria-live="polite"
    >
      {@render statusBody()}
      <div class="fb-inline-action">
        {@render nextButton()}
      </div>
    </div>
  {/if}
{:else}
  <div class="reserved-footer-dock {className}">
    <div
      class="fb-sheet {visible ? 'fb-sheet--visible' : ''} {isMiss ? 'fb-sheet--miss' : ''}"
      role="status"
      aria-live="polite"
      aria-hidden={!visible}
    >
      {#if visible}
        <div class="fb-sheet__inner">
          {@render statusBody()}
          <div class="fb-sheet__action">
            {@render nextButton()}
          </div>
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .reserved-footer-dock {
    flex-shrink: 0;
    height: 92px;
    width: 100%;
    position: relative;
    overflow: hidden;
  }

  .fb-sheet {
    position: absolute;
    inset: 0;
    padding: 14px 20px;
    border-top: 1.5px solid var(--color-success-border);
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    display: flex;
    align-items: center;
    transform: translateY(104%);
    opacity: 0;
    pointer-events: none;
    transition:
      transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 160ms ease;
  }

  .fb-sheet--visible {
    transform: translateY(0);
    opacity: 1;
    pointer-events: auto;
  }

  .fb-sheet--miss {
    border-top-color: var(--color-miss-border);
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
  }

  .fb-sheet__inner {
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }

  .fb-sheet__action {
    flex-shrink: 0;
  }

  .fb-card-inline {
    width: 100%;
    border-radius: var(--radius-lg);
    padding: 16px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
    border: 1.5px solid var(--color-success-border);
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
  }

  .fb-card-inline--miss {
    border-color: var(--color-miss-border);
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
  }

  .fb-inline-action :global(.fb-next-btn) {
    width: 100%;
  }

  .fb-left {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    min-width: 0;
  }

  .fb-copy {
    min-width: 0;
  }

  .fb-icon {
    width: 28px;
    height: 28px;
    border-radius: var(--radius-full);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-success-icon);
    background-color: rgba(126, 207, 88, 0.18);
  }

  .fb-icon--miss {
    color: var(--color-miss-icon);
    background-color: rgba(217, 119, 6, 0.16);
  }

  .fb-icon--check :global(svg path) {
    stroke-dasharray: 28;
    stroke-dashoffset: 28;
    animation: draw-check 320ms cubic-bezier(0.22, 1, 0.36, 1) 80ms forwards;
  }

  @keyframes draw-check {
    to {
      stroke-dashoffset: 0;
    }
  }

  .fb-title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    line-height: 1.2;
  }

  .fb-sub {
    font-size: 13px;
    font-weight: 500;
    opacity: 0.92;
    margin-top: 2px;
  }

  .fb-sheet__action :global(.fb-next-btn),
  .fb-inline-action :global(.fb-next-btn) {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    padding: 0 22px;
    border-radius: 11px;
    gap: 7px;
  }

  @media (max-width: 640px) {
    .reserved-footer-dock {
      height: 136px;
    }

    .fb-sheet {
      padding: 10px 16px;
    }

    .fb-sheet__inner {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }

    .fb-sub {
      line-height: 1.3;
    }

    .fb-sheet__action :global(.fb-next-btn) {
      width: 100%;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .reserved-footer-dock {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .fb-sheet {
      transition: none;
    }

    .fb-icon--check :global(svg path) {
      animation: none;
      stroke-dasharray: none;
      stroke-dashoffset: 0;
    }
  }
</style>
