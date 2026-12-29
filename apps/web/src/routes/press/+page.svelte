<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { analytics } from '#lib/client/analytics.ts';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import PressBrandAssets from '#lib/components/organisms/press/PressBrandAssets.svelte';
  import PressContactSection from '#lib/components/organisms/press/PressContactSection.svelte';
  import PressOverviewSections from '#lib/components/organisms/press/PressOverviewSections.svelte';
  import PressShellHeader from '#lib/components/organisms/press/PressShellHeader.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildPressJsonLd } from '#lib/domain/seo/structured-data.ts';

  const COPY_FEEDBACK_MS = 1600;
  const pressJsonLd = buildPressJsonLd();

  const MEDIA_SECTION_HASHES = new Set(['#sec-screenshots', '#sec-videos']);
  const SOCIAL_SECTION_HASHES = new Set([
    '#sec-og',
    '#sec-icons',
    '#sec-social-icons',
    '#sec-banners',
  ]);

  let copiedKey = $state<string | null>(null);
  let liveAnnouncement = $state('');
  let copyTimerId: ReturnType<typeof setTimeout> | null = null;

  function clearCopyTimer() {
    if (copyTimerId !== null) {
      clearTimeout(copyTimerId);
      copyTimerId = null;
    }
  }

  function fallbackCopyText(text: string) {
    if (typeof document === 'undefined') return;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
    } catch {
      // Ignore clipboard fallback failures in restricted browser environments.
    }
    document.body.removeChild(textarea);
  }

  function trackPressDownload(asset: AnalyticsEventPropsMap['Press Kit Downloaded']['asset']) {
    analytics.track('Press Kit Downloaded', { asset });
  }

  async function copyToClipboard(
    key: string,
    text: string,
    announcement: string,
    analyticsItem: AnalyticsEventPropsMap['Press Copy Action']['item'],
  ) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        fallbackCopyText(text);
      }
    } catch {
      fallbackCopyText(text);
    }

    analytics.track('Press Copy Action', { item: analyticsItem });

    clearCopyTimer();
    copiedKey = key;
    liveAnnouncement = announcement;
    copyTimerId = setTimeout(() => {
      copiedKey = null;
      copyTimerId = null;
    }, COPY_FEEDBACK_MS);
  }

  onMount(() => {
    if (typeof window === 'undefined') return;
    const normalizedHash = window.location.hash.trim().toLowerCase();
    if (MEDIA_SECTION_HASHES.has(normalizedHash)) {
      // eslint-disable-next-line svelte/no-navigation-without-resolve
      void goto(`${resolve('/press/media')}${normalizedHash}`, { replaceState: true });
      return;
    }
    if (SOCIAL_SECTION_HASHES.has(normalizedHash)) {
      // eslint-disable-next-line svelte/no-navigation-without-resolve
      void goto(`${resolve('/press/social')}${normalizedHash}`, { replaceState: true });
    }
  });

  $effect(() => {
    return () => {
      clearCopyTimer();
    };
  });
</script>

<SeoHead
  title="Press & Media Kit | StudyTree"
  description="Official StudyTree brand marks, product screenshots, silent UI loops, OpenGraph cards, and project facts for journalists, educators, and creators."
  path="/press"
  robots="index, follow"
  image={OG_IMAGES.press}
  jsonLd={pressJsonLd}
/>

<div class="press-page">
  <span class="sr-only" role="status" aria-live="polite">{liveAnnouncement}</span>

  <PressShellHeader mode="press" onTrackDownload={trackPressDownload} />

  <div class="press-kit-body">
    <PressOverviewSections {copiedKey} onCopy={copyToClipboard} />
    <PressBrandAssets {copiedKey} onCopy={copyToClipboard} onTrackDownload={trackPressDownload} />
    <PressContactSection />
  </div>
</div>

<style>
  .press-page {
    width: 100%;
    max-width: 1088px;
    margin: 0 auto;
    padding: var(--space-md) 0 var(--space-2xl);
    display: flex;
    flex-direction: column;
    gap: 32px;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .press-kit-body {
    display: flex;
    flex-direction: column;
    gap: 40px;
  }

  /* Shared pills, action pairs, and inline links scoped to the press page */
  .press-page :global(.pill) {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: var(--radius-full);
    font-size: 11.5px;
    font-weight: 600;
    line-height: 1.2;
    border: 1px solid var(--color-border);
    background-color: var(--color-surface-subtle);
    color: var(--color-text-secondary);
    white-space: nowrap;
  }

  .press-page :global(.pill--mono) {
    font-family: var(--font-mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .press-page :global(.pill--brand) {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .press-page :global(.pill--info) {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .press-page :global(.pill-cluster),
  .press-page :global(.btn-pair) {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .press-page :global(.inline-link) {
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
    font-weight: 600;
  }

  .press-page :global(.inline-link:hover) {
    opacity: 0.85;
  }

  .press-page :global(.inline-link:focus-visible) {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  @media (max-width: 640px) {
    .press-page {
      padding: var(--space-xs) 0 var(--space-xl);
      gap: 24px;
    }

    .press-kit-body {
      gap: 30px;
    }
  }
</style>
