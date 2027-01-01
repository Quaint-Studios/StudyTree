<script lang="ts">
  import { ArrowLeft, ArrowRight, Check, Info, RotateCcw } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import CelebrationVfx from '#lib/components/atoms/CelebrationVfx.svelte';

  type DockMode = 'example' | 'active' | 'feedback';

  type Props = {
    variant?: 'sheet' | 'inline' | 'dock';
    dockMode?: DockMode;
    compactWidth?: boolean;
    visible?: boolean;
    tone?: 'success' | 'miss';
    title?: string;
    subtitle?: string;
    nextLabel?: string;
    nextId?: string;
    isRetry?: boolean;
    secondaryLabel?: string;
    secondaryId?: string;
    secondaryIcon?: 'rotate' | 'none';
    burstTriggerKey?: number;
    onNext?: () => void;
    onSecondary?: () => void;
    canSubmit?: boolean;
    submitLabel?: string;
    submitId?: string;
    submitArmed?: boolean;
    onSubmit?: () => void;
    exampleStep?: number;
    exampleTotalSteps?: number;
    examplePrimaryLabel?: string;
    examplePrimaryId?: string;
    onExampleNext?: () => void;
    onExampleBack?: () => void;
    class?: string;
  };

  let {
    variant = 'sheet',
    dockMode = 'feedback',
    compactWidth = false,
    visible = true,
    tone = 'success',
    title = '',
    subtitle,
    nextLabel = 'Next',
    nextId,
    isRetry = false,
    secondaryLabel,
    secondaryId,
    secondaryIcon = 'rotate',
    burstTriggerKey = 0,
    onNext,
    onSecondary,
    canSubmit = false,
    submitLabel = 'Check',
    submitId,
    submitArmed = false,
    onSubmit,
    exampleStep = 1,
    exampleTotalSteps = 2,
    examplePrimaryLabel = 'Start Practice',
    examplePrimaryId,
    onExampleNext,
    onExampleBack,
    class: className = '',
  }: Props = $props();

  const isMiss = $derived(tone === 'miss');
  const safeExampleTotal = $derived(Math.max(1, Math.trunc(exampleTotalSteps)));
  const safeExampleStep = $derived(
    Math.min(safeExampleTotal, Math.max(1, Math.trunc(exampleStep))),
  );
  const exampleStepIndices = $derived(Array.from({ length: safeExampleTotal }, (_, idx) => idx));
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

{#if variant === 'dock'}
  <div
    class="action-dock {className}"
    class:is-correct={dockMode === 'feedback' && !isMiss}
    class:is-miss={dockMode === 'feedback' && isMiss}
    data-dock-mode={dockMode}
  >
    <div class="action-dock__inner" class:action-dock__inner--compact={compactWidth}>
      {#if dockMode === 'example'}
        <div class="dock-example-row">
          <div class="dock-example-steps" aria-label="Step {safeExampleStep} of {safeExampleTotal}">
            {#each exampleStepIndices as stepIdx (stepIdx)}
              <span
                class="dock-step-dot"
                class:is-active={stepIdx + 1 === safeExampleStep}
                class:is-done={stepIdx + 1 < safeExampleStep}
                aria-hidden="true"
              ></span>
            {/each}
            <span class="dock-step-label">Step {safeExampleStep} of {safeExampleTotal}</span>
          </div>

          <Button
            variant="primary"
            size="lg"
            id={examplePrimaryId}
            class="dock-primary-btn dock-example-cta"
            onclick={onExampleNext}
          >
            <span>{examplePrimaryLabel}</span>
            <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
          </Button>

          <div class="dock-example-back-slot">
            {#if safeExampleStep > 1 && onExampleBack}
              <Button variant="outline" size="md" class="dock-example-back" onclick={onExampleBack}>
                <ArrowLeft size={15} strokeWidth={2.2} aria-hidden="true" />
                <span>Step Back</span>
              </Button>
            {/if}
          </div>
        </div>
      {:else if dockMode === 'active'}
        <Button
          variant="primary"
          size="lg"
          id={submitId}
          disabled={!canSubmit}
          class="dock-primary-btn dock-check-btn {submitArmed ? 'dock-check-btn--armed' : ''}"
          onclick={onSubmit}
        >
          {submitLabel}
        </Button>
      {:else}
        <div class="dock-feedback" role="status" aria-live="polite">
          <div class="dock-feedback-copy">
            <div
              class="dock-icon {isMiss ? 'dock-icon--miss' : 'dock-icon--correct'}"
              aria-hidden="true"
            >
              {#if isMiss}
                <Info size={20} strokeWidth={2.4} />
              {:else}
                <Check size={20} strokeWidth={3} />
                {#if burstTriggerKey > 0}
                  <CelebrationVfx kind="burst" compact={true} triggerKey={burstTriggerKey} />
                {/if}
              {/if}
            </div>

            <div class="dock-text">
              <div class="dock-title {isMiss ? 'dock-title--miss' : 'dock-title--correct'}">
                {title}
              </div>
              {#if subtitle}
                <div class="dock-body">{subtitle}</div>
              {/if}
            </div>
          </div>

          <div class="dock-actions">
            {#if secondaryLabel && onSecondary}
              <Button
                variant="outline"
                size="md"
                id={secondaryId}
                class="dock-secondary-btn"
                onclick={onSecondary}
              >
                {#if secondaryIcon === 'rotate'}
                  <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
                {/if}
                <span>{secondaryLabel}</span>
              </Button>
            {/if}

            <Button
              variant="primary"
              size="lg"
              id={nextId}
              class="dock-primary-btn"
              onclick={onNext}
            >
              {#if isRetry}
                <RotateCcw size={16} strokeWidth={2.3} aria-hidden="true" />
                <span>{nextLabel}</span>
              {:else}
                <span>{nextLabel}</span>
                <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
              {/if}
            </Button>
          </div>
        </div>
      {/if}
    </div>
  </div>
{:else if variant === 'inline'}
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
  /* Unified Full-Width Dock Variant */
  .action-dock {
    width: 100%;
    height: 104px;
    flex-shrink: 0;
    border-top: 1.5px solid var(--color-border);
    background-color: var(--color-surface);
    padding: 0 24px;
    display: flex;
    align-items: center;
    transition:
      background-color 180ms ease,
      border-color 180ms ease;
  }

  .action-dock.is-correct {
    background-color: var(--color-success-subtle);
    border-top-color: var(--color-success-border);
  }

  .action-dock.is-miss {
    background-color: var(--color-miss-bg);
    border-top-color: var(--color-miss-border);
  }

  .action-dock__inner {
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
  }

  .action-dock__inner--compact {
    max-width: 600px;
  }

  .action-dock :global(.dock-primary-btn) {
    min-height: 52px;
    height: 52px;
    padding: 0 24px 2px;
    font-family: var(--font-display);
    font-size: 16.5px;
    font-weight: 700;
    border-radius: var(--radius-md);
  }

  .action-dock :global(.dock-check-btn) {
    width: 100%;
    max-width: 240px;
  }

  .action-dock :global(.dock-check-btn--armed) {
    box-shadow:
      0 0 0 3px var(--color-focus-ring),
      inset 0 1px 0 var(--color-btn-primary-sheen),
      inset 0 -2.5px 0 var(--color-btn-primary-lip),
      var(--color-btn-primary-shadow);
  }

  .action-dock :global(.dock-secondary-btn),
  .action-dock :global(.dock-example-back) {
    min-height: 44px;
    height: 44px;
    padding: 0 16px 2px;
    font-size: 14px;
  }

  .dock-example-row {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
  }

  .dock-example-steps {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    justify-self: start;
  }

  .dock-step-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: var(--color-border);
    transition:
      background-color 160ms ease,
      width 160ms ease;
  }

  .dock-step-dot.is-active {
    width: 22px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand);
  }

  .dock-step-dot.is-done {
    background-color: var(--color-brand-border);
  }

  .dock-step-label {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-muted);
    margin-left: 4px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .action-dock :global(.dock-example-cta) {
    min-width: 210px;
    justify-self: center;
  }

  .dock-example-back-slot {
    justify-self: end;
    display: flex;
    align-items: center;
  }

  .dock-feedback {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .dock-feedback-copy {
    display: flex;
    align-items: center;
    gap: 22px;
    min-width: 0;
    flex: 1 1 auto;
  }

  .dock-icon {
    position: relative;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-full);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .dock-icon--correct {
    background-color: rgba(126, 207, 88, 0.22);
    color: var(--color-success-icon);
  }

  .dock-icon--miss {
    background-color: rgba(217, 119, 6, 0.16);
    color: var(--color-miss-icon);
  }

  .dock-text {
    min-width: 0;
  }

  .dock-title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    line-height: 1.2;
  }

  .dock-title--correct {
    color: var(--color-success-fg);
  }

  .dock-title--miss {
    color: var(--color-miss-fg);
  }

  .dock-body {
    font-family: var(--font-sans);
    font-size: 14.5px;
    font-weight: 500;
    line-height: 1.34;
    color: var(--color-text);
    margin-top: 2px;
  }

  .dock-actions {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  /* Sheet & Inline Variants */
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
    .action-dock {
      height: 144px;
      padding: 10px 14px 12px;
    }

    .action-dock :global(.dock-check-btn) {
      max-width: 100%;
    }

    .dock-example-row {
      grid-template-columns: 1fr;
      justify-items: center;
      gap: 8px;
    }

    .dock-example-steps {
      justify-self: center;
    }

    .action-dock :global(.dock-example-cta) {
      width: 100%;
      min-width: 0;
    }

    .dock-example-back-slot {
      display: none;
    }

    .dock-feedback {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }

    .dock-feedback-copy {
      gap: 20px;
    }

    .dock-title {
      font-size: 16px;
    }

    .dock-body {
      font-size: 14px;
      line-height: 1.26;
    }

    .dock-actions {
      width: 100%;
    }

    .dock-actions :global(.dock-primary-btn) {
      flex: 1 1 auto;
    }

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
    .action-dock {
      height: 134px;
      padding: 8px 10px;
      border-top: none;
      border: 1.5px solid var(--color-border);
      border-radius: var(--radius-lg);
    }

    .action-dock.is-correct {
      border-color: var(--color-success-border);
    }

    .action-dock.is-miss {
      border-color: var(--color-miss-border);
    }

    .action-dock :global(.dock-check-btn) {
      max-width: 100%;
    }

    .dock-example-row {
      grid-template-columns: 1fr;
      justify-items: center;
      gap: 8px;
    }

    .dock-example-steps {
      justify-self: center;
    }

    .action-dock :global(.dock-example-cta) {
      width: 100%;
      min-width: 0;
    }

    .dock-example-back-slot {
      display: none;
    }

    .dock-feedback {
      flex-direction: column;
      align-items: stretch;
      gap: 8px;
    }

    .dock-feedback-copy {
      gap: 16px;
    }

    .dock-title {
      font-size: 15px;
    }

    .dock-body {
      font-size: 14px;
      line-height: 1.22;
      display: -webkit-box;
      line-clamp: 2;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .dock-actions {
      width: 100%;
    }

    .dock-actions :global(.dock-primary-btn) {
      flex: 1 1 auto;
      min-height: 44px;
      height: 44px;
      padding: 0 14px 2px;
      font-size: 15px;
    }

    .action-dock :global(.dock-secondary-btn) {
      padding: 0 10px 2px;
      font-size: 14px;
    }

    .reserved-footer-dock {
      display: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .action-dock,
    .dock-step-dot,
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
