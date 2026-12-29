<script lang="ts">
  import { BookOpen, FlaskConical, Pi } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import PressAssetCanvas from '#lib/components/organisms/press/PressAssetCanvas.svelte';
  import PressAssetCard from '#lib/components/organisms/press/PressAssetCard.svelte';
  import PressCopyButton from '#lib/components/organisms/press/PressCopyButton.svelte';
  import PressFiveFrameSvg from '#lib/components/organisms/press/PressFiveFrameSvg.svelte';
  import PressSection from '#lib/components/organisms/press/PressSection.svelte';
  import PressTreeMarkSvg from '#lib/components/organisms/press/PressTreeMarkSvg.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import { PRESS_OG_CARDS } from '#lib/domain/press/press-kit-data.ts';

  type AssetThemeMode = 'sync' | 'light' | 'dark';

  type Props = {
    safeId: string;
    assetThemeMode: AssetThemeMode;
    resolvedAssetThemeClass: string;
    showGuides: boolean;
    showAvatarRing: boolean;
    copiedKey: string | null;
    onThemeModeChange: (mode: AssetThemeMode) => void;
    onToggleGuides: () => void;
    onToggleAvatarRing: () => void;
    onCopy: (
      key: string,
      text: string,
      announcement: string,
      analyticsItem: AnalyticsEventPropsMap['Press Copy Action']['item'],
    ) => void;
    onTrackDownload: (asset: AnalyticsEventPropsMap['Press Kit Downloaded']['asset']) => void;
  };

  let {
    safeId,
    assetThemeMode,
    resolvedAssetThemeClass,
    showGuides,
    showAvatarRing,
    copiedKey,
    onThemeModeChange,
    onToggleGuides,
    onToggleAvatarRing,
    onCopy,
    onTrackDownload,
  }: Props = $props();

  const PREVIEW_KEYS: readonly number[] = [1, 2, 3, 4, 5];

  const ASSET_THEME_OPTIONS: readonly { readonly value: AssetThemeMode; readonly label: string }[] =
    [
      { value: 'sync', label: 'Sync' },
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
    ];
</script>

<PressSection
  id="sec-og"
  title="OpenGraph cards, social avatars & channel banners"
  description="Inspect assets in Light or Dark themes, toggle platform safe-zone guides and the 80% circular avatar crop ring, or copy accessibility alt text."
>
  {#snippet headerRight()}
    <div class="toolbar">
      <div class="seg-group" role="group" aria-label="Preview asset theme">
        {#each ASSET_THEME_OPTIONS as option (option.value)}
          <button
            type="button"
            class="seg-btn"
            class:seg-btn--active={assetThemeMode === option.value}
            aria-pressed={assetThemeMode === option.value}
            onclick={() => onThemeModeChange(option.value)}
          >
            {option.label}
          </button>
        {/each}
      </div>

      <Button
        variant={showGuides ? 'selected' : 'outline'}
        size="xs"
        aria-pressed={showGuides}
        onclick={onToggleGuides}
      >
        Guides: {showGuides ? 'ON' : 'OFF'}
      </Button>

      <Button
        variant={showAvatarRing ? 'selected' : 'outline'}
        size="xs"
        aria-pressed={showAvatarRing}
        onclick={onToggleAvatarRing}
      >
        80% Ring: {showAvatarRing ? 'ON' : 'OFF'}
      </Button>
    </div>
  {/snippet}

  <div class="og-grid">
    {#each PRESS_OG_CARDS as card (card.id)}
      {@const ogAltKey = `og-alt-${card.id}`}
      <PressAssetCard code={card.name}>
        {#snippet headRight()}
          <div class="pill-cluster">
            <span class="pill pill--mono">{card.dimensions}</span>
            <span class="pill pill--brand">{card.capLabel}</span>
          </div>
        {/snippet}

        {#snippet stage()}
          <PressAssetCanvas
            themeClass={resolvedAssetThemeClass}
            aspectRatio={card.aspectRatio}
            {showGuides}
          >
            <div class="og-inner">
              <div class="og-copy">
                {#if card.id === 'og-subitizing'}
                  <span class="og-pill og-pill--brand">Stage 1 | Course 01</span>
                {:else if card.id === 'og-fractions'}
                  <span class="og-pill og-pill--brand">Stage 2 | Course 09</span>
                {:else}
                  <span class="og-brand">
                    <PressTreeMarkSvg size={18} />
                    <span>
                      <span class="og-brand__study">Study</span><span class="og-brand__tree">
                        Tree
                      </span>{#if card.id !== 'github-social'}<span class="og-brand__tm">
                          &trade;
                        </span>{/if}
                    </span>
                  </span>
                {/if}

                <div class="og-title">{card.title}</div>

                {#if card.id === 'github-social'}
                  <div class="og-sub">Visual exercises, prerequisite maps, and zero ads.</div>
                  <div class="og-pills">
                    <span class="og-pill og-pill--brand">GNU AGPLv3</span>
                    <span class="og-pill og-pill--info">CC BY-SA 4.0</span>
                  </div>
                {:else}
                  <div class="og-sub">{card.subtitle}</div>
                {/if}
              </div>

              {#if card.id === 'og-general'}
                <div class="og-visual">
                  <div class="og-subject-row">
                    <span class="og-subject-item">
                      <Pi size={12} strokeWidth={2} aria-hidden="true" />
                      <span>Math</span>
                    </span>
                    <span class="og-subject-item">
                      <FlaskConical size={12} strokeWidth={2} aria-hidden="true" />
                      <span>Science</span>
                    </span>
                    <span class="og-subject-item">
                      <BookOpen size={12} strokeWidth={2} aria-hidden="true" />
                      <span>Reading</span>
                    </span>
                  </div>
                  <PressFiveFrameSvg prefix="{safeId}-og-gen" showBars={true} />
                  <div class="og-meta-line">studytree.org | Free | Open Source</div>
                </div>
              {:else if card.id === 'github-social'}
                <div class="og-gh-stack">
                  <div class="og-gh-frame og-gh-frame--light asset-light">
                    <PressFiveFrameSvg prefix="{safeId}-gh-l" showBars={true} />
                  </div>
                  <div class="og-gh-frame og-gh-frame--dark asset-dark">
                    <PressFiveFrameSvg prefix="{safeId}-gh-d" showBars={false} />
                  </div>
                </div>
              {:else if card.id === 'og-subitizing'}
                <div class="og-visual og-visual--center">
                  <PressFiveFrameSvg prefix="{safeId}-og-sub" showBars={true} />
                  <div class="og-keypad" aria-hidden="true">
                    {#each PREVIEW_KEYS as keyNum (keyNum)}
                      <span class="og-key" class:og-key--hit={keyNum === 5}>{keyNum}</span>
                    {/each}
                  </div>
                </div>
              {:else if card.id === 'og-fractions'}
                <div class="og-visual">
                  <svg
                    class="og-frac-svg"
                    viewBox="0 0 320 124"
                    role="img"
                    aria-label="Aligned 1/4 and 1/8 horizontal fraction bars flush at 0"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <title>Aligned 1/4 and 1/8 horizontal fraction bars flush at 0</title>
                    <defs>
                      <clipPath id="{safeId}-og-frac-bar-a">
                        <rect x="52" y="16" width="256" height="36" rx="9" />
                      </clipPath>
                      <clipPath id="{safeId}-og-frac-bar-b">
                        <rect x="52" y="66" width="256" height="36" rx="9" />
                      </clipPath>
                      <pattern
                        id="{safeId}-og-frac-hatch"
                        width="8"
                        height="8"
                        patternUnits="userSpaceOnUse"
                        patternTransform="rotate(45)"
                      >
                        <line
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="8"
                          stroke="rgba(8, 38, 64, 0.34)"
                          stroke-width="2.4"
                        />
                      </pattern>
                    </defs>

                    <line
                      x1="52"
                      y1="8"
                      x2="52"
                      y2="112"
                      stroke="var(--study-muted)"
                      stroke-width="1.2"
                      stroke-dasharray="3 3"
                      opacity="0.55"
                    />
                    <text x="52" y="121" text-anchor="middle" class="og-frac-axis">0</text>
                    <text x="308" y="121" text-anchor="middle" class="og-frac-axis">1</text>

                    <rect
                      x="8"
                      y="22"
                      width="34"
                      height="24"
                      rx="7"
                      fill="var(--color-brand-subtle)"
                      stroke="var(--color-brand-subtle-border)"
                      stroke-width="1.2"
                    />
                    <text
                      x="25"
                      y="38"
                      text-anchor="middle"
                      class="og-frac-badge"
                      fill="var(--color-brand-subtle-fg)"
                    >
                      1/4
                    </text>

                    <rect
                      x="52"
                      y="16"
                      width="256"
                      height="36"
                      rx="9"
                      fill="var(--study-surface)"
                    />
                    <g clip-path="url(#{safeId}-og-frac-bar-a)">
                      <rect x="52" y="16" width="64" height="36" fill="var(--manip-a-top)" />
                      <rect x="52" y="48" width="64" height="4" fill="var(--manip-a-lip)" />
                      <line
                        x1="116"
                        y1="16"
                        x2="116"
                        y2="52"
                        stroke="var(--manip-a-lip)"
                        stroke-width="1.8"
                      />
                      <line
                        x1="180"
                        y1="16"
                        x2="180"
                        y2="52"
                        stroke="var(--study-border)"
                        stroke-width="1.5"
                      />
                      <line
                        x1="244"
                        y1="16"
                        x2="244"
                        y2="52"
                        stroke="var(--study-border)"
                        stroke-width="1.5"
                      />
                    </g>
                    <rect
                      x="52"
                      y="16"
                      width="256"
                      height="36"
                      rx="9"
                      fill="none"
                      stroke="var(--study-border)"
                      stroke-width="1.5"
                    />

                    <rect
                      x="8"
                      y="72"
                      width="34"
                      height="24"
                      rx="7"
                      fill="var(--color-info-subtle)"
                      stroke="var(--color-info-border)"
                      stroke-width="1.2"
                    />
                    <text
                      x="25"
                      y="88"
                      text-anchor="middle"
                      class="og-frac-badge"
                      fill="var(--color-info-fg)"
                    >
                      1/8
                    </text>

                    <rect
                      x="52"
                      y="66"
                      width="256"
                      height="36"
                      rx="9"
                      fill="var(--study-surface)"
                    />
                    <g clip-path="url(#{safeId}-og-frac-bar-b)">
                      <rect x="52" y="66" width="32" height="36" fill="var(--manip-b-top)" />
                      <rect
                        x="52"
                        y="66"
                        width="32"
                        height="36"
                        fill="url(#{safeId}-og-frac-hatch)"
                      />
                      <rect x="52" y="98" width="32" height="4" fill="var(--manip-b-lip)" />
                      <line
                        x1="84"
                        y1="66"
                        x2="84"
                        y2="102"
                        stroke="var(--manip-b-lip)"
                        stroke-width="1.8"
                      />
                      <line
                        x1="116"
                        y1="66"
                        x2="116"
                        y2="102"
                        stroke="var(--study-border)"
                        stroke-width="1.3"
                      />
                      <line
                        x1="148"
                        y1="66"
                        x2="148"
                        y2="102"
                        stroke="var(--study-border)"
                        stroke-width="1.3"
                      />
                      <line
                        x1="180"
                        y1="66"
                        x2="180"
                        y2="102"
                        stroke="var(--study-border)"
                        stroke-width="1.3"
                      />
                      <line
                        x1="212"
                        y1="66"
                        x2="212"
                        y2="102"
                        stroke="var(--study-border)"
                        stroke-width="1.3"
                      />
                      <line
                        x1="244"
                        y1="66"
                        x2="244"
                        y2="102"
                        stroke="var(--study-border)"
                        stroke-width="1.3"
                      />
                      <line
                        x1="276"
                        y1="66"
                        x2="276"
                        y2="102"
                        stroke="var(--study-border)"
                        stroke-width="1.3"
                      />
                    </g>
                    <rect
                      x="52"
                      y="66"
                      width="256"
                      height="36"
                      rx="9"
                      fill="none"
                      stroke="var(--study-border)"
                      stroke-width="1.5"
                    />
                  </svg>
                  <div class="og-meta-line">4 equal cuts vs. 8 equal cuts | 1/4 &gt; 1/8</div>
                </div>
              {:else}
                <div class="og-visual">
                  <div class="og-swatch-strip" aria-hidden="true">
                    <span class="og-chip" style:background-color="#7ecf58"></span>
                    <span class="og-chip" style:background-color="#38c2ff"></span>
                    <span class="og-chip og-chip--birch" style:background-color="#f3ede0"></span>
                    <span class="og-chip" style:background-color="#121210"></span>
                  </div>
                  <div class="og-meta-line og-meta-line--mono">studytree.org/press</div>
                  <div class="og-pills">
                    <span class="og-pill og-pill--brand">SVG + 2x PNG</span>
                    <span class="og-pill">Silent MP4</span>
                  </div>
                </div>
              {/if}
            </div>

            {#snippet guides()}
              <div class="sz-safe sz-safe--og">
                <span class="sz-tag sz-tag--tr">48px Outer Margin Safe Box</span>
              </div>
            {/snippet}
          </PressAssetCanvas>
        {/snippet}

        {#snippet foot()}
          <PressCopyButton
            copied={copiedKey === ogAltKey}
            label="Copy Alt Text"
            onclick={() =>
              onCopy(ogAltKey, card.altText, `Copied alt text for ${card.name}.`, 'alt_text')}
          />
          <div class="btn-pair">
            <!-- eslint-disable svelte/no-navigation-without-resolve -->
            <Button
              variant="outline"
              size="xs"
              href={card.pngUrl}
              download={card.pngFilename}
              target="_blank"
              rel="noopener"
              onclick={() => onTrackDownload('og_card')}
            >
              Download PNG
            </Button>
            <Button
              variant="outline"
              size="xs"
              href={card.webpUrl}
              download={card.webpFilename}
              target="_blank"
              rel="noopener"
              onclick={() => onTrackDownload('og_card')}
            >
              WebP
            </Button>
            <!-- eslint-enable svelte/no-navigation-without-resolve -->
          </div>
        {/snippet}
      </PressAssetCard>
    {/each}
  </div>
</PressSection>

<style>
  .toolbar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .seg-group {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 3px;
    border-radius: 10px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .seg-btn {
    height: 26px;
    padding: 0 10px;
    border-radius: 7px;
    border: 1px solid transparent;
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-secondary);
    white-space: nowrap;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast),
      border-color var(--transition-fast);
  }

  .seg-btn:hover:not(.seg-btn--active) {
    color: var(--color-text);
  }

  .seg-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .seg-btn--active {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border-color: var(--color-btn-outline-border);
    box-shadow: inset 0 -1.5px 0 var(--color-btn-outline-lip);
  }

  .og-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
  }

  .sz-safe--og {
    inset: 7.6% 4%;
  }

  .og-inner {
    position: absolute;
    inset: 0;
    padding: 8.5% 5.2%;
    display: grid;
    grid-template-columns: 1.12fr 0.88fr;
    gap: 3.5%;
    align-items: center;
  }

  .og-copy {
    display: flex;
    flex-direction: column;
    gap: 1.4cqw;
    min-width: 0;
  }

  .og-brand {
    display: inline-flex;
    align-items: center;
    gap: 1.1cqw;
    font-family: var(--font-sans);
    font-size: clamp(9.5px, 2.5cqw, 14px);
    letter-spacing: -0.025em;
    line-height: 1;
  }

  .og-brand :global(svg) {
    width: clamp(14px, 3.6cqw, 22px);
    height: clamp(14px, 3.6cqw, 22px);
  }

  .og-brand__study {
    font-weight: 500;
    color: var(--color-text);
  }

  .og-brand__tree {
    font-weight: 700;
    color: #7ecf58;
  }

  .og-brand__tm {
    font-size: 0.5em;
    font-weight: 600;
    color: var(--color-text-muted);
    position: relative;
    top: -0.68em;
    margin-left: 1px;
  }

  .og-title {
    font-family: var(--font-display);
    font-size: clamp(10.5px, 3.4cqw, 20px);
    font-weight: 700;
    line-height: 1.14;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .og-sub {
    font-size: clamp(8px, 1.95cqw, 11.5px);
    line-height: 1.36;
    color: var(--color-text-secondary);
  }

  .og-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 1cqw;
  }

  .og-pill {
    display: inline-flex;
    align-items: center;
    width: fit-content;
    padding: 0.45cqw 1.35cqw;
    border-radius: var(--radius-full);
    font-size: clamp(7.5px, 1.65cqw, 10px);
    font-weight: 600;
    line-height: 1.2;
    border: 1px solid var(--color-border);
    background-color: var(--color-surface-subtle);
    color: var(--color-text-secondary);
    white-space: nowrap;
  }

  .og-pill--brand {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .og-pill--info {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .og-visual {
    background-color: var(--study-bg);
    border: 1px solid var(--study-border);
    border-radius: 10px;
    padding: 2cqw;
    display: flex;
    flex-direction: column;
    gap: 1.3cqw;
    box-shadow: var(--shadow-sm);
    min-width: 0;
  }

  .og-visual--center {
    align-items: center;
  }

  .og-subject-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1cqw;
    font-size: clamp(7.5px, 1.7cqw, 10px);
    font-weight: 700;
    color: var(--study-text);
  }

  .og-subject-item {
    display: inline-flex;
    align-items: center;
    gap: 0.6cqw;
    min-width: 0;
  }

  .og-meta-line {
    font-size: clamp(7px, 1.6cqw, 9.5px);
    color: var(--study-muted);
  }

  .og-meta-line--mono {
    font-family: var(--font-mono);
  }

  .og-gh-stack {
    display: flex;
    flex-direction: column;
    gap: 1.3cqw;
    min-width: 0;
  }

  .og-gh-frame {
    border-radius: 8px;
    padding: 1.4cqw;
  }

  .og-gh-frame--light {
    border: 1px solid #e6e3dc;
    background-color: #faf9f6;
  }

  .og-gh-frame--dark {
    border: 1px solid #262933;
    background-color: #0f1115;
  }

  .og-keypad {
    display: flex;
    gap: 1cqw;
    justify-content: center;
  }

  .og-key {
    width: clamp(16px, 4.4cqw, 26px);
    height: clamp(16px, 4.4cqw, 26px);
    border-radius: 6px;
    font-family: var(--font-display);
    font-size: clamp(8px, 2cqw, 11.5px);
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background-color: var(--skc-out-bg);
    color: var(--study-text);
    border: 1px solid var(--skc-out-bd);
    box-shadow:
      inset 0 1px 0 var(--skc-out-sheen),
      inset 0 -1.5px 0 var(--skc-out-lip);
  }

  .og-key--hit {
    background-color: #7ecf58;
    color: #0d2806;
    border-color: #4d962e;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.28),
      inset 0 -1.5px 0 #55a333;
  }

  .og-swatch-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1cqw;
    height: clamp(18px, 6.2cqw, 34px);
  }

  .og-chip {
    border-radius: 5px;
  }

  .og-chip--birch {
    border: 1px solid #dad0bc;
  }

  .og-frac-svg {
    width: 100%;
    height: auto;
    display: block;
  }

  .og-frac-badge {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
  }

  .og-frac-axis {
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    fill: var(--study-muted);
  }

  @media (max-width: 960px) {
    .og-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .seg-btn {
      transition: none;
    }
  }
</style>
