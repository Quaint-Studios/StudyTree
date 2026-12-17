<script lang="ts">
  import { Check, X } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import PressSection from '#lib/components/organisms/press/PressSection.svelte';
  import PressTreeMarkSvg from '#lib/components/organisms/press/PressTreeMarkSvg.svelte';
  import PressWordmarkPreview from '#lib/components/organisms/press/PressWordmarkPreview.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import {
    PRESS_BRAND_DONTS,
    PRESS_BRAND_DOS,
    PRESS_BRAND_MARKS,
    PRESS_COLOR_PALETTE,
  } from '#lib/domain/press/press-kit-data.ts';

  type Props = {
    copiedKey: string | null;
    onCopy: (
      key: string,
      text: string,
      announcement: string,
      analyticsItem: AnalyticsEventPropsMap['Press Copy Action']['item'],
    ) => void;
    onTrackDownload: (asset: AnalyticsEventPropsMap['Press Kit Downloaded']['asset']) => void;
  };

  let { copiedKey, onCopy, onTrackDownload }: Props = $props();
</script>

<PressSection
  id="sec-marks"
  title="Brand marks and usage"
  description="The StudyTree name and sprout mark are held by Quaint Studios LLC and may be used freely for editorial coverage."
  inlineDescription={true}
>
  <div class="marks-grid">
    {#each PRESS_BRAND_MARKS as mark (mark.id)}
      <article class="mark-card">
        <div
          class="mark-card__stage"
          class:mark-card__stage--light={mark.theme === 'light'}
          class:mark-card__stage--dark={mark.theme === 'dark'}
        >
          {#if mark.kind === 'tree-mark'}
            <PressTreeMarkSvg size={62} color="#7ecf58" />
          {:else}
            <PressWordmarkPreview theme={mark.theme} />
          {/if}
        </div>

        <div class="mark-card__foot">
          <div class="mark-card__info">
            <h3 class="mark-card__name">{mark.title}</h3>
            <p class="mark-card__sub">{mark.subtitle}</p>
          </div>
          <div class="btn-pair">
            <!-- eslint-disable svelte/no-navigation-without-resolve -->
            <Button
              variant="outline"
              size="xs"
              href={mark.svgUrl}
              download={mark.svgFilename}
              target="_blank"
              rel="noopener"
              onclick={() => onTrackDownload('wordmark_svg')}
            >
              Download SVG
            </Button>
            <Button
              variant="outline"
              size="xs"
              href={mark.pngUrl}
              download={mark.pngFilename}
              target="_blank"
              rel="noopener"
              onclick={() => onTrackDownload('wordmark_png')}
            >
              Download PNG
            </Button>
            <!-- eslint-enable svelte/no-navigation-without-resolve -->
          </div>
        </div>
      </article>
    {/each}
  </div>

  <div class="dodont-grid">
    <article class="dodont-card dodont-card--do">
      <h3 class="dodont-card__title dodont-card__title--do">Do</h3>
      <ul class="dodont-list">
        {#each PRESS_BRAND_DOS as item (item)}
          <li>
            <span class="dodont-icon dodont-icon--do" aria-hidden="true">
              <Check size={12} strokeWidth={2.6} />
            </span>
            <span>{item}</span>
          </li>
        {/each}
      </ul>
    </article>

    <article class="dodont-card dodont-card--dont">
      <h3 class="dodont-card__title dodont-card__title--dont">Don't</h3>
      <ul class="dodont-list">
        {#each PRESS_BRAND_DONTS as item (item)}
          <li>
            <span class="dodont-icon dodont-icon--dont" aria-hidden="true">
              <X size={12} strokeWidth={2.6} />
            </span>
            <span>{item}</span>
          </li>
        {/each}
      </ul>
    </article>
  </div>
</PressSection>

<PressSection id="sec-palette" title="Brand color palette">
  {#snippet headerRight()}
    <span class="pill">Click any swatch to copy Hex</span>
  {/snippet}

  <div class="swatch-grid">
    {#each PRESS_COLOR_PALETTE as swatch (swatch.id)}
      {@const swatchKey = `swatch-${swatch.id}`}
      <button
        type="button"
        class="swatch-card"
        aria-label="Copy {swatch.name} hex color {swatch.hex}"
        onclick={() =>
          onCopy(swatchKey, swatch.hex, `Copied ${swatch.name} (${swatch.hex}).`, 'color_swatch')}
      >
        <div class="swatch-chip" style:background-color={swatch.hex}>
          <span class="swatch-copy-hint">
            {copiedKey === swatchKey ? 'Copied!' : 'Copy Hex'}
          </span>
        </div>
        <div class="swatch-meta">
          <span class="swatch-name">{swatch.name}</span>
          <span class="swatch-code">{swatch.hex}</span>
          <span class="swatch-rgb">{swatch.rgb}</span>
          <span class="swatch-role">{swatch.role}</span>
        </div>
      </button>
    {/each}
  </div>
</PressSection>

<style>
  .marks-grid,
  .dodont-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .mark-card {
    border: 1px solid var(--color-border);
    border-radius: 14px;
    overflow: hidden;
    background-color: var(--color-surface);
    display: flex;
    flex-direction: column;
  }

  .mark-card__stage {
    height: 146px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    border-bottom: 1px solid var(--color-border-subtle);
  }

  .mark-card__stage--light {
    background-color: #faf9f6;
    color: #1f1e1b;
  }

  .mark-card__stage--dark {
    background-color: #121210;
    color: #f5f4f0;
  }

  .mark-card__foot {
    padding: 12px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .mark-card__info {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .mark-card__name {
    font-size: 13px;
    font-weight: 700;
    color: var(--color-text);
  }

  .mark-card__sub {
    font-size: 11.5px;
    color: var(--color-text-muted);
  }

  .dodont-card {
    border-radius: 14px;
    padding: 16px 18px;
    border: 1px solid var(--color-border);
    background-color: var(--color-surface);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .dodont-card--do {
    border-color: var(--color-success-border);
  }

  .dodont-card--dont {
    border-color: var(--color-error-border);
  }

  .dodont-card__title {
    font-family: var(--font-display);
    font-size: 0.9375rem;
    font-weight: 700;
  }

  .dodont-card__title--do {
    color: var(--color-success-fg);
  }

  .dodont-card__title--dont {
    color: var(--color-error-fg);
  }

  .dodont-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .dodont-list li {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .dodont-icon {
    width: 18px;
    height: 18px;
    border-radius: var(--radius-full);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .dodont-icon--do {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
  }

  .dodont-icon--dont {
    background-color: var(--color-error-subtle);
    color: var(--color-error-fg);
  }

  .swatch-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: 12px;
  }

  .swatch-card {
    border: 1px solid var(--color-border);
    border-radius: 13px;
    overflow: hidden;
    background-color: var(--color-surface);
    text-align: left;
    display: flex;
    flex-direction: column;
    transition:
      transform 120ms ease,
      border-color var(--transition-fast);
  }

  .swatch-card:hover {
    transform: translateY(-2px);
    border-color: var(--color-brand);
  }

  .swatch-card:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .swatch-chip {
    height: 68px;
    width: 100%;
    border-bottom: 1px solid var(--color-border-subtle);
    position: relative;
  }

  .swatch-copy-hint {
    position: absolute;
    right: 8px;
    bottom: 7px;
    font-size: 10.5px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: var(--radius-full);
    background-color: rgba(18, 18, 16, 0.78);
    color: #f5f4f0;
  }

  .swatch-meta {
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .swatch-name {
    font-size: 13px;
    font-weight: 700;
    color: var(--color-text);
  }

  .swatch-code {
    font-family: var(--font-mono);
    font-size: 11.5px;
    color: var(--color-text-secondary);
  }

  .swatch-rgb {
    font-family: var(--font-mono);
    font-size: 10.5px;
    color: var(--color-text-muted);
  }

  .swatch-role {
    font-size: 11px;
    color: var(--color-text-muted);
    margin-top: 2px;
  }

  @media (max-width: 768px) {
    .marks-grid,
    .dodont-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 640px) {
    .swatch-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .swatch-card {
      transition: none;
    }

    .swatch-card:hover {
      transform: none;
    }
  }
</style>
