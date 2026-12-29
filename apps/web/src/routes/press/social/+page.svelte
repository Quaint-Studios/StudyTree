<script lang="ts">
  import { analytics } from '#lib/client/analytics.ts';
  import { themeState } from '#lib/client/theme.svelte.ts';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import PressBannersSection from '#lib/components/organisms/press/PressBannersSection.svelte';
  import PressOgCardsSection from '#lib/components/organisms/press/PressOgCardsSection.svelte';
  import PressShellHeader from '#lib/components/organisms/press/PressShellHeader.svelte';
  import PressSocialIconsSection from '#lib/components/organisms/press/PressSocialIconsSection.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildPressSocialJsonLd } from '#lib/domain/seo/structured-data.ts';

  type AssetThemeMode = 'sync' | 'light' | 'dark';

  const COPY_FEEDBACK_MS = 1600;
  const pressSocialJsonLd = buildPressSocialJsonLd();

  const rawId = $props.id();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  let assetThemeMode = $state<AssetThemeMode>('sync');
  let showGuides = $state(true);
  let showAvatarRing = $state(true);

  let copiedKey = $state<string | null>(null);
  let liveAnnouncement = $state('');
  let copyTimerId: ReturnType<typeof setTimeout> | null = null;

  const resolvedAssetThemeClass = $derived.by(() => {
    if (assetThemeMode === 'light') return 'asset-light';
    if (assetThemeMode === 'dark') return 'asset-dark';
    return themeState.resolved === 'dark' ? 'asset-dark' : 'asset-light';
  });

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

  $effect(() => {
    return () => {
      clearCopyTimer();
    };
  });
</script>

<SeoHead
  title="Social Cards, OG Images & Banners | StudyTree"
  description="Download official StudyTree OpenGraph cards, Bluesky, X, LinkedIn, YouTube, and Discord banners, social avatars, and app icons in Light and Dark themes."
  path="/press/social"
  robots="index, follow"
  image={OG_IMAGES.press}
  jsonLd={pressSocialJsonLd}
/>

<div class="press-page">
  <span class="sr-only" role="status" aria-live="polite">{liveAnnouncement}</span>

  <PressShellHeader mode="social" onTrackDownload={trackPressDownload} />

  <div class="press-social-body">
    <PressOgCardsSection
      {safeId}
      {assetThemeMode}
      {resolvedAssetThemeClass}
      {showGuides}
      {showAvatarRing}
      {copiedKey}
      onThemeModeChange={(mode) => {
        assetThemeMode = mode;
      }}
      onToggleGuides={() => {
        showGuides = !showGuides;
      }}
      onToggleAvatarRing={() => {
        showAvatarRing = !showAvatarRing;
      }}
      onCopy={copyToClipboard}
      onTrackDownload={trackPressDownload}
    />
    <PressSocialIconsSection
      {showAvatarRing}
      {copiedKey}
      onCopy={copyToClipboard}
      onTrackDownload={trackPressDownload}
    />
    <PressBannersSection
      {safeId}
      {resolvedAssetThemeClass}
      {showGuides}
      {copiedKey}
      onCopy={copyToClipboard}
      onTrackDownload={trackPressDownload}
    />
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

  .press-social-body {
    display: flex;
    flex-direction: column;
    gap: 40px;
  }

  /* Scoped preview themes so Light and Dark swatches render faithfully in either page mode */
  .press-page :global(.asset-light),
  .press-page :global(.asset-dark) {
    --manip-c-top: #ffd24c;
    --manip-c-lip: #c7880a;
    --manip-c-rim: #cc8b0c;
  }

  .press-page :global(.asset-light) {
    --color-bg: #faf9f6;
    --color-surface: #ffffff;
    --color-surface-subtle: #f3f1ec;
    --color-border: #e6e3dc;
    --color-border-subtle: #efede8;
    --color-text: #1f1e1b;
    --color-text-secondary: #57544d;
    --color-text-muted: #757168;
    --study-bg: #ffffff;
    --study-surface: #ffffff;
    --study-border: #e4e6eb;
    --study-text: #17181c;
    --study-muted: #6f7380;
    --color-brand-subtle: #f0faed;
    --color-brand-subtle-border: #cbe8c0;
    --color-brand-subtle-fg: #1d500e;
    --color-info-subtle: #eff6ff;
    --color-info-border: #bfdbfe;
    --color-info-fg: #1e40af;
    --tray-bg: #f3ede0;
    --tray-border: #dad0bc;
    --tray-lip: #c6b89e;
    --tray-inner-top: rgba(255, 253, 246, 0.9);
    --well-fill: #fffdf9;
    --well-border: #d4c9b2;
    --well-recess: rgba(84, 65, 32, 0.14);
    --manip-a-top: #76d947;
    --manip-a-bot: #56b828;
    --manip-a-lip: #3d8f18;
    --manip-a-rim: #469e1e;
    --manip-b-top: #38c2ff;
    --manip-b-bot: #1ba3ec;
    --manip-b-lip: #0e78b8;
    --manip-b-rim: #148acf;
    --prism-face: rgba(255, 255, 255, 0.85);
    --prism-edge: #86afd9;
    --prism-lip: #c2d7ec;
    --prism-glare: rgba(255, 255, 255, 0.64);
    --prism-beam-in: #52555e;
    --prism-dial-ring: #cfd8e6;
    --skc-out-bg: #ffffff;
    --skc-out-bd: #cfd6e2;
    --skc-out-lip: #e2e7f0;
    --skc-out-sheen: rgba(255, 255, 255, 0.96);
    color: #1f1e1b;
  }

  .press-page :global(.asset-dark) {
    --color-bg: #121210;
    --color-surface: #1b1a17;
    --color-surface-subtle: #181815;
    --color-border: #2e2c26;
    --color-border-subtle: #22211c;
    --color-text: #f5f4f0;
    --color-text-secondary: #aba79e;
    --color-text-muted: #918d84;
    --study-bg: #0f1115;
    --study-surface: #16181d;
    --study-border: #262933;
    --study-text: #f4f4f6;
    --study-muted: #8b8f9c;
    --color-brand-subtle: #182817;
    --color-brand-subtle-border: #2f522b;
    --color-brand-subtle-fg: #9ce67a;
    --color-info-subtle: #141e2e;
    --color-info-border: #253d63;
    --color-info-fg: #93c5fd;
    --tray-bg: #222733;
    --tray-border: #374054;
    --tray-lip: #11141c;
    --tray-inner-top: rgba(255, 255, 255, 0.08);
    --well-fill: #181c26;
    --well-border: #2f3749;
    --well-recess: rgba(0, 0, 0, 0.52);
    --manip-a-top: #8fe864;
    --manip-a-bot: #6bc93f;
    --manip-a-lip: #3c851c;
    --manip-a-rim: #55ad2e;
    --manip-b-top: #64d2ff;
    --manip-b-bot: #34b4f5;
    --manip-b-lip: #1572a8;
    --manip-b-rim: #2494d4;
    --prism-face: rgba(56, 194, 255, 0.16);
    --prism-edge: #68b8ea;
    --prism-lip: #1a334a;
    --prism-glare: rgba(164, 222, 255, 0.16);
    --prism-beam-in: #dfe5f2;
    --prism-dial-ring: #333c52;
    --skc-out-bg: #1e222b;
    --skc-out-bd: #434c61;
    --skc-out-lip: #3d4659;
    --skc-out-sheen: rgba(255, 255, 255, 0.08);
    color: #f5f4f0;
  }

  /* Shared pills, action pairs, and inline links scoped to the press social page */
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

    .press-social-body {
      gap: 30px;
    }
  }
</style>
