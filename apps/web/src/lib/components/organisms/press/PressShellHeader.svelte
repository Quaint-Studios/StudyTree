<script lang="ts">
  import { resolve } from '$app/paths';
  import { Code, Download } from '@lucide/svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
  import {
    PRESS_BUNDLE_URL,
    PRESS_TABS,
    PRESS_VERSION_TAG,
  } from '#lib/domain/press/press-kit-data.ts';

  type PressRouteTabId = 'kit' | 'social';

  type Props = {
    mode: 'press' | 'media';
    activeTab?: PressRouteTabId;
    onSelectTab?: (tab: PressRouteTabId) => void;
    onTrackDownload: (asset: AnalyticsEventPropsMap['Press Kit Downloaded']['asset']) => void;
  };

  let { mode, activeTab = 'kit', onSelectTab, onTrackDownload }: Props = $props();

  const PRESS_ROUTE_TABS: readonly PressRouteTabId[] = ['kit', 'social'];
  const kitTab = PRESS_TABS[0];
  const mediaTab = PRESS_TABS[1];
  const socialTab = PRESS_TABS[2];

  let kitTabEl: HTMLButtonElement | undefined = $state();
  let socialTabEl: HTMLButtonElement | undefined = $state();

  function focusTab(tabId: PressRouteTabId) {
    if (tabId === 'kit') {
      kitTabEl?.focus();
    } else {
      socialTabEl?.focus();
    }
  }

  function handleTabKeydown(event: KeyboardEvent, currentTab: PressRouteTabId) {
    const currentIndex = PRESS_ROUTE_TABS.indexOf(currentTab);
    const count = PRESS_ROUTE_TABS.length;
    let targetIndex: number;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      targetIndex = (currentIndex + 1) % count;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      targetIndex = (currentIndex - 1 + count) % count;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = count - 1;
    } else {
      return;
    }

    event.preventDefault();
    const targetTab = PRESS_ROUTE_TABS[targetIndex];
    if (!targetTab) return;
    onSelectTab?.(targetTab);
    focusTab(targetTab);
  }
</script>

<section class="press-hero" aria-labelledby="press-heading">
  <h1 id="press-heading" class="press-hero__title">Press and media kit</h1>
  <p class="press-hero__lead">
    Official brand marks, product screenshots, silent UI loops, and project facts for journalists,
    educators, and creators.
  </p>

  <div class="press-hero__actions">
    <!-- eslint-disable svelte/no-navigation-without-resolve -->
    <Button
      variant="primary"
      size="lg"
      href={PRESS_BUNDLE_URL}
      target="_blank"
      rel="noopener"
      onclick={() => onTrackDownload('master_zip')}
    >
      <Download size={16} strokeWidth={2.1} aria-hidden="true" />
      <span>Download Press Kit (.zip)</span>
    </Button>
    <Button
      variant="outline"
      size="lg"
      href={OPEN_SOURCE_REPO_URL}
      target="_blank"
      rel="noopener"
      onclick={() => analytics.track('Outbound Link Click', { target: 'github_repo' })}
    >
      <Code size={16} strokeWidth={2} aria-hidden="true" />
      <span>View Open-Source Repo</span>
    </Button>
    <!-- eslint-enable svelte/no-navigation-without-resolve -->
  </div>

  <div class="press-hero__meta">
    <span class="pill">{PRESS_VERSION_TAG}</span>
    <span class="pill pill--brand">Free &amp; Open Source</span>
    <span class="pill">Zero Ads | Zero Paywalls</span>
  </div>
</section>

<div class="press-tabs-bar">
  {#if mode === 'press'}
    <div class="press-tablist">
      <div class="press-tablist__tabs" role="tablist" aria-label="Press Kit Sections">
        <button
          bind:this={kitTabEl}
          id="press-tab-kit"
          type="button"
          role="tab"
          class="press-tab"
          class:press-tab--active={activeTab === 'kit'}
          aria-selected={activeTab === 'kit'}
          aria-controls="press-panel-kit"
          tabindex={activeTab === 'kit' ? 0 : -1}
          onclick={() => {
            onSelectTab?.('kit');
          }}
          onkeydown={(event) => handleTabKeydown(event, 'kit')}
        >
          {kitTab.label}
        </button>
        <button
          bind:this={socialTabEl}
          id="press-tab-social"
          type="button"
          role="tab"
          class="press-tab"
          class:press-tab--active={activeTab === 'social'}
          aria-selected={activeTab === 'social'}
          aria-controls="press-panel-social"
          tabindex={activeTab === 'social' ? 0 : -1}
          onclick={() => {
            onSelectTab?.('social');
          }}
          onkeydown={(event) => handleTabKeydown(event, 'social')}
        >
          {socialTab.label}
        </button>
      </div>
      <a id="press-tab-media" href={resolve('/press/media')} class="press-tab">
        {mediaTab.label}
      </a>
    </div>
  {:else}
    <nav class="press-tablist" aria-label="Press Kit Sections">
      <a id="press-tab-kit" href={resolve('/press')} class="press-tab">
        {kitTab.label}
      </a>
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a id="press-tab-social" href="{resolve('/press')}?tab=social" class="press-tab">
        {socialTab.label}
      </a>
      <a
        id="press-tab-media"
        href={resolve('/press/media')}
        class="press-tab press-tab--active"
        aria-current="page"
      >
        {mediaTab.label}
      </a>
    </nav>
  {/if}
  <span class="pill pill--mono">SVG | 2x PNG | Silent MP4</span>
</div>

<style>
  .press-hero {
    display: flex;
    flex-direction: column;
    gap: 14px;
    max-width: 720px;
  }

  .press-hero__title {
    font-family: var(--font-display);
    font-size: 2.75rem;
    font-weight: 700;
    line-height: 1.12;
    letter-spacing: -0.035em;
    color: var(--color-text);
  }

  .press-hero__lead {
    font-size: 1.09375rem;
    line-height: 1.6;
    color: var(--color-text-secondary);
    max-width: 58ch;
  }

  .press-hero__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px;
    padding-top: 4px;
  }

  .press-hero__meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding-top: 2px;
  }

  .press-tabs-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    border-bottom: 1px solid var(--color-border);
    padding-bottom: 14px;
  }

  .press-tablist {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
    padding: 4px;
    border-radius: var(--radius-md);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .press-tablist__tabs {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px;
  }

  .press-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 36px;
    padding: 0 14px;
    border-radius: 9px;
    border: 1px solid transparent;
    background-color: transparent;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text-secondary);
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast),
      border-color var(--transition-fast),
      box-shadow var(--transition-fast);
  }

  .press-tab:hover:not(.press-tab--active) {
    color: var(--color-text);
  }

  .press-tab:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .press-tab--active {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border-color: var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2px 0 var(--color-btn-outline-lip);
  }

  @media (max-width: 640px) {
    .press-hero__title {
      font-size: 2rem;
    }

    .press-hero__lead {
      font-size: 0.96875rem;
    }

    .press-hero__actions {
      flex-direction: column;
      align-items: stretch;
    }

    .press-tablist,
    .press-tablist__tabs {
      width: 100%;
      display: grid;
      grid-template-columns: 1fr;
    }

    .press-tab {
      height: 40px;
      width: 100%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .press-tab {
      transition: none;
    }
  }
</style>
