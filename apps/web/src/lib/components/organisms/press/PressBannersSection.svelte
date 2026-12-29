<script lang="ts">
  import Button from '#lib/components/atoms/Button.svelte';
  import PressAssetCanvas from '#lib/components/organisms/press/PressAssetCanvas.svelte';
  import PressAssetCard from '#lib/components/organisms/press/PressAssetCard.svelte';
  import PressCopyButton from '#lib/components/organisms/press/PressCopyButton.svelte';
  import PressFiveFrameSvg from '#lib/components/organisms/press/PressFiveFrameSvg.svelte';
  import PressSection from '#lib/components/organisms/press/PressSection.svelte';
  import PressTreeMarkSvg from '#lib/components/organisms/press/PressTreeMarkSvg.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import { PRESS_CHANNEL_BANNERS } from '#lib/domain/press/press-kit-data.ts';

  type Props = {
    safeId: string;
    resolvedAssetThemeClass: string;
    showGuides: boolean;
    copiedKey: string | null;
    onCopy: (
      key: string,
      text: string,
      announcement: string,
      analyticsItem: AnalyticsEventPropsMap['Press Copy Action']['item'],
    ) => void;
    onTrackDownload: (asset: AnalyticsEventPropsMap['Press Kit Downloaded']['asset']) => void;
  };

  let { safeId, resolvedAssetThemeClass, showGuides, copiedKey, onCopy, onTrackDownload }: Props =
    $props();
</script>

<PressSection id="sec-banners" title="Channel banners">
  <div class="banners-stack">
    {#each PRESS_CHANNEL_BANNERS as banner (banner.id)}
      {@const bannerAltKey = `banner-alt-${banner.id}`}
      <PressAssetCard
        title={banner.title}
        titleBadge={banner.dimensions}
        note={banner.safeZoneNote}
      >
        {#snippet stage()}
          <PressAssetCanvas
            themeClass={resolvedAssetThemeClass}
            aspectRatio={banner.aspectRatio}
            {showGuides}
          >
            {#if banner.id === 'banner-x'}
              <div class="banner-x-body">
                <div class="banner-x-lockup">
                  <span class="banner-mark-x"><PressTreeMarkSvg size={40} /></span>
                  <div class="banner-copy">
                    <div class="banner-title">
                      Study<span class="banner-title__accent">Tree</span>
                    </div>
                    <div class="banner-tagline">{banner.tagline}</div>
                    <div class="banner-meta">{banner.metaLine}</div>
                  </div>
                </div>
              </div>
            {:else if banner.id === 'banner-bluesky'}
              <div class="banner-bsky-body">
                <div class="banner-x-lockup">
                  <span class="banner-mark-x"><PressTreeMarkSvg size={40} /></span>
                  <div class="banner-copy">
                    <div class="banner-title">
                      Study<span class="banner-title__accent">Tree</span>
                    </div>
                    <div class="banner-tagline">{banner.tagline}</div>
                    <div class="banner-meta">{banner.metaLine}</div>
                  </div>
                </div>
              </div>
            {:else if banner.id === 'banner-linkedin'}
              <div class="banner-li-body">
                <div class="banner-li-lockup">
                  <span class="banner-mark-li"><PressTreeMarkSvg size={28} /></span>
                  <div class="banner-copy">
                    <div class="banner-title banner-title--li">
                      Study<span class="banner-title__accent">Tree</span> | Open-Source Curriculum
                    </div>
                    <div class="banner-tagline banner-tagline--li">{banner.tagline}</div>
                  </div>
                </div>
                <span class="banner-li-pill">{banner.metaLine}</span>
              </div>
            {:else if banner.id === 'banner-youtube'}
              <div class="banner-yt-body">
                <div class="banner-yt-inner">
                  <span class="banner-yt-brand">
                    <PressTreeMarkSvg size={32} />
                    <span>Study<span class="banner-title__accent">Tree</span></span>
                  </span>
                  <div class="banner-tagline banner-tagline--center">{banner.tagline}</div>
                  <div class="banner-meta">{banner.metaLine}</div>
                </div>
              </div>
            {:else if banner.id === 'banner-discord'}
              <div class="banner-dc-body">
                <div class="banner-dc-inner">
                  <PressTreeMarkSvg size={44} />
                  <div class="banner-title banner-title--dc">
                    Study<span class="banner-title__accent">Tree</span> Community
                  </div>
                  <div class="banner-tagline banner-tagline--center">{banner.tagline}</div>
                  <div class="banner-dc-tray">
                    <PressFiveFrameSvg prefix="{safeId}-banner-dc" showBars={false} />
                  </div>
                </div>
              </div>
            {/if}

            {#snippet guides()}
              {#if banner.id === 'banner-x'}
                <div class="sz-safe sz-safe--x">
                  <span class="sz-tag sz-tag--tr">Center 1000x340px Safe Zone</span>
                </div>
                <div class="sz-danger sz-danger--x-avatar">
                  <span class="sz-tag sz-tag--tl">Avatar 260x180</span>
                </div>
              {:else if banner.id === 'banner-bluesky'}
                <div class="sz-safe sz-safe--bsky">
                  <span class="sz-tag sz-tag--tr">Center 1000x340px Safe Zone</span>
                </div>
                <div class="sz-danger sz-danger--bsky-avatar">
                  <span class="sz-tag sz-tag--tl">Avatar 260x180</span>
                </div>
              {:else if banner.id === 'banner-linkedin'}
                <div class="sz-danger sz-danger--li-logo">
                  <span class="sz-tag sz-tag--tl">Left Logo Overlap</span>
                </div>
                <div class="sz-safe sz-safe--li">
                  <span class="sz-tag sz-tag--tr">Right-of-Center Safe Zone</span>
                </div>
              {:else if banner.id === 'banner-youtube'}
                <div class="sz-box sz-box--yt-strip">
                  <span class="sz-tag sz-tag--tl">Desktop Strip 2560x423px</span>
                </div>
                <div class="sz-safe sz-safe--yt">
                  <span class="sz-tag sz-tag--tr">All-Device Safe 1546x423px</span>
                </div>
                <div class="sz-danger sz-danger--yt-links">
                  <span class="sz-tag sz-tag--br">Links</span>
                </div>
              {:else if banner.id === 'banner-discord'}
                <div class="sz-danger sz-danger--dc-top">
                  <span class="sz-tag sz-tag--tl"> Top 18% Server Title Clearance (194px) </span>
                </div>
                <div class="sz-safe sz-safe--dc">
                  <span class="sz-tag sz-tag--br">Middle 70% Focal Box</span>
                </div>
              {/if}
            {/snippet}
          </PressAssetCanvas>
        {/snippet}

        {#snippet foot()}
          <PressCopyButton
            copied={copiedKey === bannerAltKey}
            label="Copy Alt Text"
            onclick={() =>
              onCopy(
                bannerAltKey,
                banner.altText,
                `Copied alt text for ${banner.title}.`,
                'alt_text',
              )}
          />
          <div class="btn-pair">
            <!-- eslint-disable svelte/no-navigation-without-resolve -->
            <Button
              variant="outline"
              size="xs"
              href={banner.lightUrl}
              download={banner.lightFilename}
              target="_blank"
              rel="noopener"
              onclick={() => onTrackDownload('still')}
            >
              Light PNG
            </Button>
            <Button
              variant="outline"
              size="xs"
              href={banner.darkUrl}
              download={banner.darkFilename}
              target="_blank"
              rel="noopener"
              onclick={() => onTrackDownload('still')}
            >
              Dark PNG
            </Button>
            <!-- eslint-enable svelte/no-navigation-without-resolve -->
          </div>
        {/snippet}
      </PressAssetCard>
    {/each}
  </div>
</PressSection>

<style>
  .banners-stack {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .sz-safe--x,
  .sz-safe--bsky {
    inset: 16% 16.67%;
  }

  .sz-danger--x-avatar,
  .sz-danger--bsky-avatar {
    left: 0;
    bottom: 0;
    width: 17.33%;
    height: 36%;
  }

  .sz-danger--li-logo {
    inset: 0 auto 0 0;
    width: 18%;
  }

  .sz-safe--li {
    inset: 12% 3% 12% 19%;
  }

  .sz-box--yt-strip {
    inset: 35.31% 0 auto;
    height: 29.38%;
  }

  .sz-safe--yt {
    left: 19.8%;
    width: 60.4%;
    top: 35.31%;
    height: 29.38%;
  }

  .sz-danger--yt-links {
    right: 19.8%;
    bottom: 35.31%;
    width: 14%;
    height: 8%;
  }

  .sz-danger--dc-top {
    inset: 0 0 auto;
    height: 18%;
  }

  .sz-safe--dc {
    inset: 20% 15% 15%;
  }

  .banner-copy {
    display: flex;
    flex-direction: column;
    gap: 0.45cqw;
    min-width: 0;
  }

  .banner-title {
    font-family: var(--font-display);
    font-size: clamp(12px, 2.7cqw, 26px);
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.15;
    color: var(--color-text);
  }

  .banner-title__accent {
    color: #7ecf58;
  }

  .banner-tagline {
    font-size: clamp(8.5px, 1.45cqw, 14px);
    line-height: 1.35;
    color: var(--color-text-secondary);
  }

  .banner-tagline--center {
    text-align: center;
  }

  .banner-meta {
    font-family: var(--font-mono);
    font-size: clamp(7.5px, 1.15cqw, 11.5px);
    color: var(--color-text-muted);
  }

  .banner-x-body,
  .banner-bsky-body,
  .banner-li-body,
  .banner-yt-body,
  .banner-dc-body {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
  }

  .banner-x-body,
  .banner-bsky-body {
    justify-content: center;
    padding: 0 18%;
  }

  .banner-bsky-body {
    background: radial-gradient(circle at 82% 24%, var(--color-info-subtle), var(--color-bg) 62%);
  }

  .banner-x-lockup {
    display: flex;
    align-items: center;
    gap: 2.2cqw;
  }

  .banner-mark-x :global(svg) {
    width: clamp(22px, 4.6cqw, 46px);
    height: clamp(22px, 4.6cqw, 46px);
  }

  .banner-li-body {
    justify-content: space-between;
    gap: 2cqw;
    padding: 0 4.5% 0 21%;
  }

  .banner-li-lockup {
    display: flex;
    align-items: center;
    gap: 1.4cqw;
    min-width: 0;
  }

  .banner-mark-li :global(svg) {
    width: clamp(16px, 3cqw, 30px);
    height: clamp(16px, 3cqw, 30px);
  }

  .banner-title--li {
    font-size: clamp(9.5px, 2cqw, 20px);
  }

  .banner-tagline--li {
    font-size: clamp(7.5px, 1.2cqw, 12.5px);
  }

  .banner-li-pill {
    display: inline-flex;
    align-items: center;
    padding: 0.45cqw 1.2cqw;
    border-radius: var(--radius-full);
    font-size: clamp(7.5px, 1.15cqw, 11.5px);
    font-weight: 600;
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    white-space: nowrap;
  }

  .banner-yt-body {
    background: radial-gradient(circle at 50% 50%, var(--color-brand-subtle), var(--color-bg) 68%);
    justify-content: center;
  }

  .banner-yt-inner {
    max-width: 54%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.8cqw;
    text-align: center;
  }

  .banner-yt-brand {
    display: inline-flex;
    align-items: center;
    gap: 1cqw;
    font-family: var(--font-display);
    font-size: clamp(13px, 2.7cqw, 26px);
    font-weight: 700;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .banner-yt-brand :global(svg) {
    width: clamp(18px, 3.4cqw, 34px);
    height: clamp(18px, 3.4cqw, 34px);
  }

  .banner-dc-body {
    justify-content: center;
    padding: 8% 16% 4%;
  }

  .banner-dc-inner {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1.2cqw;
    text-align: center;
    max-width: 70%;
  }

  .banner-dc-inner > :global(svg) {
    width: clamp(24px, 5cqw, 50px);
    height: clamp(24px, 5cqw, 50px);
  }

  .banner-title--dc {
    font-size: clamp(13px, 2.9cqw, 28px);
  }

  .banner-dc-tray {
    width: clamp(120px, 28cqw, 240px);
  }
</style>
