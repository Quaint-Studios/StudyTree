<script lang="ts">
  import type { Snippet } from 'svelte';
  import { resolve } from '$app/paths';
  import { ArrowLeft, Eye, Pause } from '@lucide/svelte';
  import LessonProgressBar from '#lib/components/atoms/LessonProgressBar.svelte';
  import SegmentedControl, {
    type SegmentedOption,
  } from '#lib/components/atoms/SegmentedControl.svelte';

  type DisplayMode = 'flash' | 'steady';

  type Props = {
    title: string;
    mobileTitle?: string;
    meta: string;
    current: number;
    total: number;
    steadyMode?: boolean;
    exitHref?: string;
    overviewHref?: string | null;
    animateSheen?: boolean;
    highlightControlKey?: number;
    onToggleSteady?: (enabled: boolean) => void;
    rightControls?: Snippet;
    class?: string;
  };

  const DISPLAY_MODE_OPTIONS: readonly SegmentedOption<DisplayMode>[] = [
    { value: 'flash', label: 'Flash' },
    { value: 'steady', label: 'Steady' },
  ];

  function normalizeSafeInternalPath(href: string | null | undefined): string | null {
    if (typeof href !== 'string') {
      return null;
    }
    const trimmed = href.trim();
    if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
      return null;
    }
    return trimmed;
  }

  function splitInternalPath(path: string): { readonly pathname: string; readonly query: string } {
    const queryIndex = path.indexOf('?');
    if (queryIndex === -1) {
      return { pathname: path, query: '' };
    }
    return {
      pathname: path.slice(0, queryIndex),
      query: path.slice(queryIndex),
    };
  }

  let {
    title,
    mobileTitle,
    meta,
    current,
    total,
    steadyMode,
    exitHref = '/learn',
    overviewHref = null,
    animateSheen = true,
    highlightControlKey = 0,
    onToggleSteady,
    rightControls,
    class: className = '',
  }: Props = $props();

  const safeExitPath = $derived(normalizeSafeInternalPath(exitHref) ?? '/learn');
  const exitParts = $derived(splitInternalPath(safeExitPath));
  const exitPathname = $derived(exitParts.pathname);
  const exitQuery = $derived(exitParts.query);
  const safeOverviewPath = $derived(normalizeSafeInternalPath(overviewHref));
  const overviewParts = $derived(safeOverviewPath ? splitInternalPath(safeOverviewPath) : null);
  const resolvedExitHref = $derived(`${resolve(exitPathname as '/')}${exitQuery}`);
  const resolvedOverviewHref = $derived(
    overviewParts ? `${resolve(overviewParts.pathname as '/')}${overviewParts.query}` : null,
  );
  const isLearnHomeExit = $derived(exitPathname === '/learn' || exitPathname === '/');
  const isPlaytestExit = $derived(exitPathname === '/try');

  const isSteady = $derived(steadyMode === true);
  const modeValue = $derived<DisplayMode>(isSteady ? 'steady' : 'flash');
  const mobileModeLabel = $derived(isSteady ? 'Steady view' : 'Quick flash');
  const exitLabel = $derived(
    isPlaytestExit ? 'Parent Guide' : isLearnHomeExit ? 'Learn' : 'Overview',
  );
  const exitAriaLabel = $derived(
    isPlaytestExit ? 'Back to Parent Guide' : isLearnHomeExit ? 'Back to Learn' : 'Lesson overview',
  );
  const showOverviewLink = $derived(
    resolvedOverviewHref !== null && overviewParts?.pathname !== exitPathname,
  );

  function handleModeChange(next: DisplayMode) {
    onToggleSteady?.(next === 'steady');
  }

  function handleMobileToggle() {
    onToggleSteady?.(!isSteady);
  }
</script>

<header class="lesson-header {className}">
  <div class="lesson-header__top">
    <div class="lesson-header__left">
      <!-- eslint-disable svelte/no-navigation-without-resolve -->
      <a href={resolvedExitHref} class="exit-link" aria-label={exitAriaLabel}>
        <span class="exit-link__arrow" aria-hidden="true">
          <ArrowLeft size={16} strokeWidth={1.85} />
        </span>
        <span class="exit-link__label">{exitLabel}</span>
      </a>
      {#if showOverviewLink && resolvedOverviewHref}
        <a href={resolvedOverviewHref} class="overview-link" aria-label="Lesson overview">
          Lesson overview
        </a>
      {/if}
      <!-- eslint-enable svelte/no-navigation-without-resolve -->
    </div>

    <div class="lesson-header__center">
      {#if mobileTitle && mobileTitle !== title}
        <span class="lesson-header__title lesson-header__title--desktop">{title}</span>
        <span class="lesson-header__title lesson-header__title--mobile">{mobileTitle}</span>
      {:else}
        <span class="lesson-header__title">{title}</span>
      {/if}
      <span class="lesson-header__meta">{meta}</span>
    </div>

    <div class="lesson-header__right">
      {#if rightControls}
        {@render rightControls()}
      {:else if steadyMode !== undefined}
        <div class="mode-control-wrap mode-control-wrap--desktop">
          <SegmentedControl
            options={DISPLAY_MODE_OPTIONS}
            value={modeValue}
            ariaLabel="Display timing"
            size="compact"
            onchange={handleModeChange}
            class="mode-seg {isSteady ? 'mode-seg--steady' : ''}"
          >
            {#snippet icon(opt)}
              {#if opt.value === 'flash'}
                <Eye size={14} strokeWidth={1.85} aria-hidden="true" />
              {:else}
                <Pause size={13} strokeWidth={1.85} aria-hidden="true" />
              {/if}
            {/snippet}
          </SegmentedControl>
          {#if highlightControlKey > 0}
            {#key highlightControlKey}
              <span class="mode-highlight-ring" aria-hidden="true"></span>
            {/key}
          {/if}
        </div>

        <div class="mode-control-wrap mode-control-wrap--mobile">
          <button
            type="button"
            class="mobile-mode-btn {isSteady ? 'mobile-mode-btn--steady' : ''}"
            aria-pressed={isSteady}
            aria-label={mobileModeLabel}
            onclick={handleMobileToggle}
          >
            {#if isSteady}
              <Pause size={17} strokeWidth={1.85} aria-hidden="true" />
            {:else}
              <Eye size={17} strokeWidth={1.85} aria-hidden="true" />
            {/if}
          </button>
          {#if highlightControlKey > 0}
            {#key highlightControlKey}
              <span class="mode-highlight-ring" aria-hidden="true"></span>
            {/key}
          {/if}
        </div>
      {/if}
    </div>
  </div>

  <div class="lesson-header__progress">
    <LessonProgressBar {current} {total} {animateSheen} />
  </div>
</header>

<style>
  .lesson-header {
    width: 100%;
    border-bottom: 1px solid var(--color-border-subtle);
    background-color: var(--color-navbar);
    flex-shrink: 0;
  }

  .lesson-header__top {
    max-width: 820px;
    margin: 0 auto;
    min-height: 64px;
    padding: 8px 18px 6px;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 10px;
  }

  .lesson-header__left {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 6px;
    min-width: 0;
  }

  .lesson-header__center {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 0;
  }

  .lesson-header__title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    color: var(--color-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .lesson-header__title--mobile {
    display: none;
  }

  .lesson-header__meta {
    font-size: 12px;
    font-weight: 500;
    color: var(--color-text-muted);
    white-space: nowrap;
  }

  .lesson-header__right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
  }

  .exit-link {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 44px;
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    color: var(--color-text-secondary);
    font-size: 14px;
    font-weight: 600;
    text-decoration: none;
    border: 1px solid transparent;
    transition:
      background-color 140ms ease,
      color 140ms ease,
      border-color 140ms ease;
  }

  .exit-link__arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: transform 160ms ease;
  }

  .exit-link:hover {
    background-color: var(--color-surface-hover);
    border-color: var(--color-border);
    color: var(--color-text);
  }

  .exit-link:hover .exit-link__arrow {
    transform: translateX(-2.5px);
  }

  .exit-link:active {
    transform: translateY(1px);
  }

  .exit-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .overview-link {
    display: inline-flex;
    align-items: center;
    min-width: 44px;
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    color: var(--color-text-muted);
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    text-decoration: none;
    border: 1px solid transparent;
    transition:
      background-color 140ms ease,
      color 140ms ease,
      border-color 140ms ease;
  }

  .overview-link:hover {
    background-color: var(--color-surface-hover);
    border-color: var(--color-border);
    color: var(--color-text);
  }

  .overview-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .mode-control-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
  }

  .mode-control-wrap--mobile {
    display: none;
  }

  .mode-control-wrap--desktop :global(.mode-seg) {
    width: auto;
    height: auto;
    min-height: 52px;
    gap: 2px;
    padding: 3px;
  }

  .mode-control-wrap--desktop :global(.mode-seg .seg-opt) {
    min-width: 44px;
    min-height: 44px;
    padding: 0 12px;
    gap: 5px;
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .mode-control-wrap--desktop :global(.mode-seg .seg-opt--active) {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border-color: var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2px 0 var(--color-btn-outline-lip);
  }

  .mode-control-wrap--desktop :global(.mode-seg--steady .seg-opt--active) {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -2px 0 var(--color-btn-selected-lip);
  }

  .mobile-mode-btn {
    width: 44px;
    height: 44px;
    min-width: 44px;
    min-height: 44px;
    border-radius: var(--radius-sm);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease,
      border-color var(--transition-fast),
      color var(--transition-fast);
  }

  .mobile-mode-btn:hover {
    background-color: var(--color-btn-outline-hover);
  }

  .mobile-mode-btn--steady {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -2.5px 0 var(--color-btn-selected-lip),
      var(--color-btn-selected-shadow);
  }

  .mobile-mode-btn--steady:hover {
    background-color: var(--color-btn-selected-hover);
  }

  .mobile-mode-btn:active {
    transform: translateY(1px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
  }

  .mobile-mode-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .mode-highlight-ring {
    position: absolute;
    inset: 0;
    border-radius: var(--radius-sm);
    pointer-events: none;
    animation: gentle-teach-ring 1050ms ease-out 1;
  }

  @keyframes gentle-teach-ring {
    0% {
      box-shadow: 0 0 0 0 rgba(126, 207, 88, 0.55);
    }
    70% {
      box-shadow: 0 0 0 8px rgba(126, 207, 88, 0);
    }
    100% {
      box-shadow: none;
    }
  }

  .lesson-header__progress {
    max-width: 820px;
    margin: 0 auto;
    padding: 3px 18px 11px;
  }

  @media (max-width: 640px) {
    .lesson-header__top {
      min-height: 56px;
      padding: 6px 12px 4px;
    }

    .lesson-header__title--desktop {
      display: none;
    }

    .lesson-header__title--mobile {
      display: inline;
    }

    .lesson-header__meta,
    .exit-link__label,
    .overview-link {
      display: none;
    }

    .exit-link {
      width: 44px;
      height: 44px;
      min-width: 44px;
      min-height: 44px;
      padding: 0;
      justify-content: center;
    }

    .lesson-header__progress {
      padding: 3px 12px 9px;
    }
  }

  @media (max-width: 639.98px) {
    .mode-control-wrap--desktop {
      display: none;
    }

    .mode-control-wrap--mobile {
      display: inline-flex;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .lesson-header__top {
      min-height: 52px;
      padding: 4px 16px 3px;
    }

    .lesson-header__progress {
      padding: 2px 16px 6px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .exit-link,
    .exit-link__arrow,
    .overview-link,
    .mobile-mode-btn {
      transition: none;
    }

    .exit-link:hover .exit-link__arrow,
    .exit-link:active,
    .mobile-mode-btn:active {
      transform: none;
    }

    .mode-highlight-ring {
      display: none;
      animation: none;
    }
  }
</style>
