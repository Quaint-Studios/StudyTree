<script lang="ts">
  import { BookOpen, FlaskConical, Pi } from '@lucide/svelte';
  import PressFiveFrameSvg from '#lib/components/organisms/press/PressFiveFrameSvg.svelte';
  import PressTreeMarkSvg from '#lib/components/organisms/press/PressTreeMarkSvg.svelte';
  import type {
    PressAssetTheme,
    PressScreenshotPreviewKind,
    PressVideoPreviewKind,
  } from '#lib/domain/press/press-kit-data.ts';

  type PressFallbackKind = PressScreenshotPreviewKind | PressVideoPreviewKind;

  type Props = {
    kind: PressFallbackKind;
    prefix: string;
    theme?: PressAssetTheme;
  };

  let { kind, prefix, theme = 'light' }: Props = $props();

  const PREVIEW_KEYS: readonly number[] = [1, 2, 3, 4, 5];

  const FALLBACK_KIND_REGISTRY: Readonly<Record<PressFallbackKind, true>> = {
    landing: true,
    subitizing: true,
    'subitizing-feedback': true,
    'subitizing-twin-frame': true,
    'fractions-bar': true,
    'fractions-number-line': true,
    'fractions-equivalence': true,
    'fractions-benchmarks': true,
    'fractions-hub': true,
    'math-catalog': true,
    'subitizing-hub': true,
    'subitizing-overview': true,
    'guest-progress': true,
    'family-child-switcher': true,
    'family-dashboard': true,
    'account-privacy': true,
    'integral-calculus-syllabus': true,
    'guest-claim-banner': true,
    'feedback-inbox': true,
    'hover-waves': true,
    'inline-preview': true,
    'layout-switch': true,
    'subitizing-lesson-flow': true,
    'senior-easter-egg': true,
    'math-catalog-filter': true,
    'guest-progress-flow': true,
    'family-child-mode': true,
    'fractions-bar-proof': true,
  };

  const resolvedThemeClass = $derived(theme === 'dark' ? 'asset-dark' : 'asset-light');
  const resolvedFallbackKind = $derived(FALLBACK_KIND_REGISTRY[kind] ? kind : kind);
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
  <div class="mini-scene {themeClass}" data-fallback-kind={kind}>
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
  <div class="mini-lesson {themeClass}" data-fallback-kind={kind}>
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

{#snippet miniCatalogFallback(themeClass: string, showFilteredSearch: boolean)}
  <div class="mini-scene {themeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={13} />
        <span>Mathematics</span>
      </span>
      <span class="mini-scene__links">77 courses &middot; 6 stages</span>
    </div>
    <div class="mini-search">
      <span class="mini-search__text">
        {showFilteredSearch ? 'Calculus 1' : 'Search courses or school names...'}
      </span>
      <span class="mini-chip mini-chip--active">
        {showFilteredSearch ? 'Stage 4' : 'Stage 1 (7)'}
      </span>
    </div>
    <div class="mini-chip-row">
      <span class="mini-chip">All 6 stages</span>
      <span class="mini-chip" class:mini-chip--active={!showFilteredSearch}>Stage 1</span>
      <span class="mini-chip">Stage 2</span>
      <span class="mini-chip" class:mini-chip--active={showFilteredSearch}>Stage 4</span>
    </div>
    <div class="mini-list">
      <div class="mini-row mini-row--live">
        <span class="mini-row__title">
          {showFilteredSearch ? '21. Limits & Derivatives' : '01. Subitizing'}
        </span>
        <span class="mini-chip mini-chip--brand">
          {showFilteredSearch ? 'Matches "Calculus 1"' : 'Start Lesson'}
        </span>
      </div>
      <div class="mini-row">
        <span class="mini-row__title">
          {showFilteredSearch ? 'Before this: Precalculus' : '02. Counting & Cardinality'}
        </span>
        <span class="mini-chip">{showFilteredSearch ? 'Prerequisites' : 'Planned'}</span>
      </div>
    </div>
  </div>
{/snippet}

{#snippet miniGuestProgressFallback(themeClass: string)}
  <div class="mini-scene {themeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={13} />
        <span>Learner Home</span>
      </span>
      <span class="mini-chip mini-chip--brand">1 lesson &middot; 3 sessions</span>
    </div>
    <div class="mini-panel">
      <div class="mini-panel__title">Progress saved on this device</div>
      <div class="mini-panel__sub">Stored only in this browser with zero tracking cookies.</div>
      <div class="mini-panel__foot">
        <span class="mini-switch">
          <span class="mini-switch__pill" aria-hidden="true"></span>
          <span>Always save on this device</span>
        </span>
        <span class="mini-chip-row">
          <span class="mini-chip">Export JSON</span>
          <span class="mini-chip">Clear</span>
        </span>
      </div>
    </div>
    <div class="mini-row">
      <span class="mini-row__title">Subitizing (Stage 1)</span>
      <span class="mini-chip mini-chip--brand">Completed</span>
    </div>
  </div>
{/snippet}

{#snippet miniGuestClaimFallback(themeClass: string, showConfirmStep: boolean)}
  <div class="mini-scene {themeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={13} />
        <span>Learner Home</span>
      </span>
      <span class="mini-chip mini-chip--brand">1 browser session</span>
    </div>
    <div class="mini-panel">
      <div class="mini-panel__title">
        {showConfirmStep ? 'Confirm saving guest progress' : 'Guest progress found on this browser'}
      </div>
      <div class="mini-panel__sub">
        {showConfirmStep
          ? 'Save browser-only Subitizing progress into the selected learner profile.'
          : 'Choose a learner profile to claim saved progress, or dismiss this banner.'}
      </div>
      <div class="mini-chip-row">
        <span class="mini-chip">My account</span>
        <span class="mini-chip mini-chip--active">Sprout</span>
        <span class="mini-chip">Clover</span>
      </div>
    </div>
    <div class="mini-row mini-row--live">
      <span class="mini-row__title">
        {showConfirmStep ? 'Target: Sprout (child profile)' : 'Save guest progress to Sprout'}
      </span>
      <span class="mini-chip-row">
        <span class="mini-chip">{showConfirmStep ? 'Cancel' : 'Dismiss'}</span>
        <span class="mini-chip mini-chip--brand">
          {showConfirmStep ? 'Confirm Claim' : 'Claim progress'}
        </span>
      </span>
    </div>
  </div>
{/snippet}

{#snippet miniFractionsBarFallback(themeClass: string, showUnequalNote: boolean)}
  <div class="mini-lesson {themeClass}" data-fallback-kind={resolvedFallbackKind}>
    <div class="mini-lesson__bar">
      <span class="mini-lesson__title">Why More Cuts Shrink Each Piece</span>
      <span class="mini-lesson__progress" aria-hidden="true">
        <span class="mini-lesson__progress-fill"></span>
      </span>
    </div>
    <div class="mini-frac-stage">
      <svg
        class="vector-svg"
        viewBox="0 0 320 96"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id="{prefix}-fbar-a">
            <rect x="46" y="8" width="262" height="30" rx="8" />
          </clipPath>
          <clipPath id="{prefix}-fbar-b">
            <rect x="46" y="48" width="262" height="30" rx="8" />
          </clipPath>
          <pattern
            id="{prefix}-fbar-hatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(8, 38, 64, 0.34)" stroke-width="2.2" />
          </pattern>
        </defs>
        <line
          x1="46"
          y1="2"
          x2="46"
          y2="86"
          stroke="var(--study-muted)"
          stroke-width="1.2"
          stroke-dasharray="3 3"
          opacity="0.5"
        />
        <text x="46" y="94" text-anchor="middle" class="mini-svg-axis">0</text>
        <text x="308" y="94" text-anchor="middle" class="mini-svg-axis">1</text>

        <rect
          x="6"
          y="12"
          width="32"
          height="22"
          rx="6"
          fill="var(--color-brand-subtle)"
          stroke="var(--color-brand-subtle-border)"
          stroke-width="1.1"
        />
        <text
          x="22"
          y="27"
          text-anchor="middle"
          class="mini-svg-badge"
          fill="var(--color-brand-subtle-fg)"
        >
          1/4
        </text>
        <rect x="46" y="8" width="262" height="30" rx="8" fill="var(--study-surface)" />
        <g clip-path="url(#{prefix}-fbar-a)">
          <rect x="46" y="8" width="65.5" height="30" fill="var(--manip-a-top)" />
          <rect x="46" y="34.5" width="65.5" height="3.5" fill="var(--manip-a-lip)" />
          <line
            x1="111.5"
            y1="8"
            x2="111.5"
            y2="38"
            stroke="var(--manip-a-lip)"
            stroke-width="1.6"
          />
          <line x1="177" y1="8" x2="177" y2="38" stroke="var(--study-border)" stroke-width="1.4" />
          <line
            x1="242.5"
            y1="8"
            x2="242.5"
            y2="38"
            stroke="var(--study-border)"
            stroke-width="1.4"
          />
        </g>
        <rect
          x="46"
          y="8"
          width="262"
          height="30"
          rx="8"
          fill="none"
          stroke="var(--study-border)"
          stroke-width="1.4"
        />

        <rect
          x="6"
          y="52"
          width="32"
          height="22"
          rx="6"
          fill="var(--color-info-subtle)"
          stroke="var(--color-info-border)"
          stroke-width="1.1"
        />
        <text x="22" y="67" text-anchor="middle" class="mini-svg-badge" fill="var(--color-info-fg)">
          1/8
        </text>
        <rect x="46" y="48" width="262" height="30" rx="8" fill="var(--study-surface)" />
        <g clip-path="url(#{prefix}-fbar-b)">
          <rect x="46" y="48" width="32.75" height="30" fill="var(--manip-b-top)" />
          <rect x="46" y="48" width="32.75" height="30" fill="url(#{prefix}-fbar-hatch)" />
          <rect x="46" y="74.5" width="32.75" height="3.5" fill="var(--manip-b-lip)" />
          <line
            x1="78.75"
            y1="48"
            x2="78.75"
            y2="78"
            stroke="var(--manip-b-lip)"
            stroke-width="1.6"
          />
          <line
            x1="111.5"
            y1="48"
            x2="111.5"
            y2="78"
            stroke="var(--study-border)"
            stroke-width="1.2"
          />
          <line
            x1="144.25"
            y1="48"
            x2="144.25"
            y2="78"
            stroke="var(--study-border)"
            stroke-width="1.2"
          />
          <line x1="177" y1="48" x2="177" y2="78" stroke="var(--study-border)" stroke-width="1.2" />
          <line
            x1="209.75"
            y1="48"
            x2="209.75"
            y2="78"
            stroke="var(--study-border)"
            stroke-width="1.2"
          />
          <line
            x1="242.5"
            y1="48"
            x2="242.5"
            y2="78"
            stroke="var(--study-border)"
            stroke-width="1.2"
          />
          <line
            x1="275.25"
            y1="48"
            x2="275.25"
            y2="78"
            stroke="var(--study-border)"
            stroke-width="1.2"
          />
        </g>
        <rect
          x="46"
          y="48"
          width="262"
          height="30"
          rx="8"
          fill="none"
          stroke="var(--study-border)"
          stroke-width="1.4"
        />
      </svg>
    </div>
    <div class="mini-lesson__dock">
      <span>
        {showUnequalNote
          ? '1/4 is wider than 1/8. Uneven cuts do not make 1/4.'
          : 'Yes, 1/4! Fewer equal cuts make larger pieces.'}
      </span>
      <span class="mini-lesson__next">Next</span>
    </div>
  </div>
{/snippet}

{#snippet miniCompactFiveFrame(framePrefix: string, leafCount: number)}
  <svg
    class="vector-svg"
    viewBox="0 0 160 44"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <clipPath id="{framePrefix}-tray">
        <rect x="4" y="4" width="152" height="36" rx="10" />
      </clipPath>
    </defs>
    <rect x="4" y="6" width="152" height="36" rx="10" fill="var(--tray-lip)" />
    <rect x="4" y="4" width="152" height="36" rx="10" fill="var(--tray-bg)" />
    <g clip-path="url(#{framePrefix}-tray)">
      <rect
        x="4"
        y="5"
        width="152"
        height="36"
        rx="10"
        fill="none"
        stroke="var(--tray-inner-top)"
        stroke-width="1.4"
      />
    </g>
    <rect
      x="4"
      y="4"
      width="152"
      height="36"
      rx="10"
      fill="none"
      stroke="var(--tray-border)"
      stroke-width="1.1"
    />
    {#each PREVIEW_KEYS as slotNum, idx (slotNum)}
      {@const wx = 10 + idx * 28.5}
      {@const isLeaf = idx < leafCount}
      <rect
        x={wx}
        y="9"
        width="25"
        height="26"
        rx="7"
        fill="var(--well-fill)"
        stroke="var(--well-border)"
        stroke-width="1"
      />
      <rect
        x={wx + 4.5}
        y="15.5"
        width="16"
        height="15"
        rx="5.5"
        fill={isLeaf ? 'var(--manip-a-lip)' : 'var(--manip-b-lip)'}
      />
      <rect
        x={wx + 4.5}
        y="13.5"
        width="16"
        height="15"
        rx="5.5"
        fill={isLeaf ? 'var(--manip-a-top)' : 'var(--manip-b-top)'}
        stroke={isLeaf ? 'var(--manip-a-rim)' : 'var(--manip-b-rim)'}
        stroke-width="0.9"
      />
    {/each}
  </svg>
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
{:else if kind === 'subitizing-twin-frame'}
  <div class="mini-lesson {resolvedThemeClass}" data-fallback-kind={resolvedFallbackKind}>
    <div class="mini-lesson__bar">
      <span class="mini-lesson__title">Parts That Make the Same Whole</span>
      <span class="mini-chip mini-chip--brand">Same total: 5</span>
    </div>
    <div class="mini-twin-row">
      <div class="mini-twin-pane">
        <span class="mini-twin-label">3 and 2</span>
        {@render miniCompactFiveFrame(`${prefix}-twin-l`, 3)}
      </div>
      <span class="mini-twin-eq" aria-hidden="true">=</span>
      <div class="mini-twin-pane">
        <span class="mini-twin-label">4 and 1</span>
        {@render miniCompactFiveFrame(`${prefix}-twin-r`, 4)}
      </div>
    </div>
    <div class="mini-lesson__dock">
      <span>3 and 2 makes 5, and 4 and 1 makes 5.</span>
      <span class="mini-lesson__next">Next</span>
    </div>
  </div>
{:else if kind === 'fractions-bar'}
  {@render miniFractionsBarFallback(resolvedThemeClass, false)}
{:else if kind === 'fractions-bar-proof'}
  {@render miniFractionsBarFallback('asset-light', true)}
{:else if kind === 'fractions-number-line'}
  <div class="mini-lesson {resolvedThemeClass}" data-fallback-kind={resolvedFallbackKind}>
    <div class="mini-lesson__bar">
      <span class="mini-lesson__title">Fractions on the Number Line</span>
      <span class="mini-lesson__progress" aria-hidden="true">
        <span class="mini-lesson__progress-fill"></span>
      </span>
    </div>
    <div class="mini-frac-stage">
      <svg
        class="vector-svg"
        viewBox="0 0 320 96"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="207"
          y="4"
          width="38"
          height="20"
          rx="10"
          fill="var(--color-brand-subtle)"
          stroke="var(--color-brand-subtle-border)"
          stroke-width="1.2"
        />
        <text
          x="226"
          y="18"
          text-anchor="middle"
          class="mini-svg-badge"
          fill="var(--color-brand-subtle-fg)"
        >
          3/4
        </text>
        <path
          d="M 28 60 Q 61 28 94 60"
          fill="none"
          stroke="var(--manip-a-bot)"
          stroke-width="3"
          stroke-linecap="round"
        />
        <path
          d="M 94 60 Q 127 28 160 60"
          fill="none"
          stroke="var(--manip-a-bot)"
          stroke-width="3"
          stroke-linecap="round"
        />
        <path
          d="M 160 60 Q 193 28 226 60"
          fill="none"
          stroke="var(--manip-a-bot)"
          stroke-width="3"
          stroke-linecap="round"
        />
        <path
          d="M 226 60 Q 259 34 292 60"
          fill="none"
          stroke="var(--study-muted)"
          stroke-width="2"
          stroke-dasharray="4 4"
          stroke-linecap="round"
          opacity="0.65"
        />
        <rect x="28" y="59" width="264" height="5" rx="2.5" fill="var(--study-border)" />
        <rect x="26.5" y="50" width="3" height="22" rx="1.5" fill="var(--study-text)" />
        <rect x="290.5" y="50" width="3" height="22" rx="1.5" fill="var(--study-text)" />
        <rect x="93" y="54" width="2" height="14" rx="1" fill="var(--manip-a-lip)" />
        <rect x="159" y="54" width="2" height="14" rx="1" fill="var(--manip-a-lip)" />
        <rect x="225" y="51" width="2.5" height="20" rx="1" fill="var(--manip-a-lip)" />
        <circle
          cx="226"
          cy="61.5"
          r="9"
          fill="var(--manip-a-top)"
          stroke="var(--manip-a-lip)"
          stroke-width="2"
        />
        <circle cx="226" cy="61.5" r="3" fill="#ffffff" />
        <text x="28" y="88" text-anchor="middle" class="mini-svg-endpoint">0</text>
        <text x="292" y="88" text-anchor="middle" class="mini-svg-endpoint">1</text>
      </svg>
    </div>
    <div class="mini-lesson__dock">
      <span>3 equal jumps out of 4 land on 3/4.</span>
      <span class="mini-lesson__next">Next</span>
    </div>
  </div>
{:else if kind === 'fractions-equivalence'}
  <div class="mini-lesson {resolvedThemeClass}" data-fallback-kind={resolvedFallbackKind}>
    <div class="mini-lesson__bar">
      <span class="mini-lesson__title">Same Size, Different Cuts</span>
      <span class="mini-chip">Thirds locked</span>
    </div>
    <div class="mini-frac-stage">
      <svg
        class="vector-svg"
        viewBox="0 0 320 96"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id="{prefix}-feq-a">
            <rect x="46" y="8" width="264" height="30" rx="8" />
          </clipPath>
          <clipPath id="{prefix}-feq-b">
            <rect x="46" y="48" width="264" height="30" rx="8" />
          </clipPath>
          <pattern
            id="{prefix}-feq-hatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(8, 38, 64, 0.34)" stroke-width="2.2" />
          </pattern>
        </defs>

        <rect
          x="6"
          y="12"
          width="32"
          height="22"
          rx="6"
          fill="var(--color-brand-subtle)"
          stroke="var(--color-brand-subtle-border)"
          stroke-width="1.1"
        />
        <text
          x="22"
          y="27"
          text-anchor="middle"
          class="mini-svg-badge"
          fill="var(--color-brand-subtle-fg)"
        >
          2/3
        </text>
        <rect x="46" y="8" width="264" height="30" rx="8" fill="var(--study-surface)" />
        <g clip-path="url(#{prefix}-feq-a)">
          <rect x="46" y="8" width="176" height="30" fill="var(--manip-a-top)" />
          <rect x="46" y="34.5" width="176" height="3.5" fill="var(--manip-a-lip)" />
          <line x1="134" y1="8" x2="134" y2="38" stroke="var(--manip-a-lip)" stroke-width="1.6" />
          <line x1="222" y1="8" x2="222" y2="38" stroke="var(--manip-a-lip)" stroke-width="1.8" />
        </g>
        <rect
          x="46"
          y="8"
          width="264"
          height="30"
          rx="8"
          fill="none"
          stroke="var(--study-border)"
          stroke-width="1.4"
        />

        <rect
          x="6"
          y="52"
          width="32"
          height="22"
          rx="6"
          fill="var(--color-info-subtle)"
          stroke="var(--color-info-border)"
          stroke-width="1.1"
        />
        <text x="22" y="67" text-anchor="middle" class="mini-svg-badge" fill="var(--color-info-fg)">
          4/6
        </text>
        <rect x="46" y="48" width="264" height="30" rx="8" fill="var(--study-surface)" />
        <g clip-path="url(#{prefix}-feq-b)">
          <rect x="46" y="48" width="176" height="30" fill="var(--manip-b-top)" />
          <rect x="46" y="48" width="176" height="30" fill="url(#{prefix}-feq-hatch)" />
          <rect x="46" y="74.5" width="176" height="3.5" fill="var(--manip-b-lip)" />
          <line x1="90" y1="48" x2="90" y2="78" stroke="var(--manip-b-lip)" stroke-width="1.3" />
          <line x1="134" y1="48" x2="134" y2="78" stroke="var(--manip-b-lip)" stroke-width="1.5" />
          <line x1="178" y1="48" x2="178" y2="78" stroke="var(--manip-b-lip)" stroke-width="1.3" />
          <line x1="222" y1="48" x2="222" y2="78" stroke="var(--manip-b-lip)" stroke-width="1.8" />
          <line x1="266" y1="48" x2="266" y2="78" stroke="var(--study-border)" stroke-width="1.3" />
        </g>
        <rect
          x="46"
          y="48"
          width="264"
          height="30"
          rx="8"
          fill="none"
          stroke="var(--study-border)"
          stroke-width="1.4"
        />

        <line
          x1="90"
          y1="6"
          x2="90"
          y2="82"
          stroke="var(--manip-a-lip)"
          stroke-width="1.5"
          stroke-dasharray="4 3"
          opacity="0.8"
        />
        <line
          x1="178"
          y1="6"
          x2="178"
          y2="82"
          stroke="var(--manip-a-lip)"
          stroke-width="1.5"
          stroke-dasharray="4 3"
          opacity="0.8"
        />
        <line
          x1="222"
          y1="4"
          x2="222"
          y2="86"
          stroke="var(--manip-a-bot)"
          stroke-width="2"
          stroke-dasharray="4 3"
        />
        <text x="222" y="94" text-anchor="middle" class="mini-svg-axis">2/3 = 4/6</text>
      </svg>
    </div>
    <div class="mini-lesson__dock">
      <span>2/3 = 4/6. Same shaded length, finer cuts.</span>
      <span class="mini-lesson__next">Next</span>
    </div>
  </div>
{:else if kind === 'fractions-benchmarks'}
  <div class="mini-lesson {resolvedThemeClass}" data-fallback-kind={resolvedFallbackKind}>
    <div class="mini-lesson__bar">
      <span class="mini-lesson__title">Smart Comparing and Benchmarks</span>
      <span class="mini-chip mini-chip--brand">Near 1 whole</span>
    </div>
    <div class="mini-frac-stage">
      <svg
        class="vector-svg"
        viewBox="0 0 320 96"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id="{prefix}-fbench-a">
            <rect x="46" y="10" width="264" height="28" rx="8" />
          </clipPath>
          <clipPath id="{prefix}-fbench-b">
            <rect x="46" y="54" width="264" height="28" rx="8" />
          </clipPath>
          <pattern
            id="{prefix}-fbench-hatch"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(8, 38, 64, 0.34)" stroke-width="2.2" />
          </pattern>
        </defs>

        <rect
          x="6"
          y="13"
          width="32"
          height="22"
          rx="6"
          fill="var(--color-brand-subtle)"
          stroke="var(--color-brand-subtle-border)"
          stroke-width="1.1"
        />
        <text
          x="22"
          y="28"
          text-anchor="middle"
          class="mini-svg-badge"
          fill="var(--color-brand-subtle-fg)"
        >
          5/6
        </text>
        <rect x="46" y="10" width="264" height="28" rx="8" fill="var(--study-surface)" />
        <g clip-path="url(#{prefix}-fbench-a)">
          <rect x="46" y="10" width="220" height="28" fill="var(--manip-a-top)" />
          <rect x="46" y="34.5" width="220" height="3.5" fill="var(--manip-a-lip)" />
          <line x1="90" y1="10" x2="90" y2="38" stroke="var(--manip-a-lip)" stroke-width="1.2" />
          <line x1="134" y1="10" x2="134" y2="38" stroke="var(--manip-a-lip)" stroke-width="1.2" />
          <line x1="178" y1="10" x2="178" y2="38" stroke="var(--manip-a-lip)" stroke-width="1.2" />
          <line x1="222" y1="10" x2="222" y2="38" stroke="var(--manip-a-lip)" stroke-width="1.2" />
          <line x1="266" y1="10" x2="266" y2="38" stroke="var(--manip-a-lip)" stroke-width="1.6" />
        </g>
        <rect
          x="268"
          y="12"
          width="40"
          height="24"
          rx="5"
          fill="rgba(217, 119, 6, 0.16)"
          stroke="#d97706"
          stroke-width="1.6"
          stroke-dasharray="4 3"
        />
        <rect
          x="46"
          y="10"
          width="264"
          height="28"
          rx="8"
          fill="none"
          stroke="var(--study-border)"
          stroke-width="1.4"
        />
        <text x="288" y="48" text-anchor="middle" class="mini-svg-caliper">1/6 left</text>

        <rect
          x="6"
          y="57"
          width="32"
          height="22"
          rx="6"
          fill="var(--color-info-subtle)"
          stroke="var(--color-info-border)"
          stroke-width="1.1"
        />
        <text x="22" y="72" text-anchor="middle" class="mini-svg-badge" fill="var(--color-info-fg)">
          7/8
        </text>
        <rect x="46" y="54" width="264" height="28" rx="8" fill="var(--study-surface)" />
        <g clip-path="url(#{prefix}-fbench-b)">
          <rect x="46" y="54" width="231" height="28" fill="var(--manip-b-top)" />
          <rect x="46" y="54" width="231" height="28" fill="url(#{prefix}-fbench-hatch)" />
          <rect x="46" y="78.5" width="231" height="3.5" fill="var(--manip-b-lip)" />
          <line x1="79" y1="54" x2="79" y2="82" stroke="var(--manip-b-lip)" stroke-width="1.1" />
          <line x1="112" y1="54" x2="112" y2="82" stroke="var(--manip-b-lip)" stroke-width="1.1" />
          <line x1="145" y1="54" x2="145" y2="82" stroke="var(--manip-b-lip)" stroke-width="1.1" />
          <line x1="178" y1="54" x2="178" y2="82" stroke="var(--manip-b-lip)" stroke-width="1.1" />
          <line x1="211" y1="54" x2="211" y2="82" stroke="var(--manip-b-lip)" stroke-width="1.1" />
          <line x1="244" y1="54" x2="244" y2="82" stroke="var(--manip-b-lip)" stroke-width="1.1" />
          <line x1="277" y1="54" x2="277" y2="82" stroke="var(--manip-b-lip)" stroke-width="1.6" />
        </g>
        <rect
          x="279"
          y="56"
          width="29"
          height="24"
          rx="5"
          fill="rgba(217, 119, 6, 0.16)"
          stroke="#d97706"
          stroke-width="1.6"
          stroke-dasharray="4 3"
        />
        <rect
          x="46"
          y="54"
          width="264"
          height="28"
          rx="8"
          fill="none"
          stroke="var(--study-border)"
          stroke-width="1.4"
        />
        <text x="293" y="93" text-anchor="middle" class="mini-svg-caliper">1/8 left</text>
      </svg>
    </div>
    <div class="mini-lesson__dock">
      <span>7/8 is closer to 1 whole than 5/6.</span>
      <span class="mini-lesson__next">Next</span>
    </div>
  </div>
{:else if kind === 'fractions-hub'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={resolvedFallbackKind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__links">Learn / Mathematics / Fractions</span>
      <span class="mini-chip mini-chip--brand">Start Lesson</span>
    </div>
    <div class="mini-panel">
      <div class="mini-panel__title">Fractions, Decimals &amp; Percentages</div>
      <div class="mini-panel__sub">
        Stage 2 &middot; 2 live units, 4 interactive lessons, milestones &amp; FAQs.
      </div>
    </div>
    <div class="mini-two-col">
      <div class="mini-row">
        <span class="mini-row__title">Unit 1</span>
        <span class="mini-chip">Bars &amp; Number Line</span>
      </div>
      <div class="mini-row">
        <span class="mini-row__title">Unit 2</span>
        <span class="mini-chip">Equivalence &amp; Benchmarks</span>
      </div>
    </div>
  </div>
{:else if kind === 'math-catalog'}
  {@render miniCatalogFallback(resolvedThemeClass, false)}
{:else if kind === 'math-catalog-filter'}
  {@render miniCatalogFallback('asset-light', true)}
{:else if kind === 'subitizing-hub'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__links">Learn / Mathematics / Subitizing</span>
      <span class="mini-chip mini-chip--brand">Start Lesson</span>
    </div>
    <div class="mini-panel">
      <div class="mini-panel__title">Subitizing Course Hub</div>
      <div class="mini-panel__sub">
        Stage 1 &middot; Learning milestones, common misconceptions &amp; course FAQs.
      </div>
    </div>
    <div class="mini-two-col">
      <div class="mini-row">
        <span class="mini-row__title">Milestones</span>
        <span class="mini-chip">Spot 1 to 5</span>
      </div>
      <div class="mini-row">
        <span class="mini-row__title">Where this fits</span>
        <span class="mini-chip">Leads to Counting</span>
      </div>
    </div>
  </div>
{:else if kind === 'subitizing-overview'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__links">Subitizing / Flash &amp; Five-Frames</span>
      <span class="mini-chip mini-chip--brand">9 untimed rounds</span>
    </div>
    <div class="mini-overview-tray">
      <PressFiveFrameSvg prefix="{prefix}-overview" showBars={true} />
    </div>
    <div class="mini-row">
      <span class="mini-row__title">Parent &amp; instructor guide</span>
      <span class="mini-chip">Stage 1</span>
    </div>
  </div>
{:else if kind === 'guest-progress'}
  {@render miniGuestProgressFallback(resolvedThemeClass)}
{:else if kind === 'guest-claim-banner'}
  {@render miniGuestClaimFallback(resolvedThemeClass, false)}
{:else if kind === 'guest-progress-flow'}
  {@render miniGuestClaimFallback('asset-light', true)}
{:else if kind === 'family-child-switcher'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-row mini-row--live">
      <span class="mini-row__title">Learning as Sprout</span>
      <span class="mini-chip">Switch profile</span>
    </div>
    <div class="mini-panel">
      <div class="mini-scene__nav">
        <span class="mini-panel__title">Switch learner profile</span>
        <span class="mini-chip">Child switcher</span>
      </div>
      <div class="mini-list">
        <div class="mini-row mini-row--live">
          <span class="mini-row__title">Sprout (botanical preset)</span>
          <span class="mini-chip mini-chip--brand">Current</span>
        </div>
        <div class="mini-row">
          <span class="mini-row__title">Clover (botanical preset)</span>
          <span class="mini-chip">Switch</span>
        </div>
      </div>
    </div>
  </div>
{:else if kind === 'family-dashboard'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={13} />
        <span>Family &amp; Child Profiles</span>
      </span>
      <span class="mini-chip mini-chip--brand">Child-mode lock</span>
    </div>
    <div class="mini-two-col mini-grow">
      <div class="mini-panel">
        <div class="mini-panel__title">Sprout</div>
        <div class="mini-panel__sub">1 of 1 completed</div>
        <div class="mini-chip-row">
          <span class="mini-chip mini-chip--brand">Practice as Sprout</span>
        </div>
      </div>
      <div class="mini-panel">
        <div class="mini-panel__title">Clover</div>
        <div class="mini-panel__sub">0 of 1 completed</div>
        <div class="mini-chip-row">
          <span class="mini-chip">Practice as Clover</span>
        </div>
      </div>
    </div>
    <div class="mini-row">
      <span class="mini-row__title">Parental consent active</span>
      <span class="mini-chip">2 of 5 profiles</span>
    </div>
  </div>
{:else if kind === 'account-privacy'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={13} />
        <span>Account Settings</span>
      </span>
      <span class="mini-chip mini-chip--brand">Age &amp; Privacy Protection</span>
    </div>
    <div class="mini-panel">
      <div class="mini-scene__nav">
        <span class="mini-panel__title">Learning layout</span>
        <span class="mini-layout__segs">
          <span class="mini-layout__seg mini-layout__seg--active">Default</span>
          <span class="mini-layout__seg">Compact</span>
          <span class="mini-layout__seg">Browse</span>
        </span>
      </div>
      <div class="mini-panel__sub">
        Adult account (18 and older) &middot; Isolated tenant data controls.
      </div>
    </div>
    <div class="mini-row">
      <span class="mini-row__title">Your data &amp; account</span>
      <span class="mini-chip-row">
        <span class="mini-chip mini-chip--brand">Download JSON</span>
        <span class="mini-chip">Delete Account</span>
      </span>
    </div>
  </div>
{:else if kind === 'integral-calculus-syllabus'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__links">Learn / Mathematics / Stage 4</span>
      <span class="mini-chip mini-chip--brand">Course 26 &middot; 6 units</span>
    </div>
    <div class="mini-panel">
      <div class="mini-panel__title">26. Single-Variable Integral Calculus &amp; Series</div>
      <div class="mini-panel__sub">
        Riemann sums, integration techniques, and power series &middot; Prereq: Differential
        Calculus.
      </div>
    </div>
    <div class="mini-two-col">
      <div class="mini-row">
        <span class="mini-row__title">Units 1-6</span>
        <span class="mini-chip">Milestones</span>
      </div>
      <div class="mini-row">
        <span class="mini-row__title">Common traps</span>
        <span class="mini-chip">Misconceptions</span>
      </div>
    </div>
  </div>
{:else if kind === 'feedback-inbox'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={13} />
        <span>Feedback &amp; direct notes</span>
      </span>
      <span class="mini-chip mini-chip--brand">Open</span>
    </div>
    <div class="mini-panel">
      <div class="mini-scene__nav">
        <span class="mini-panel__title">Feedback thread</span>
        <span class="mini-chip">Verified adult (18+)</span>
      </div>
      <div class="mini-panel__sub">
        Topic: Lesson idea &middot; Opt-in email reply notifications off by default.
      </div>
    </div>
    <div class="mini-search">
      <span class="mini-search__text">Write a reply to this thread...</span>
      <span class="mini-chip mini-chip--brand">Send reply</span>
    </div>
  </div>
{:else if kind === 'family-child-mode'}
  <div class="mini-scene {resolvedThemeClass}" data-fallback-kind={kind}>
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        <PressTreeMarkSvg size={13} />
        <span>Child Mode Flow</span>
      </span>
      <span class="mini-chip mini-chip--brand">Parent unlock protected</span>
    </div>
    <div class="mini-list">
      <div class="mini-row">
        <span class="mini-row__title">Family dashboard</span>
        <span class="mini-chip">Launch Child Mode</span>
      </div>
      <div class="mini-row mini-row--live">
        <span class="mini-row__title">Learner Home &middot; Sprout</span>
        <span class="mini-chip mini-chip--brand">Active child</span>
      </div>
      <div class="mini-row">
        <span class="mini-row__title">Switch learner profile</span>
        <span class="mini-chip">Clover / Parent</span>
      </div>
    </div>
  </div>
{:else if kind === 'layout-switch'}
  <div class="mini-layout asset-light" data-fallback-kind={kind}>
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
{:else if kind === 'senior-easter-egg'}
  <div class="mini-egg asset-light" data-fallback-kind={kind}>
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

  .mini-search,
  .mini-panel,
  .mini-row {
    border: 1px solid var(--color-border);
    border-radius: 7px;
    background-color: var(--color-surface);
  }

  .mini-search {
    padding: 5px 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .mini-search__text {
    font-size: 9.5px;
    color: var(--color-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mini-chip-row {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }

  .mini-chip {
    padding: 2px 6px;
    border-radius: var(--radius-full);
    border: 1px solid var(--color-border);
    background-color: var(--color-surface-subtle);
    color: var(--color-text-secondary);
    font-size: 8.5px;
    font-weight: 600;
    white-space: nowrap;
  }

  .mini-chip--active,
  .mini-chip--brand {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .mini-list {
    display: flex;
    flex-direction: column;
    gap: 5px;
    flex: 1 1 auto;
  }

  .mini-row {
    padding: 6px 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .mini-row--live {
    border-color: var(--color-brand-subtle-border);
    background-color: var(--color-brand-subtle);
  }

  .mini-row__title {
    font-size: 9.5px;
    font-weight: 700;
    color: var(--color-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mini-panel {
    padding: 7px 9px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1 1 auto;
    justify-content: center;
  }

  .mini-panel__title {
    font-family: var(--font-display);
    font-size: 11px;
    font-weight: 700;
    color: var(--color-text);
  }

  .mini-panel__sub {
    font-size: 9px;
    line-height: 1.35;
    color: var(--color-text-secondary);
  }

  .mini-panel__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
    padding-top: 3px;
  }

  .mini-switch {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 9px;
    font-weight: 600;
    color: var(--color-text);
  }

  .mini-switch__pill {
    width: 18px;
    height: 10px;
    border-radius: var(--radius-full);
    background-color: #7ecf58;
    position: relative;
  }

  .mini-switch__pill::after {
    content: '';
    position: absolute;
    top: 1.5px;
    right: 1.5px;
    width: 7px;
    height: 7px;
    border-radius: var(--radius-full);
    background-color: #0d2806;
  }

  .mini-two-col {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .mini-grow {
    flex: 1 1 auto;
  }

  .mini-overview-tray {
    width: 76%;
    max-width: 220px;
    margin: auto;
  }

  .mini-frac-stage {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .mini-svg-badge {
    font-family: var(--font-display);
    font-size: 11.5px;
    font-weight: 700;
  }

  .mini-svg-axis {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    fill: var(--study-muted);
  }

  .mini-svg-endpoint {
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
    fill: var(--study-text);
  }

  .mini-svg-caliper {
    font-family: var(--font-mono);
    font-size: 8.5px;
    font-weight: 700;
    fill: #b45309;
  }

  .asset-dark .mini-svg-caliper {
    fill: #fbbf24;
  }

  .mini-twin-row {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .mini-twin-pane {
    flex: 1 1 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }

  .mini-twin-label {
    font-family: var(--font-display);
    font-size: 9.5px;
    font-weight: 700;
    color: var(--study-muted);
  }

  .mini-twin-eq {
    width: 22px;
    height: 22px;
    border-radius: var(--radius-full);
    background-color: #7ecf58;
    border: 1.5px solid #4d962e;
    color: #0d2806;
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
</style>
