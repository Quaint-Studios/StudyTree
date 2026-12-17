<script lang="ts">
  import { BookOpen, FlaskConical, Pi } from '@lucide/svelte';
  import PressFiveFrameSvg from '#lib/components/organisms/press/PressFiveFrameSvg.svelte';
  import PressTreeMarkSvg from '#lib/components/organisms/press/PressTreeMarkSvg.svelte';
  import type {
    PressAssetTheme,
    PressScreenshotPreviewKind,
    PressVideoPreviewKind,
  } from '#lib/domain/press/press-kit-data.ts';

  type Props = {
    kind: PressScreenshotPreviewKind | PressVideoPreviewKind;
    prefix: string;
    theme?: PressAssetTheme;
  };

  let { kind, prefix, theme = 'light' }: Props = $props();

  const PREVIEW_KEYS: readonly number[] = [1, 2, 3, 4, 5];

  const resolvedThemeClass = $derived(theme === 'dark' ? 'asset-dark' : 'asset-light');
</script>

{#snippet sciencePrismSvg()}
  <svg
    class="vector-svg"
    viewBox="0 0 320 116"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <circle
      cx="142"
      cy="59"
      r="50"
      fill="none"
      stroke="var(--prism-dial-ring)"
      stroke-width="1.8"
      stroke-dasharray="5 4"
    />
    <circle
      cx="142"
      cy="59"
      r="37"
      fill="none"
      stroke="var(--prism-dial-ring)"
      stroke-width="1.2"
      opacity="0.58"
    />
    <rect
      x="24"
      y="56"
      width="84"
      height="8"
      rx="4"
      fill="var(--prism-beam-in)"
      opacity="0.84"
      transform="rotate(-7 66 60)"
    />
    <rect
      x="184"
      y="25"
      width="96"
      height="12"
      rx="6"
      fill="var(--manip-c-lip)"
      transform="translate(0 2.5) rotate(-7 232 31)"
    />
    <rect
      x="184"
      y="25"
      width="96"
      height="12"
      rx="6"
      fill="var(--manip-c-top)"
      stroke="var(--manip-c-rim)"
      stroke-width="1.1"
      transform="rotate(-7 232 31)"
    />
    <rect
      x="188"
      y="51"
      width="102"
      height="12"
      rx="6"
      fill="var(--manip-a-lip)"
      transform="translate(0 2.5)"
    />
    <rect
      x="188"
      y="51"
      width="102"
      height="12"
      rx="6"
      fill="var(--manip-a-top)"
      stroke="var(--manip-a-rim)"
      stroke-width="1.1"
    />
    <rect
      x="184"
      y="77"
      width="96"
      height="12"
      rx="6"
      fill="var(--manip-b-lip)"
      transform="translate(0 2.5) rotate(7 232 83)"
    />
    <rect
      x="184"
      y="77"
      width="96"
      height="12"
      rx="6"
      fill="var(--manip-b-top)"
      stroke="var(--manip-b-rim)"
      stroke-width="1.1"
      transform="rotate(7 232 83)"
    />
    <path
      d="M 136 24 Q 142 15 148 24 L 182 84 Q 187 92 177 92 L 107 92 Q 97 92 102 84 Z"
      fill="var(--prism-lip)"
      transform="translate(0 4.5)"
    />
    <path
      d="M 136 24 Q 142 15 148 24 L 182 84 Q 187 92 177 92 L 107 92 Q 97 92 102 84 Z"
      fill="var(--prism-face)"
      stroke="var(--prism-edge)"
      stroke-width="2.2"
    />
    <ellipse
      cx="131"
      cy="50"
      rx="4.5"
      ry="12"
      fill="var(--prism-glare)"
      transform="rotate(28 131 50)"
    />
  </svg>
{/snippet}

{#snippet readingTilesSvg()}
  <svg
    class="vector-svg"
    viewBox="0 0 320 114"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <rect x="52" y="26" width="76" height="48" rx="15" fill="var(--manip-a-lip)" />
    <rect
      x="52"
      y="22"
      width="76"
      height="48"
      rx="15"
      fill="var(--manip-a-top)"
      stroke="var(--manip-a-rim)"
      stroke-width="1.4"
    />
    <text x="90" y="54" text-anchor="middle" class="reading-letter" fill="#0d2806">c</text>
    <rect x="148" y="26" width="118" height="48" rx="15" fill="var(--manip-b-lip)" />
    <rect
      x="148"
      y="22"
      width="118"
      height="48"
      rx="15"
      fill="var(--manip-b-top)"
      stroke="var(--manip-b-rim)"
      stroke-width="1.4"
    />
    <text x="207" y="54" text-anchor="middle" class="reading-letter" fill="#ffffff">at</text>
    <path
      d="M 90 83 Q 148 105 207 83"
      fill="none"
      stroke="#7ecf58"
      stroke-width="3.4"
      stroke-linecap="round"
    />
    <circle cx="90" cy="83" r="4.5" fill="#56b828" />
    <circle cx="207" cy="83" r="4.5" fill="#1ba3ec" />
  </svg>
{/snippet}

{#snippet miniLandingFallback(themeClass: string)}
  <div class="mini-scene {themeClass}">
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={14} />
        <span>Study<span class="mini-scene__brand-accent">Tree</span></span>
      </span>
      <span class="mini-scene__links">Learn | Subjects | FAQ</span>
    </div>
    <div class="mini-scene__headline">Master STEM, languages, and art.</div>
    <div class="mini-scene__cards">
      <div class="mini-card mini-card--live">
        <div class="mini-card__label">
          <Pi size={12} strokeWidth={2} aria-hidden="true" />
          <span>Math</span>
        </div>
        <PressFiveFrameSvg prefix="{prefix}-land" showBars={true} />
      </div>
      <div class="mini-card">
        <div class="mini-card__label">
          <FlaskConical size={12} strokeWidth={2} aria-hidden="true" />
          <span>Science</span>
        </div>
        {@render sciencePrismSvg()}
      </div>
      <div class="mini-card">
        <div class="mini-card__label">
          <BookOpen size={12} strokeWidth={2} aria-hidden="true" />
          <span>Reading</span>
        </div>
        {@render readingTilesSvg()}
      </div>
    </div>
  </div>
{/snippet}

{#snippet miniLessonFallback(themeClass: string, showFeedback: boolean)}
  <div class="mini-lesson {themeClass}">
    <div class="mini-lesson__bar">
      <span class="mini-lesson__title">Subitizing</span>
      <span class="mini-lesson__progress" aria-hidden="true">
        <span class="mini-lesson__progress-fill"></span>
      </span>
    </div>
    <div class="mini-lesson__stage">
      <div class="mini-lesson__tray">
        <PressFiveFrameSvg prefix="{prefix}-lesson" showBars={showFeedback} />
      </div>
      <div class="mini-keypad" aria-hidden="true">
        {#each PREVIEW_KEYS as keyNum (keyNum)}
          <span class="mini-key" class:mini-key--hit={showFeedback && keyNum === 5}>
            {keyNum}
          </span>
        {/each}
      </div>
    </div>
    {#if showFeedback}
      <div class="mini-lesson__dock">
        <span>Yes, 5! 3 and 2 make 5.</span>
        <span class="mini-lesson__next">Next</span>
      </div>
    {/if}
  </div>
{/snippet}

{#if kind === 'landing'}
  {@render miniLandingFallback(resolvedThemeClass)}
{:else if kind === 'hover-waves'}
  {@render miniLandingFallback('asset-light')}
{:else if kind === 'subitizing'}
  {@render miniLessonFallback(resolvedThemeClass, false)}
{:else if kind === 'subitizing-feedback'}
  {@render miniLessonFallback(resolvedThemeClass, true)}
{:else if kind === 'inline-preview'}
  {@render miniLessonFallback('asset-light', true)}
{:else if kind === 'subitizing-lesson-flow'}
  {@render miniLessonFallback('asset-dark', true)}
{:else if kind === 'layout-switch'}
  <div class="mini-layout asset-light">
    <div class="mini-layout__head">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={14} />
        <span>Learner Home</span>
      </span>
      <span class="mini-layout__segs">
        <span class="mini-layout__seg mini-layout__seg--active">Default</span>
        <span class="mini-layout__seg">Compact</span>
        <span class="mini-layout__seg">Browse</span>
      </span>
    </div>
    <div class="mini-layout__split">
      <div class="mini-layout__pane asset-light">
        <span class="mini-layout__pane-lbl">Light</span>
        <PressFiveFrameSvg prefix="{prefix}-ls-l" showBars={true} />
      </div>
      <div class="mini-layout__pane asset-dark">
        <span class="mini-layout__pane-lbl">Dark</span>
        <PressFiveFrameSvg prefix="{prefix}-ls-d" showBars={false} />
      </div>
    </div>
  </div>
{:else}
  <div class="mini-egg asset-light">
    <div class="mini-egg__label">Age group</div>
    <div class="mini-egg__grid">
      <span class="mini-egg__opt">Under 13</span>
      <span class="mini-egg__opt">13 to 17</span>
      <span class="mini-egg__opt mini-egg__opt--senior">Senior</span>
    </div>
    <div class="mini-egg__caption">Click 5 ring | Click 7 ring | Click 10 burst flip</div>
  </div>
{/if}

<style>
  .vector-svg {
    width: 100%;
    height: auto;
    display: block;
  }

  .reading-letter {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 25px;
  }

  .mini-scene,
  .mini-layout,
  .mini-egg {
    width: 100%;
    height: 100%;
    border-radius: 10px;
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    display: flex;
    flex-direction: column;
  }

  .mini-scene {
    padding: 10px;
    gap: 7px;
  }

  .mini-scene__nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }

  .mini-scene__brand {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 10.5px;
    font-weight: 700;
    color: var(--color-text);
  }

  .mini-scene__brand-accent {
    color: #7ecf58;
  }

  .mini-scene__links {
    font-size: 9px;
    color: var(--color-text-muted);
  }

  .mini-scene__headline {
    text-align: center;
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-text);
  }

  .mini-scene__cards {
    flex: 1 1 auto;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;
    background-color: var(--study-bg);
    border: 1px solid var(--study-border);
    border-radius: 8px;
    padding: 7px;
    align-items: center;
  }

  .mini-card {
    border: 1px solid var(--study-border);
    border-radius: 6px;
    padding: 5px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    background-color: var(--study-surface);
  }

  .mini-card--live {
    border-color: var(--color-brand-subtle-border);
  }

  .mini-card__label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 9px;
    font-weight: 700;
    color: var(--study-text);
  }

  .mini-lesson {
    width: 100%;
    height: 100%;
    border-radius: 10px;
    border: 1px solid var(--study-border);
    background-color: var(--study-bg);
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
  }

  .mini-lesson__bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .mini-lesson__title {
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 700;
    color: var(--study-text);
  }

  .mini-lesson__progress {
    flex: 1 1 auto;
    max-width: 140px;
    height: 6px;
    border-radius: var(--radius-full);
    background-color: var(--study-border);
    overflow: hidden;
  }

  .mini-lesson__progress-fill {
    display: block;
    width: 68%;
    height: 100%;
    background-color: #7ecf58;
  }

  .mini-lesson__stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .mini-lesson__tray {
    width: 78%;
    max-width: 240px;
  }

  .mini-keypad {
    display: flex;
    gap: 6px;
    justify-content: center;
  }

  .mini-key {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background-color: var(--skc-out-bg);
    color: var(--study-text);
    border: 1px solid var(--skc-out-bd);
    box-shadow:
      inset 0 1px 0 var(--skc-out-sheen),
      inset 0 -2px 0 var(--skc-out-lip);
  }

  .mini-key--hit {
    background-color: #7ecf58;
    color: #0d2806;
    border-color: #4d962e;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.28),
      inset 0 -2px 0 #55a333;
  }

  .mini-lesson__dock {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 9px;
    border-radius: 8px;
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-size: 10.5px;
    font-weight: 700;
  }

  .mini-lesson__next {
    padding: 2px 8px;
    border-radius: 6px;
    background-color: #7ecf58;
    color: #0d2806;
    font-size: 10px;
  }

  .mini-layout {
    padding: 10px;
    gap: 8px;
  }

  .mini-layout__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }

  .mini-layout__segs {
    display: inline-flex;
    gap: 3px;
    padding: 2px;
    border-radius: 7px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    font-size: 9px;
    font-weight: 600;
  }

  .mini-layout__seg {
    padding: 2px 6px;
    border-radius: 5px;
    color: var(--color-text-secondary);
  }

  .mini-layout__seg--active {
    background-color: var(--color-surface);
    color: var(--color-text);
  }

  .mini-layout__split {
    flex: 1 1 auto;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    align-items: center;
  }

  .mini-layout__pane {
    height: 100%;
    border-radius: 8px;
    border: 1px solid var(--study-border);
    background-color: var(--study-bg);
    padding: 8px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
  }

  .mini-layout__pane-lbl {
    font-family: var(--font-mono);
    font-size: 9.5px;
    font-weight: 700;
    color: var(--study-muted);
  }

  .mini-egg {
    padding: 14px;
    justify-content: center;
    gap: 10px;
  }

  .mini-egg__label {
    font-size: 11px;
    font-weight: 700;
    color: var(--color-text-secondary);
  }

  .mini-egg__grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px;
  }

  .mini-egg__opt {
    border: 1px solid var(--color-border);
    border-radius: 9px;
    padding: 9px 6px;
    text-align: center;
    font-size: 11px;
    font-weight: 600;
    background-color: #ffffff;
    color: #1f1e1b;
  }

  .mini-egg__opt--senior {
    border: 1.5px solid #65b046;
    font-weight: 700;
    background-color: #f0faed;
    color: #1d500e;
    box-shadow: inset 0 -2px 0 #cbe8c0;
  }

  .mini-egg__caption {
    font-size: 10px;
    color: var(--color-text-muted);
    text-align: center;
  }
</style>
