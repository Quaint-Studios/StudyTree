<script lang="ts">
  import Button from '#lib/components/atoms/Button.svelte';
  import PressAssetCard from '#lib/components/organisms/press/PressAssetCard.svelte';
  import PressCopyButton from '#lib/components/organisms/press/PressCopyButton.svelte';
  import PressSection from '#lib/components/organisms/press/PressSection.svelte';
  import PressTreeMarkSvg from '#lib/components/organisms/press/PressTreeMarkSvg.svelte';
  import PressWordmarkPreview from '#lib/components/organisms/press/PressWordmarkPreview.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import { PRESS_SOCIAL_ICON_DOWNLOADS } from '#lib/domain/press/press-kit-data.ts';

  type Props = {
    showAvatarRing: boolean;
    copiedKey: string | null;
    onCopy: (
      key: string,
      text: string,
      announcement: string,
      analyticsItem: AnalyticsEventPropsMap['Press Copy Action']['item'],
    ) => void;
    onTrackDownload: (asset: AnalyticsEventPropsMap['Press Kit Downloaded']['asset']) => void;
  };

  let { showAvatarRing, copiedKey, onCopy, onTrackDownload }: Props = $props();

  const WORDMARK_PAIR_ALT_TEXT =
    'StudyTree horizontal wordmark lockups in Light and Dark themes showing the botanical green sprout mark paired with StudyTree lettering.';
  const AVATARS_ALT_TEXT =
    'StudyTree square social profile avatars on Warm Paper light and Warm Charcoal dark backgrounds centered for 80 percent circular crops.';
  const APP_ICONS_ALT_TEXT =
    'StudyTree squircle app and PWA icons in 512px, 192px, and 180px sizes featuring the botanical green sprout mark.';
</script>

<PressSection id="sec-icons" title="Wordmarks, avatars & app icons">
  <div class="icons-suite-grid">
    <PressAssetCard title="Wordmark Lockup Pair" stageVariant="stack">
      {#snippet headRight()}
        <span class="pill pill--mono">SVG + 2x PNG</span>
      {/snippet}

      {#snippet stage()}
        <div class="lockup-strip lockup-strip--light">
          <PressWordmarkPreview theme="light" size="sm" />
        </div>
        <div class="lockup-strip lockup-strip--dark">
          <PressWordmarkPreview theme="dark" size="sm" />
        </div>
      {/snippet}

      {#snippet foot()}
        <PressCopyButton
          copied={copiedKey === 'alt-wordmark-pair'}
          label="Copy Alt Text"
          onclick={() =>
            onCopy(
              'alt-wordmark-pair',
              WORDMARK_PAIR_ALT_TEXT,
              'Copied alt text for wordmark lockup pair.',
              'alt_text',
            )}
        />
        <div class="btn-pair">
          <!-- eslint-disable svelte/no-navigation-without-resolve -->
          <Button
            variant="outline"
            size="xs"
            href={PRESS_SOCIAL_ICON_DOWNLOADS.wordmarkSvgPackUrl}
            target="_blank"
            rel="noopener"
            onclick={() => onTrackDownload('wordmark_svg')}
          >
            SVG
          </Button>
          <Button
            variant="outline"
            size="xs"
            href={PRESS_SOCIAL_ICON_DOWNLOADS.wordmarkPngPackUrl}
            target="_blank"
            rel="noopener"
            onclick={() => onTrackDownload('wordmark_png')}
          >
            2x PNG
          </Button>
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
        </div>
      {/snippet}
    </PressAssetCard>

    <PressAssetCard title="Social Avatars (1024 / 400)" stageVariant="wrap">
      {#snippet headRight()}
        <span class="pill pill--info">80% Circle Safe</span>
      {/snippet}

      {#snippet stage()}
        <div class="avatar-tile avatar-tile--light" class:show-avatar-ring={showAvatarRing}>
          <PressTreeMarkSvg size={70} color="#7ecf58" />
          <span class="avatar-outer-circle" aria-hidden="true"></span>
          <span class="avatar-crop-ring" aria-hidden="true"></span>
        </div>
        <div class="avatar-tile avatar-tile--dark" class:show-avatar-ring={showAvatarRing}>
          <PressTreeMarkSvg size={70} color="#7ecf58" />
          <span class="avatar-outer-circle" aria-hidden="true"></span>
          <span class="avatar-crop-ring" aria-hidden="true"></span>
        </div>
      {/snippet}

      {#snippet foot()}
        <PressCopyButton
          copied={copiedKey === 'alt-avatars'}
          label="Copy Alt Text"
          onclick={() =>
            onCopy(
              'alt-avatars',
              AVATARS_ALT_TEXT,
              'Copied alt text for social avatars.',
              'alt_text',
            )}
        />
        <div class="btn-pair">
          <!-- eslint-disable svelte/no-navigation-without-resolve -->
          <Button
            variant="outline"
            size="xs"
            href={PRESS_SOCIAL_ICON_DOWNLOADS.avatar1024Url}
            target="_blank"
            rel="noopener"
            onclick={() => onTrackDownload('icon_pack')}
          >
            1024px PNG
          </Button>
          <Button
            variant="outline"
            size="xs"
            href={PRESS_SOCIAL_ICON_DOWNLOADS.avatar400Url}
            target="_blank"
            rel="noopener"
            onclick={() => onTrackDownload('icon_pack')}
          >
            400px PNG
          </Button>
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
        </div>
      {/snippet}
    </PressAssetCard>

    <PressAssetCard title="App & PWA Icons">
      {#snippet headRight()}
        <span class="pill pill--mono">512 / 192 / 180</span>
      {/snippet}

      {#snippet stage()}
        <div class="app-icon-row">
          <div class="app-icon-box">
            <div class="app-squircle app-squircle--lg">
              <PressTreeMarkSvg size={44} color="#7ecf58" />
            </div>
            <span class="pill pill--mono">512px</span>
          </div>
          <div class="app-icon-box">
            <div class="app-squircle app-squircle--md app-squircle--dark">
              <PressTreeMarkSvg size={32} color="#7ecf58" />
            </div>
            <span class="pill pill--mono">192px</span>
          </div>
          <div class="app-icon-box">
            <div class="app-squircle app-squircle--sm">
              <PressTreeMarkSvg size={26} color="#7ecf58" />
            </div>
            <span class="pill pill--mono">180px</span>
          </div>
        </div>
      {/snippet}

      {#snippet foot()}
        <PressCopyButton
          copied={copiedKey === 'alt-app-icons'}
          label="Copy Alt Text"
          onclick={() =>
            onCopy(
              'alt-app-icons',
              APP_ICONS_ALT_TEXT,
              'Copied alt text for app icons.',
              'alt_text',
            )}
        />
        <div class="btn-pair">
          <!-- eslint-disable svelte/no-navigation-without-resolve -->
          <Button
            variant="outline"
            size="xs"
            href={PRESS_SOCIAL_ICON_DOWNLOADS.faviconSvgUrl}
            target="_blank"
            rel="noopener"
            onclick={() => onTrackDownload('icon_pack')}
          >
            SVG
          </Button>
          <Button
            variant="outline"
            size="xs"
            href={PRESS_SOCIAL_ICON_DOWNLOADS.appIconsPackUrl}
            target="_blank"
            rel="noopener"
            onclick={() => onTrackDownload('icon_pack')}
          >
            PNG Pack
          </Button>
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
        </div>
      {/snippet}
    </PressAssetCard>
  </div>
</PressSection>

<style>
  .icons-suite-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
  }

  .lockup-strip {
    width: 100%;
    padding: 18px 14px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .lockup-strip--light {
    background-color: #faf9f6;
    border: 1px solid #e6e3dc;
  }

  .lockup-strip--dark {
    background-color: #121210;
    border: 1px solid #2e2c26;
  }

  .avatar-tile {
    position: relative;
    width: 124px;
    height: 124px;
    border-radius: 14px;
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .avatar-tile--light {
    background-color: #faf9f6;
  }

  .avatar-tile--dark {
    background-color: #121210;
  }

  .avatar-crop-ring,
  .avatar-outer-circle {
    position: absolute;
    border-radius: var(--radius-full);
    pointer-events: none;
    display: none;
  }

  .avatar-crop-ring {
    width: 80%;
    height: 80%;
    border: 2px dashed #38c2ff;
    box-shadow: 0 0 0 999px rgba(15, 17, 21, 0.14);
  }

  .avatar-outer-circle {
    inset: 0;
    border: 1.5px solid rgba(239, 68, 68, 0.72);
  }

  .show-avatar-ring .avatar-crop-ring,
  .show-avatar-ring .avatar-outer-circle {
    display: block;
  }

  .app-icon-row {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    gap: 14px;
    flex-wrap: wrap;
  }

  .app-icon-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .app-squircle {
    background-color: #faf9f6;
    border: 1px solid #d6d1c7;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: var(--shadow-sm);
  }

  .app-squircle--dark {
    background-color: #121210;
    border-color: #34322b;
  }

  .app-squircle--lg {
    width: 72px;
    height: 72px;
    border-radius: 17px;
  }

  .app-squircle--md {
    width: 54px;
    height: 54px;
    border-radius: 13px;
  }

  .app-squircle--sm {
    width: 44px;
    height: 44px;
    border-radius: 10px;
  }

  @media (max-width: 960px) {
    .icons-suite-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
