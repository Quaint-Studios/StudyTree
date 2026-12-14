<script lang="ts">
  import { BookOpen, Check, Code, Copy, Download, FlaskConical, Info, Pi, X } from '@lucide/svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import { themeState } from '#lib/client/theme.svelte.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildPressJsonLd } from '#lib/domain/seo/structured-data.ts';
  import {
    PRESS_BOILERPLATE_LONG,
    PRESS_BOILERPLATE_LONG_PARAGRAPHS,
    PRESS_BOILERPLATE_SHORT,
    PRESS_BRAND_DONTS,
    PRESS_BRAND_DOS,
    PRESS_BRAND_MARKS,
    PRESS_BUNDLE_URL,
    PRESS_CHANNEL_BANNERS,
    PRESS_COLOR_PALETTE,
    PRESS_CONTACT,
    PRESS_ENTITY_STATEMENT,
    PRESS_FACTS,
    PRESS_FUNDING_STATEMENT,
    PRESS_MEDIA_UNAVAILABLE_NOTICE,
    PRESS_OG_CARDS,
    PRESS_SCREENSHOTS,
    PRESS_SOCIAL_ICON_DOWNLOADS,
    PRESS_TABS,
    PRESS_VERSION_TAG,
    PRESS_VIDEO_LOOPS,
    type PressTabId,
  } from '#lib/domain/press/press-kit-data.ts';

  type AssetThemeMode = 'sync' | 'light' | 'dark';
  type TokenGroup = 'A' | 'B';

  interface FiveFrameSlot {
    readonly index: number;
    readonly wx: number;
    readonly cx: number;
    readonly cy: number;
    readonly group: TokenGroup;
  }

  const CELL_X0 = 21;
  const CELL_Y0 = 20;
  const CELL_SIZE = 50;
  const CELL_GAP = 7;
  const TOKEN_SIZE = 30;
  const COPY_FEEDBACK_MS = 1600;
  const PREVIEW_KEYS: readonly number[] = [1, 2, 3, 4, 5];

  const ASSET_THEME_OPTIONS: readonly { readonly value: AssetThemeMode; readonly label: string }[] =
    [
      { value: 'sync', label: 'Sync' },
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
    ];

  const WORDMARK_PAIR_ALT_TEXT =
    'StudyTree horizontal wordmark lockups in Light and Dark themes showing the botanical green sprout mark paired with StudyTree lettering.';
  const AVATARS_ALT_TEXT =
    'StudyTree square social profile avatars on Warm Paper light and Warm Charcoal dark backgrounds centered for 80 percent circular crops.';
  const APP_ICONS_ALT_TEXT =
    'StudyTree squircle app and PWA icons in 512px, 192px, and 180px sizes featuring the botanical green sprout mark.';
  const PRESS_MAILTO = `mailto:${PRESS_CONTACT.pressEmail}`;
  const FOUNDER_MAILTO = `mailto:${PRESS_CONTACT.founderEmail}`;
  const pressJsonLd = buildPressJsonLd();

  function countWords(text: string): number {
    const trimmed = text.trim();
    return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
  }

  const SHORT_BOILERPLATE_WORD_COUNT = countWords(PRESS_BOILERPLATE_SHORT);
  const LONG_BOILERPLATE_WORD_COUNT = countWords(PRESS_BOILERPLATE_LONG);

  const FIVE_FRAME_SLOTS: readonly FiveFrameSlot[] = (['A', 'A', 'A', 'B', 'B'] as const).map(
    (group, index) => {
      const wx = CELL_X0 + index * (CELL_SIZE + CELL_GAP);
      return {
        index,
        wx,
        cx: wx + CELL_SIZE / 2,
        cy: CELL_Y0 + CELL_SIZE / 2 - 1,
        group,
      };
    },
  );

  const rawId = $props.id();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  let activeTab = $state<PressTabId>('kit');
  let tabButtonEls: (HTMLButtonElement | undefined)[] = $state([]);
  let assetThemeMode = $state<AssetThemeMode>('sync');
  let showGuides = $state(true);
  let showAvatarRing = $state(true);
  let prefersReducedMotion = $state(false);

  let copiedKey = $state<string | null>(null);
  let liveAnnouncement = $state('');
  let copyTimerId: ReturnType<typeof setTimeout> | null = null;

  let failedScreenshots = $state<Record<string, boolean>>({});
  let failedVideos = $state<Record<string, boolean>>({});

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

  function handleTabKeydown(event: KeyboardEvent, currentIndex: number) {
    const count = PRESS_TABS.length;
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
    const targetTab = PRESS_TABS[targetIndex];
    if (!targetTab) return;
    activeTab = targetTab.id;
    tabButtonEls[targetIndex]?.focus();
  }

  function markScreenshotFailed(id: string) {
    failedScreenshots[id] = true;
  }

  function markVideoFailed(id: string) {
    failedVideos[id] = true;
  }

  $effect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => {
        clearCopyTimer();
      };
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotion = mediaQuery.matches;

    const handleChange = (event: MediaQueryListEvent) => {
      prefersReducedMotion = event.matches;
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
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

{#snippet treeMarkSvg(size: number, color: string = '#7ecf58')}
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z"
      stroke={color}
      stroke-width="3"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle cx="18" cy="7" r="2.5" fill={color} />
  </svg>
{/snippet}

{#snippet fiveFrameSvg(prefix: string, showBars: boolean)}
  <svg
    class="vector-svg"
    viewBox="0 0 320 98"
    role="img"
    aria-label="Five-frame tray holding three green counters and two blue counters"
    xmlns="http://www.w3.org/2000/svg"
  >
    <title>Five-frame tray holding three green counters and two blue counters</title>
    <defs>
      <clipPath id="{prefix}-tray">
        <rect x="12" y="10" width="296" height="70" rx="20" />
      </clipPath>
      {#each FIVE_FRAME_SLOTS as slot (slot.index)}
        <clipPath id="{prefix}-well-{slot.index}">
          <rect
            x={slot.wx + 0.5}
            y={CELL_Y0 + 0.5}
            width={CELL_SIZE - 1}
            height={CELL_SIZE - 1}
            rx="14"
          />
        </clipPath>
      {/each}
    </defs>

    <rect x="12" y="13.5" width="296" height="70" rx="20" fill="var(--tray-lip)" />
    <rect x="12" y="10" width="296" height="70" rx="20" fill="var(--tray-bg)" />
    <g clip-path="url(#{prefix}-tray)">
      <rect
        x="12"
        y="11.5"
        width="296"
        height="70"
        rx="20"
        fill="none"
        stroke="var(--tray-inner-top)"
        stroke-width="2"
      />
    </g>
    <rect
      x="12"
      y="10"
      width="296"
      height="70"
      rx="20"
      fill="none"
      stroke="var(--tray-border)"
      stroke-width="1.35"
    />

    {#each FIVE_FRAME_SLOTS as slot (slot.index)}
      <g>
        <rect
          x={slot.wx + 0.5}
          y={CELL_Y0 + 0.5}
          width={CELL_SIZE - 1}
          height={CELL_SIZE - 1}
          rx="14"
          fill="var(--well-fill)"
        />
        <g clip-path="url(#{prefix}-well-{slot.index})">
          <rect
            x={slot.wx - 0.5}
            y={CELL_Y0 + 2.4}
            width={CELL_SIZE + 1}
            height={CELL_SIZE + 1}
            rx="14"
            fill="none"
            stroke="var(--well-recess)"
            stroke-width="4"
          />
        </g>
        <rect
          x={slot.wx + 0.5}
          y={CELL_Y0 + 0.5}
          width={CELL_SIZE - 1}
          height={CELL_SIZE - 1}
          rx="14"
          fill="none"
          stroke="var(--well-border)"
          stroke-width="1.25"
        />
      </g>
    {/each}

    {#each FIVE_FRAME_SLOTS as slot (slot.index)}
      {@const isB = slot.group === 'B'}
      <g>
        <rect
          x={slot.cx - TOKEN_SIZE / 2}
          y={slot.cy - TOKEN_SIZE / 2 + 3.4}
          width={TOKEN_SIZE}
          height={TOKEN_SIZE}
          rx="11"
          fill={isB ? 'var(--manip-b-lip)' : 'var(--manip-a-lip)'}
        />
        <rect
          x={slot.cx - TOKEN_SIZE / 2}
          y={slot.cy - TOKEN_SIZE / 2}
          width={TOKEN_SIZE}
          height={TOKEN_SIZE}
          rx="11"
          fill={isB ? 'var(--manip-b-top)' : 'var(--manip-a-top)'}
          stroke={isB ? 'var(--manip-b-rim)' : 'var(--manip-a-rim)'}
          stroke-width="1.3"
        />
        <ellipse
          cx={slot.cx - 3}
          cy={slot.cy - 7}
          rx="6.2"
          ry="2.2"
          fill="rgba(255, 255, 255, 0.44)"
          transform="rotate(-12 {slot.cx - 3} {slot.cy - 7})"
        />
        {#if isB}
          <path
            d="M {slot.cx - 6} {slot.cy + 2.5} Q {slot.cx} {slot.cy + 8.5} {slot.cx + 6} {slot.cy +
              2.5}"
            fill="none"
            stroke="rgba(255, 255, 255, 0.92)"
            stroke-width="2.2"
            stroke-linecap="round"
          />
        {/if}
      </g>
    {/each}

    {#if showBars}
      <rect x="21" y="86" width="164" height="4" rx="2" fill="var(--manip-a-bot)" opacity="0.88" />
      <rect x="192" y="86" width="107" height="4" rx="2" fill="var(--manip-b-bot)" opacity="0.88" />
    {/if}
  </svg>
{/snippet}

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

{#snippet miniLandingFallback(prefix: string, themeClass: string)}
  <div class="mini-scene {themeClass}">
    <div class="mini-scene__nav">
      <span class="mini-scene__brand">
        {@render treeMarkSvg(14)}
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
        {@render fiveFrameSvg(`${prefix}-land`, true)}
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

{#snippet miniLessonFallback(prefix: string, themeClass: string, showFeedback: boolean)}
  <div class="mini-lesson {themeClass}">
    <div class="mini-lesson__bar">
      <span class="mini-lesson__title">Subitizing</span>
      <span class="mini-lesson__progress" aria-hidden="true">
        <span class="mini-lesson__progress-fill"></span>
      </span>
    </div>
    <div class="mini-lesson__stage">
      <div class="mini-lesson__tray">
        {@render fiveFrameSvg(`${prefix}-lesson`, showFeedback)}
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

{#snippet miniLayoutSwitchFallback(prefix: string)}
  <div class="mini-layout asset-light">
    <div class="mini-layout__head">
      <span class="mini-scene__brand">
        {@render treeMarkSvg(14)}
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
        {@render fiveFrameSvg(`${prefix}-ls-l`, true)}
      </div>
      <div class="mini-layout__pane asset-dark">
        <span class="mini-layout__pane-lbl">Dark</span>
        {@render fiveFrameSvg(`${prefix}-ls-d`, false)}
      </div>
    </div>
  </div>
{/snippet}

{#snippet miniSeniorEggFallback()}
  <div class="mini-egg asset-light">
    <div class="mini-egg__label">Age group</div>
    <div class="mini-egg__grid">
      <span class="mini-egg__opt">Under 13</span>
      <span class="mini-egg__opt">13 to 17</span>
      <span class="mini-egg__opt mini-egg__opt--senior">Senior</span>
    </div>
    <div class="mini-egg__caption">Click 5 ring | Click 7 ring | Click 10 burst flip</div>
  </div>
{/snippet}

<div class="press-page">
  <span class="sr-only" role="status" aria-live="polite">{liveAnnouncement}</span>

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
        onclick={() => trackPressDownload('master_zip')}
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
    <div class="press-tablist" role="tablist" aria-label="Press Kit Sections">
      {#each PRESS_TABS as tab, idx (tab.id)}
        {@const selected = activeTab === tab.id}
        <button
          bind:this={tabButtonEls[idx]}
          id="press-tab-{tab.id}"
          type="button"
          role="tab"
          class="press-tab"
          class:press-tab--active={selected}
          aria-selected={selected}
          aria-controls="press-panel-{tab.id}"
          tabindex={selected ? 0 : -1}
          onclick={() => {
            activeTab = tab.id;
          }}
          onkeydown={(event) => handleTabKeydown(event, idx)}
        >
          {tab.label}
        </button>
      {/each}
    </div>
    <span class="pill pill--mono">SVG | 2x PNG | Silent MP4</span>
  </div>

  {#if activeTab === 'kit'}
    <div
      id="press-panel-kit"
      class="press-panel"
      role="tabpanel"
      aria-labelledby="press-tab-kit"
      tabindex="0"
    >
      <section class="press-sec" aria-labelledby="sec-descriptions">
        <div class="press-sec__head">
          <h2 id="sec-descriptions" class="press-sec__title">Project descriptions</h2>
        </div>

        <div class="bp-grid">
          <article class="bp-card">
            <div class="bp-card__top">
              <h3 class="bp-card__label">
                Short description ({SHORT_BOILERPLATE_WORD_COUNT} words)
              </h3>
              <Button
                variant={copiedKey === 'bp-short' ? 'selected' : 'outline'}
                size="xs"
                onclick={() =>
                  copyToClipboard(
                    'bp-short',
                    PRESS_BOILERPLATE_SHORT,
                    'Copied short description to clipboard.',
                    'boilerplate_short',
                  )}
              >
                {#if copiedKey === 'bp-short'}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Copied!</span>
                {:else}
                  <Copy size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Copy</span>
                {/if}
              </Button>
            </div>
            <div class="bp-card__body">
              <p>{PRESS_BOILERPLATE_SHORT}</p>
            </div>
          </article>

          <article class="bp-card">
            <div class="bp-card__top">
              <h3 class="bp-card__label">
                Full boilerplate ({LONG_BOILERPLATE_WORD_COUNT} words)
              </h3>
              <Button
                variant={copiedKey === 'bp-long' ? 'selected' : 'outline'}
                size="xs"
                onclick={() =>
                  copyToClipboard(
                    'bp-long',
                    PRESS_BOILERPLATE_LONG,
                    'Copied full boilerplate to clipboard.',
                    'boilerplate_long',
                  )}
              >
                {#if copiedKey === 'bp-long'}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Copied!</span>
                {:else}
                  <Copy size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Copy</span>
                {/if}
              </Button>
            </div>
            <div class="bp-card__body">
              {#each PRESS_BOILERPLATE_LONG_PARAGRAPHS as paragraph (paragraph)}
                <p>{paragraph}</p>
              {/each}
            </div>
          </article>
        </div>
      </section>

      <section class="press-sec" aria-labelledby="sec-facts">
        <div class="press-sec__head">
          <h2 id="sec-facts" class="press-sec__title">Fact sheet</h2>
          <div class="pill-cluster">
            <span class="pill pill--brand">Code: GNU AGPLv3</span>
            <span class="pill pill--info">Curriculum: CC BY-SA 4.0</span>
            <span class="pill">Mark: Quaint Studios LLC</span>
          </div>
        </div>

        <dl class="fact-grid">
          {#each PRESS_FACTS as fact (fact.id)}
            <div class="fact-item">
              <dt class="fact-item__k">{fact.label}</dt>
              <dd class="fact-item__v">
                {#if fact.href}
                  <!-- eslint-disable svelte/no-navigation-without-resolve -->
                  <a class="inline-link" href={fact.href} target="_blank" rel="noopener">
                    {fact.value}
                  </a>
                  <!-- eslint-enable svelte/no-navigation-without-resolve -->
                {:else}
                  {fact.value}
                {/if}
              </dd>
            </div>
          {/each}
        </dl>

        <div class="statement-grid">
          <article class="statement-card">
            <h3 class="statement-card__title">Entity &amp; governance</h3>
            <p class="statement-card__text">{PRESS_ENTITY_STATEMENT}</p>
          </article>

          <article class="statement-card">
            <h3 class="statement-card__title">Funding &amp; sustainability</h3>
            <p class="statement-card__text">{PRESS_FUNDING_STATEMENT}</p>
          </article>
        </div>
      </section>

      <section class="press-sec" aria-labelledby="sec-marks">
        <div class="press-sec__head">
          <h2 id="sec-marks" class="press-sec__title">Brand marks and usage</h2>
          <p class="press-sec__desc">
            The StudyTree name and sprout mark are held by Quaint Studios LLC and may be used freely
            for editorial coverage.
          </p>
        </div>

        <div class="marks-grid">
          {#each PRESS_BRAND_MARKS as mark (mark.id)}
            <article class="mark-card">
              <div
                class="mark-card__stage"
                class:mark-card__stage--light={mark.theme === 'light'}
                class:mark-card__stage--dark={mark.theme === 'dark'}
              >
                {#if mark.kind === 'tree-mark'}
                  {@render treeMarkSvg(62, '#7ecf58')}
                {:else}
                  {@const studyCls =
                    mark.theme === 'dark'
                      ? 'wordmark-preview__study wordmark-preview__study--dark'
                      : 'wordmark-preview__study'}
                  {@const tmCls =
                    mark.theme === 'dark'
                      ? 'wordmark-preview__tm wordmark-preview__tm--dark'
                      : 'wordmark-preview__tm'}
                  <span class="wordmark-preview">
                    {@render treeMarkSvg(36, '#7ecf58')}
                    <span class="wordmark-preview__text">
                      <span class={studyCls}>Study</span><span class="wordmark-preview__tree">
                        Tree
                      </span><span class={tmCls}>&trade;</span>
                    </span>
                  </span>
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
                    onclick={() => trackPressDownload('wordmark_svg')}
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
                    onclick={() => trackPressDownload('wordmark_png')}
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
      </section>

      <section class="press-sec" aria-labelledby="sec-palette">
        <div class="press-sec__head">
          <h2 id="sec-palette" class="press-sec__title">Brand color palette</h2>
          <span class="pill">Click any swatch to copy Hex</span>
        </div>

        <div class="swatch-grid">
          {#each PRESS_COLOR_PALETTE as swatch (swatch.id)}
            {@const swatchKey = `swatch-${swatch.id}`}
            <button
              type="button"
              class="swatch-card"
              aria-label="Copy {swatch.name} hex color {swatch.hex}"
              onclick={() =>
                copyToClipboard(
                  swatchKey,
                  swatch.hex,
                  `Copied ${swatch.name} (${swatch.hex}).`,
                  'color_swatch',
                )}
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
      </section>

      <section class="press-sec" aria-labelledby="sec-contact">
        <div class="press-sec__head">
          <h2 id="sec-contact" class="press-sec__title">{PRESS_CONTACT.heading}</h2>
        </div>

        <div class="contact-card">
          <p class="contact-card__primary">
            General press and media inquiries:
            <a class="inline-link" href={PRESS_MAILTO}>{PRESS_CONTACT.pressEmail}</a>. Direct
            founder inquiries: {PRESS_CONTACT.founderName}
            (<a class="inline-link" href={FOUNDER_MAILTO}>{PRESS_CONTACT.founderEmail}</a>).
          </p>
          <p class="contact-card__note">{PRESS_CONTACT.permissionNote}</p>
        </div>
      </section>
    </div>
  {:else if activeTab === 'media'}
    <div
      id="press-panel-media"
      class="press-panel"
      role="tabpanel"
      aria-labelledby="press-tab-media"
      tabindex="0"
    >
      <section class="press-sec" aria-labelledby="sec-screenshots">
        <div class="press-sec__head">
          <div class="press-sec__intro">
            <h2 id="sec-screenshots" class="press-sec__title">Product screenshots</h2>
            <p class="press-sec__desc">
              Unedited desktop captures from live StudyTree routes in Light and Dark themes, paired
              with ready-to-copy accessibility alt text.
            </p>
          </div>
        </div>

        <div class="gallery-grid">
          {#each PRESS_SCREENSHOTS as shot (shot.id)}
            {@const shotAltKey = `shot-alt-${shot.id}`}
            {@const isFailed = Boolean(failedScreenshots[shot.id])}
            {@const shotThemeClass = shot.theme === 'dark' ? 'asset-dark' : 'asset-light'}
            <article class="media-card">
              <div class="media-card__frame">
                {#if !isFailed}
                  <img
                    class="media-card__img"
                    src={shot.url}
                    alt={shot.altText}
                    loading="lazy"
                    decoding="async"
                    onerror={() => markScreenshotFailed(shot.id)}
                  />
                {:else if shot.previewKind === 'landing'}
                  {@render miniLandingFallback(`${safeId}-${shot.id}`, shotThemeClass)}
                {:else}
                  {@render miniLessonFallback(
                    `${safeId}-${shot.id}`,
                    shotThemeClass,
                    shot.previewKind === 'subitizing-feedback',
                  )}
                {/if}
              </div>

              {#if isFailed}
                <div class="media-notice" role="status">
                  <Info size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{PRESS_MEDIA_UNAVAILABLE_NOTICE}</span>
                </div>
              {/if}

              <div class="media-card__foot">
                <div class="media-card__top">
                  <div class="media-card__heading">
                    <h3 class="media-card__title">{shot.title}</h3>
                    <p class="media-card__meta">{shot.meta}</p>
                  </div>
                  <div class="btn-pair">
                    <Button
                      variant="selected"
                      size="xs"
                      onclick={() =>
                        copyToClipboard(
                          shotAltKey,
                          shot.altText,
                          `Copied alt text for ${shot.title}.`,
                          'alt_text',
                        )}
                    >
                      {#if copiedKey === shotAltKey}
                        <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                        <span>Copied!</span>
                      {:else}
                        <Copy size={13} strokeWidth={2} aria-hidden="true" />
                        <span>Copy Alt Text</span>
                      {/if}
                    </Button>
                    <!-- eslint-disable svelte/no-navigation-without-resolve -->
                    <Button
                      variant="outline"
                      size="xs"
                      href={shot.url}
                      download={shot.filename}
                      target="_blank"
                      rel="noopener"
                      onclick={() => trackPressDownload('still')}
                    >
                      Download PNG
                    </Button>
                    <!-- eslint-enable svelte/no-navigation-without-resolve -->
                  </div>
                </div>
                <p class="alt-box">
                  <strong class="alt-box__label">Alt text:</strong>
                  {shot.altText}
                </p>
              </div>
            </article>
          {/each}
        </div>
      </section>

      <section class="press-sec" aria-labelledby="sec-videos">
        <div class="press-sec__head">
          <div class="press-sec__intro">
            <h2 id="sec-videos" class="press-sec__title">Silent UI video loops</h2>
            <p class="press-sec__desc">
              Silent-first H.264 MP4 clips ready for press articles, Bluesky, X, LinkedIn, Reddit,
              and educator guides.
            </p>
          </div>
        </div>

        <div class="gallery-grid">
          {#each PRESS_VIDEO_LOOPS as loop (loop.id)}
            {@const loopAltKey = `loop-alt-${loop.id}`}
            {@const isFailed = Boolean(failedVideos[loop.id])}
            <article class="media-card">
              <div class="media-card__frame">
                {#if !isFailed}
                  <video
                    class="media-card__video"
                    src={loop.url}
                    poster={loop.posterUrl}
                    autoplay={!prefersReducedMotion}
                    muted
                    loop
                    playsinline
                    controls
                    preload="metadata"
                    aria-label={loop.title}
                    onerror={() => markVideoFailed(loop.id)}
                  ></video>
                {:else if loop.previewKind === 'hover-waves'}
                  {@render miniLandingFallback(`${safeId}-${loop.id}`, 'asset-light')}
                {:else if loop.previewKind === 'inline-preview'}
                  {@render miniLessonFallback(`${safeId}-${loop.id}`, 'asset-light', true)}
                {:else if loop.previewKind === 'layout-switch'}
                  {@render miniLayoutSwitchFallback(`${safeId}-${loop.id}`)}
                {:else if loop.previewKind === 'subitizing-lesson-flow'}
                  {@render miniLessonFallback(`${safeId}-${loop.id}`, 'asset-dark', true)}
                {:else}
                  {@render miniSeniorEggFallback()}
                {/if}
                <span class="pill pill--brand media-card__badge">
                  {loop.durationLabel} | Silent MP4
                </span>
              </div>

              {#if isFailed}
                <div class="media-notice" role="status">
                  <Info size={14} strokeWidth={2} aria-hidden="true" />
                  <span>{PRESS_MEDIA_UNAVAILABLE_NOTICE}</span>
                </div>
              {/if}

              <div class="media-card__foot">
                <div class="media-card__top">
                  <div class="media-card__heading">
                    <h3 class="media-card__title">{loop.title}</h3>
                    <p class="media-card__meta">{loop.meta}</p>
                  </div>
                  <div class="btn-pair">
                    <Button
                      variant="selected"
                      size="xs"
                      onclick={() =>
                        copyToClipboard(
                          loopAltKey,
                          loop.altText,
                          `Copied alt text for ${loop.title}.`,
                          'alt_text',
                        )}
                    >
                      {#if copiedKey === loopAltKey}
                        <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                        <span>Copied!</span>
                      {:else}
                        <Copy size={13} strokeWidth={2} aria-hidden="true" />
                        <span>Copy Alt Text</span>
                      {/if}
                    </Button>
                    <!-- eslint-disable svelte/no-navigation-without-resolve -->
                    <Button
                      variant="outline"
                      size="xs"
                      href={loop.url}
                      download={loop.filename}
                      target="_blank"
                      rel="noopener"
                      onclick={() => trackPressDownload('video')}
                    >
                      Download MP4
                    </Button>
                    <!-- eslint-enable svelte/no-navigation-without-resolve -->
                  </div>
                </div>
                <p class="alt-box">
                  <strong class="alt-box__label">Alt text:</strong>
                  {loop.altText}
                </p>
              </div>
            </article>
          {/each}
        </div>
      </section>
    </div>
  {:else}
    <div
      id="press-panel-social"
      class="press-panel"
      role="tabpanel"
      aria-labelledby="press-tab-social"
      tabindex="0"
    >
      <section class="press-sec" aria-labelledby="sec-og">
        <div class="press-sec__head">
          <div class="press-sec__intro">
            <h2 id="sec-og" class="press-sec__title">
              OpenGraph cards, social avatars &amp; channel banners
            </h2>
            <p class="press-sec__desc">
              Inspect assets in Light or Dark themes, toggle platform safe-zone guides and the 80%
              circular avatar crop ring, or copy accessibility alt text.
            </p>
          </div>

          <div class="toolbar">
            <div class="seg-group" role="group" aria-label="Preview asset theme">
              {#each ASSET_THEME_OPTIONS as option (option.value)}
                <button
                  type="button"
                  class="seg-btn"
                  class:seg-btn--active={assetThemeMode === option.value}
                  aria-pressed={assetThemeMode === option.value}
                  onclick={() => {
                    assetThemeMode = option.value;
                  }}
                >
                  {option.label}
                </button>
              {/each}
            </div>

            <Button
              variant={showGuides ? 'selected' : 'outline'}
              size="xs"
              aria-pressed={showGuides}
              onclick={() => {
                showGuides = !showGuides;
              }}
            >
              Guides: {showGuides ? 'ON' : 'OFF'}
            </Button>

            <Button
              variant={showAvatarRing ? 'selected' : 'outline'}
              size="xs"
              aria-pressed={showAvatarRing}
              onclick={() => {
                showAvatarRing = !showAvatarRing;
              }}
            >
              80% Ring: {showAvatarRing ? 'ON' : 'OFF'}
            </Button>
          </div>
        </div>

        <div class="og-grid">
          {#each PRESS_OG_CARDS as card (card.id)}
            {@const ogAltKey = `og-alt-${card.id}`}
            <article class="asset-card" class:show-guides={showGuides}>
              <div class="asset-card__head">
                <span class="asset-card__code">{card.name}</span>
                <div class="pill-cluster">
                  <span class="pill pill--mono">{card.dimensions}</span>
                  <span class="pill pill--brand">{card.capLabel}</span>
                </div>
              </div>

              <div class="asset-card__stage">
                <div
                  class="asset-canvas {resolvedAssetThemeClass}"
                  style:aspect-ratio={card.aspectRatio}
                >
                  <div class="og-inner">
                    <div class="og-copy">
                      {#if card.id === 'og-subitizing'}
                        <span class="og-pill og-pill--brand">Stage 1 | Lesson 1</span>
                      {:else}
                        <span class="og-brand">
                          {@render treeMarkSvg(18)}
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
                        {@render fiveFrameSvg(`${safeId}-og-gen`, true)}
                        <div class="og-meta-line">studytree.org | Free | Open Source</div>
                      </div>
                    {:else if card.id === 'github-social'}
                      <div class="og-gh-stack">
                        <div class="og-gh-frame og-gh-frame--light asset-light">
                          {@render fiveFrameSvg(`${safeId}-gh-l`, true)}
                        </div>
                        <div class="og-gh-frame og-gh-frame--dark asset-dark">
                          {@render fiveFrameSvg(`${safeId}-gh-d`, false)}
                        </div>
                      </div>
                    {:else if card.id === 'og-subitizing'}
                      <div class="og-visual og-visual--center">
                        {@render fiveFrameSvg(`${safeId}-og-sub`, true)}
                        <div class="og-keypad" aria-hidden="true">
                          {#each PREVIEW_KEYS as keyNum (keyNum)}
                            <span class="og-key" class:og-key--hit={keyNum === 5}>{keyNum}</span>
                          {/each}
                        </div>
                      </div>
                    {:else}
                      <div class="og-visual">
                        <div class="og-swatch-strip" aria-hidden="true">
                          <span class="og-chip" style:background-color="#7ecf58"></span>
                          <span class="og-chip" style:background-color="#38c2ff"></span>
                          <span class="og-chip og-chip--birch" style:background-color="#f3ede0"
                          ></span>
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

                  <div class="sz-layer" aria-hidden="true">
                    <div class="sz-safe sz-safe--og">
                      <span class="sz-tag sz-tag--tr">48px Outer Margin Safe Box</span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="asset-card__foot">
                <Button
                  variant="selected"
                  size="xs"
                  onclick={() =>
                    copyToClipboard(
                      ogAltKey,
                      card.altText,
                      `Copied alt text for ${card.name}.`,
                      'alt_text',
                    )}
                >
                  {#if copiedKey === ogAltKey}
                    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                    <span>Copied!</span>
                  {:else}
                    <Copy size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Copy Alt Text</span>
                  {/if}
                </Button>
                <div class="btn-pair">
                  <!-- eslint-disable svelte/no-navigation-without-resolve -->
                  <Button
                    variant="outline"
                    size="xs"
                    href={card.pngUrl}
                    download={card.pngFilename}
                    target="_blank"
                    rel="noopener"
                    onclick={() => trackPressDownload('og_card')}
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
                    onclick={() => trackPressDownload('og_card')}
                  >
                    WebP
                  </Button>
                  <!-- eslint-enable svelte/no-navigation-without-resolve -->
                </div>
              </div>
            </article>
          {/each}
        </div>
      </section>

      <section class="press-sec" aria-labelledby="sec-icons">
        <div class="press-sec__head">
          <h2 id="sec-icons" class="press-sec__title">Wordmarks, avatars &amp; app icons</h2>
        </div>

        <div class="icons-suite-grid">
          <article class="asset-card">
            <div class="asset-card__head">
              <h3 class="asset-card__title">Wordmark Lockup Pair</h3>
              <span class="pill pill--mono">SVG + 2x PNG</span>
            </div>
            <div class="asset-card__stage asset-card__stage--stack">
              <div class="lockup-strip lockup-strip--light">
                <span class="wordmark-preview wordmark-preview--sm">
                  {@render treeMarkSvg(28, '#7ecf58')}
                  <span class="wordmark-preview__text">
                    <span class="wordmark-preview__study">Study</span><span
                      class="wordmark-preview__tree"
                    >
                      Tree
                    </span><span class="wordmark-preview__tm">&trade;</span>
                  </span>
                </span>
              </div>
              <div class="lockup-strip lockup-strip--dark">
                <span class="wordmark-preview wordmark-preview--sm">
                  {@render treeMarkSvg(28, '#7ecf58')}
                  <span class="wordmark-preview__text">
                    <span class="wordmark-preview__study wordmark-preview__study--dark">
                      Study
                    </span><span class="wordmark-preview__tree">Tree</span><span
                      class="wordmark-preview__tm wordmark-preview__tm--dark"
                    >
                      &trade;
                    </span>
                  </span>
                </span>
              </div>
            </div>
            <div class="asset-card__foot">
              <Button
                variant="selected"
                size="xs"
                onclick={() =>
                  copyToClipboard(
                    'alt-wordmark-pair',
                    WORDMARK_PAIR_ALT_TEXT,
                    'Copied alt text for wordmark lockup pair.',
                    'alt_text',
                  )}
              >
                {#if copiedKey === 'alt-wordmark-pair'}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Copied!</span>
                {:else}
                  <Copy size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Copy Alt Text</span>
                {/if}
              </Button>
              <div class="btn-pair">
                <!-- eslint-disable svelte/no-navigation-without-resolve -->
                <Button
                  variant="outline"
                  size="xs"
                  href={PRESS_SOCIAL_ICON_DOWNLOADS.wordmarkSvgPackUrl}
                  target="_blank"
                  rel="noopener"
                  onclick={() => trackPressDownload('wordmark_svg')}
                >
                  SVG
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  href={PRESS_SOCIAL_ICON_DOWNLOADS.wordmarkPngPackUrl}
                  target="_blank"
                  rel="noopener"
                  onclick={() => trackPressDownload('wordmark_png')}
                >
                  2x PNG
                </Button>
                <!-- eslint-enable svelte/no-navigation-without-resolve -->
              </div>
            </div>
          </article>

          <article class="asset-card" class:show-avatar-ring={showAvatarRing}>
            <div class="asset-card__head">
              <h3 class="asset-card__title">Social Avatars (1024 / 400)</h3>
              <span class="pill pill--info">80% Circle Safe</span>
            </div>
            <div class="asset-card__stage asset-card__stage--wrap">
              <div class="avatar-tile avatar-tile--light">
                {@render treeMarkSvg(70, '#7ecf58')}
                <span class="avatar-outer-circle" aria-hidden="true"></span>
                <span class="avatar-crop-ring" aria-hidden="true"></span>
              </div>
              <div class="avatar-tile avatar-tile--dark">
                {@render treeMarkSvg(70, '#7ecf58')}
                <span class="avatar-outer-circle" aria-hidden="true"></span>
                <span class="avatar-crop-ring" aria-hidden="true"></span>
              </div>
            </div>
            <div class="asset-card__foot">
              <Button
                variant="selected"
                size="xs"
                onclick={() =>
                  copyToClipboard(
                    'alt-avatars',
                    AVATARS_ALT_TEXT,
                    'Copied alt text for social avatars.',
                    'alt_text',
                  )}
              >
                {#if copiedKey === 'alt-avatars'}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Copied!</span>
                {:else}
                  <Copy size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Copy Alt Text</span>
                {/if}
              </Button>
              <div class="btn-pair">
                <!-- eslint-disable svelte/no-navigation-without-resolve -->
                <Button
                  variant="outline"
                  size="xs"
                  href={PRESS_SOCIAL_ICON_DOWNLOADS.avatar1024Url}
                  target="_blank"
                  rel="noopener"
                  onclick={() => trackPressDownload('icon_pack')}
                >
                  1024px PNG
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  href={PRESS_SOCIAL_ICON_DOWNLOADS.avatar400Url}
                  target="_blank"
                  rel="noopener"
                  onclick={() => trackPressDownload('icon_pack')}
                >
                  400px PNG
                </Button>
                <!-- eslint-enable svelte/no-navigation-without-resolve -->
              </div>
            </div>
          </article>

          <article class="asset-card">
            <div class="asset-card__head">
              <h3 class="asset-card__title">App &amp; PWA Icons</h3>
              <span class="pill pill--mono">512 / 192 / 180</span>
            </div>
            <div class="asset-card__stage">
              <div class="app-icon-row">
                <div class="app-icon-box">
                  <div class="app-squircle app-squircle--lg">
                    {@render treeMarkSvg(44, '#7ecf58')}
                  </div>
                  <span class="pill pill--mono">512px</span>
                </div>
                <div class="app-icon-box">
                  <div class="app-squircle app-squircle--md app-squircle--dark">
                    {@render treeMarkSvg(32, '#7ecf58')}
                  </div>
                  <span class="pill pill--mono">192px</span>
                </div>
                <div class="app-icon-box">
                  <div class="app-squircle app-squircle--sm">
                    {@render treeMarkSvg(26, '#7ecf58')}
                  </div>
                  <span class="pill pill--mono">180px</span>
                </div>
              </div>
            </div>
            <div class="asset-card__foot">
              <Button
                variant="selected"
                size="xs"
                onclick={() =>
                  copyToClipboard(
                    'alt-app-icons',
                    APP_ICONS_ALT_TEXT,
                    'Copied alt text for app icons.',
                    'alt_text',
                  )}
              >
                {#if copiedKey === 'alt-app-icons'}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                  <span>Copied!</span>
                {:else}
                  <Copy size={13} strokeWidth={2} aria-hidden="true" />
                  <span>Copy Alt Text</span>
                {/if}
              </Button>
              <div class="btn-pair">
                <!-- eslint-disable svelte/no-navigation-without-resolve -->
                <Button
                  variant="outline"
                  size="xs"
                  href={PRESS_SOCIAL_ICON_DOWNLOADS.faviconSvgUrl}
                  target="_blank"
                  rel="noopener"
                  onclick={() => trackPressDownload('icon_pack')}
                >
                  SVG
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  href={PRESS_SOCIAL_ICON_DOWNLOADS.appIconsPackUrl}
                  target="_blank"
                  rel="noopener"
                  onclick={() => trackPressDownload('icon_pack')}
                >
                  PNG Pack
                </Button>
                <!-- eslint-enable svelte/no-navigation-without-resolve -->
              </div>
            </div>
          </article>
        </div>
      </section>

      <section class="press-sec" aria-labelledby="sec-banners">
        <div class="press-sec__head">
          <h2 id="sec-banners" class="press-sec__title">Channel banners</h2>
        </div>

        <div class="banners-stack">
          {#each PRESS_CHANNEL_BANNERS as banner (banner.id)}
            {@const bannerAltKey = `banner-alt-${banner.id}`}
            <article class="asset-card" class:show-guides={showGuides}>
              <div class="asset-card__head">
                <div class="asset-card__head-left">
                  <h3 class="asset-card__title">{banner.title}</h3>
                  <span class="pill pill--mono">{banner.dimensions}</span>
                </div>
                <span class="asset-card__note">{banner.safeZoneNote}</span>
              </div>

              <div class="asset-card__stage">
                <div
                  class="asset-canvas {resolvedAssetThemeClass}"
                  style:aspect-ratio={banner.aspectRatio}
                >
                  {#if banner.id === 'banner-x'}
                    <div class="banner-x-body">
                      <div class="banner-x-lockup">
                        <span class="banner-mark-x">{@render treeMarkSvg(40)}</span>
                        <div class="banner-copy">
                          <div class="banner-title">
                            Study<span class="banner-title__accent">Tree</span>
                          </div>
                          <div class="banner-tagline">{banner.tagline}</div>
                          <div class="banner-meta">{banner.metaLine}</div>
                        </div>
                      </div>
                    </div>
                    <div class="sz-layer" aria-hidden="true">
                      <div class="sz-safe sz-safe--x">
                        <span class="sz-tag sz-tag--tr">Center 1000x340px Safe Zone</span>
                      </div>
                      <div class="sz-danger sz-danger--x-avatar">
                        <span class="sz-tag sz-tag--tl">Avatar 260x180</span>
                      </div>
                    </div>
                  {:else if banner.id === 'banner-linkedin'}
                    <div class="banner-li-body">
                      <div class="banner-li-lockup">
                        <span class="banner-mark-li">{@render treeMarkSvg(28)}</span>
                        <div class="banner-copy">
                          <div class="banner-title banner-title--li">
                            Study<span class="banner-title__accent">Tree</span> | Open-Source Curriculum
                          </div>
                          <div class="banner-tagline banner-tagline--li">{banner.tagline}</div>
                        </div>
                      </div>
                      <span class="banner-li-pill">{banner.metaLine}</span>
                    </div>
                    <div class="sz-layer" aria-hidden="true">
                      <div class="sz-danger sz-danger--li-logo">
                        <span class="sz-tag sz-tag--tl">Left Logo Overlap</span>
                      </div>
                      <div class="sz-safe sz-safe--li">
                        <span class="sz-tag sz-tag--tr">Right-of-Center Safe Zone</span>
                      </div>
                    </div>
                  {:else if banner.id === 'banner-youtube'}
                    <div class="banner-yt-body">
                      <div class="banner-yt-inner">
                        <span class="banner-yt-brand">
                          {@render treeMarkSvg(32)}
                          <span>Study<span class="banner-title__accent">Tree</span></span>
                        </span>
                        <div class="banner-tagline banner-tagline--center">{banner.tagline}</div>
                        <div class="banner-meta">{banner.metaLine}</div>
                      </div>
                    </div>
                    <div class="sz-layer" aria-hidden="true">
                      <div class="sz-box sz-box--yt-strip">
                        <span class="sz-tag sz-tag--tl">Desktop Strip 2560x423px</span>
                      </div>
                      <div class="sz-safe sz-safe--yt">
                        <span class="sz-tag sz-tag--tr">All-Device Safe 1546x423px</span>
                      </div>
                      <div class="sz-danger sz-danger--yt-links">
                        <span class="sz-tag sz-tag--br">Links</span>
                      </div>
                    </div>
                  {:else}
                    <div class="banner-dc-body">
                      <div class="banner-dc-inner">
                        {@render treeMarkSvg(44)}
                        <div class="banner-title banner-title--dc">
                          Study<span class="banner-title__accent">Tree</span> Community
                        </div>
                        <div class="banner-tagline banner-tagline--center">{banner.tagline}</div>
                        <div class="banner-dc-tray">
                          {@render fiveFrameSvg(`${safeId}-banner-dc`, false)}
                        </div>
                      </div>
                    </div>
                    <div class="sz-layer" aria-hidden="true">
                      <div class="sz-danger sz-danger--dc-top">
                        <span class="sz-tag sz-tag--tl">
                          Top 18% Server Title Clearance (194px)
                        </span>
                      </div>
                      <div class="sz-safe sz-safe--dc">
                        <span class="sz-tag sz-tag--br">Middle 70% Focal Box</span>
                      </div>
                    </div>
                  {/if}
                </div>
              </div>

              <div class="asset-card__foot">
                <Button
                  variant="selected"
                  size="xs"
                  onclick={() =>
                    copyToClipboard(
                      bannerAltKey,
                      banner.altText,
                      `Copied alt text for ${banner.title}.`,
                      'alt_text',
                    )}
                >
                  {#if copiedKey === bannerAltKey}
                    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                    <span>Copied!</span>
                  {:else}
                    <Copy size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Copy Alt Text</span>
                  {/if}
                </Button>
                <div class="btn-pair">
                  <!-- eslint-disable svelte/no-navigation-without-resolve -->
                  <Button
                    variant="outline"
                    size="xs"
                    href={banner.lightUrl}
                    download={banner.lightFilename}
                    target="_blank"
                    rel="noopener"
                    onclick={() => trackPressDownload('still')}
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
                    onclick={() => trackPressDownload('still')}
                  >
                    Dark PNG
                  </Button>
                  <!-- eslint-enable svelte/no-navigation-without-resolve -->
                </div>
              </div>
            </article>
          {/each}
        </div>
      </section>
    </div>
  {/if}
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

  /* Scoped preview themes so Light and Dark swatches render faithfully in either page mode */
  .asset-light {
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
    --manip-c-top: #ffd24c;
    --manip-c-lip: #c7880a;
    --manip-c-rim: #cc8b0c;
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

  .asset-dark {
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
    --manip-c-top: #ffd24c;
    --manip-c-lip: #c7880a;
    --manip-c-rim: #cc8b0c;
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

  /* Hero */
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

  /* Shared pills and clusters */
  .pill {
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

  .pill--mono {
    font-family: var(--font-mono);
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .pill--brand {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .pill--info {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .pill-cluster,
  .btn-pair {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  /* Tabs bar */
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
    gap: 4px;
    padding: 4px;
    border-radius: var(--radius-md);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .press-tab {
    height: 36px;
    padding: 0 14px;
    border-radius: 9px;
    border: 1px solid transparent;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text-secondary);
    white-space: nowrap;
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

  /* Panels and sections */
  .press-panel {
    display: flex;
    flex-direction: column;
    gap: 40px;
  }

  .press-panel:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 4px;
    border-radius: var(--radius-sm);
  }

  .press-sec {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .press-sec__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px 18px;
    flex-wrap: wrap;
  }

  .press-sec__intro {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .press-sec__title {
    font-family: var(--font-display);
    font-size: 1.625rem;
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.2;
    color: var(--color-text);
  }

  .press-sec__desc {
    font-size: 0.875rem;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 64ch;
  }

  /* Boilerplates */
  .bp-grid {
    display: grid;
    grid-template-columns: 1fr 1.35fr;
    gap: 16px;
    align-items: start;
  }

  .bp-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .bp-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .bp-card__label {
    font-family: var(--font-display);
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--color-text);
  }

  .bp-card__body {
    font-size: 0.875rem;
    line-height: 1.65;
    color: var(--color-text-secondary);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  /* Fact sheet and governance/funding cards */
  .fact-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border: 1px solid var(--color-border);
    border-radius: 14px;
    background-color: var(--color-surface);
    overflow: hidden;
  }

  .fact-item {
    padding: 14px 16px;
    border-bottom: 1px solid var(--color-border-subtle);
    border-right: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .fact-item__k {
    font-size: 12px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .fact-item__v {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text);
  }

  .statement-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .statement-card {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .statement-card__title {
    font-family: var(--font-display);
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--color-text);
  }

  .statement-card__text {
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--color-text-secondary);
  }

  .inline-link {
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
    font-weight: 600;
  }

  .inline-link:hover {
    opacity: 0.85;
  }

  .inline-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  /* Brand marks and Do/Don't */
  .marks-grid {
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

  .wordmark-preview {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-sans);
    font-size: 26px;
    letter-spacing: -0.025em;
    line-height: 1;
  }

  .wordmark-preview--sm {
    font-size: 21px;
    gap: 7px;
  }

  .wordmark-preview__text {
    display: inline-flex;
    align-items: baseline;
  }

  .wordmark-preview__study {
    font-weight: 500;
    color: #1f1e1b;
  }

  .wordmark-preview__study--dark {
    color: #f5f4f0;
  }

  .wordmark-preview__tree {
    font-weight: 700;
    color: #7ecf58;
  }

  .wordmark-preview__tm {
    font-size: 0.44em;
    font-weight: 600;
    color: #757168;
    position: relative;
    top: -0.7em;
    margin-left: 2px;
  }

  .wordmark-preview__tm--dark {
    color: #918d84;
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

  .dodont-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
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

  /* Brand color palette */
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

  /* Contact card */
  .contact-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .contact-card__primary {
    font-size: 0.96875rem;
    line-height: 1.6;
    color: var(--color-text);
  }

  .contact-card__note {
    font-size: 0.84375rem;
    line-height: 1.55;
    color: var(--color-text-secondary);
    padding-top: 10px;
    border-top: 1px solid var(--color-border-subtle);
  }

  /* Screenshots & video gallery */
  .gallery-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .media-card {
    border: 1px solid var(--color-border);
    border-radius: 14px;
    overflow: hidden;
    background-color: var(--color-surface);
    display: flex;
    flex-direction: column;
  }

  .media-card__frame {
    aspect-ratio: 16 / 10;
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border-subtle);
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px;
  }

  .media-card__img,
  .media-card__video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .media-card__badge {
    position: absolute;
    top: 10px;
    right: 10px;
    z-index: 2;
  }

  .media-notice {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 9px 14px;
    font-size: 12px;
    line-height: 1.45;
    background-color: var(--color-info-subtle);
    border-bottom: 1px solid var(--color-info-border);
    color: var(--color-info-fg);
  }

  .media-notice :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
  }

  .media-card__foot {
    padding: 12px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    flex: 1 1 auto;
  }

  .media-card__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px 12px;
    flex-wrap: wrap;
  }

  .media-card__heading {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .media-card__title {
    font-family: var(--font-display);
    font-size: 0.90625rem;
    font-weight: 700;
    color: var(--color-text);
  }

  .media-card__meta {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .alt-box {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    border-radius: 9px;
    padding: 9px 11px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--color-text-secondary);
    margin-top: auto;
  }

  .alt-box__label {
    color: var(--color-text);
    font-weight: 600;
  }

  /* Vector fallback previews inside 16:10 frames */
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

  .mini-scene {
    width: 100%;
    height: 100%;
    border-radius: 10px;
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    padding: 10px;
    display: flex;
    flex-direction: column;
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
    width: 100%;
    height: 100%;
    border-radius: 10px;
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    padding: 10px;
    display: flex;
    flex-direction: column;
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
    width: 100%;
    height: 100%;
    border-radius: 10px;
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    padding: 14px;
    display: flex;
    flex-direction: column;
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

  /* Tab 3: Toolbar, OG cards, avatars/icons, and banners */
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

  .asset-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 16px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .asset-card__head {
    padding: 12px 16px;
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .asset-card__head-left {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .asset-card__code {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 700;
    color: var(--color-text);
  }

  .asset-card__title {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text);
  }

  .asset-card__note {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .asset-card__stage {
    flex: 1 1 auto;
    padding: 16px;
    background-color: var(--color-surface-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .asset-card__stage--stack {
    flex-direction: column;
    gap: 10px;
  }

  .asset-card__stage--wrap {
    gap: 16px;
    flex-wrap: wrap;
  }

  .asset-card__foot {
    padding: 10px 16px;
    background-color: var(--color-surface);
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }

  .asset-canvas {
    width: 100%;
    position: relative;
    overflow: hidden;
    container-type: inline-size;
    border-radius: 10px;
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    color: var(--color-text);
    box-shadow: var(--shadow-sm);
  }

  /* Safe-zone overlays */
  .sz-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    display: none;
    z-index: 10;
  }

  .show-guides .sz-layer {
    display: block;
  }

  .sz-box {
    position: absolute;
    border: 1.5px dashed #38c2ff;
    background-color: rgba(56, 194, 255, 0.08);
  }

  .sz-danger {
    position: absolute;
    background-color: rgba(220, 38, 38, 0.16);
    border: 1.5px dashed #ef4444;
  }

  .sz-safe {
    position: absolute;
    border: 2px dashed #56b828;
    background-color: rgba(126, 207, 88, 0.07);
  }

  .sz-safe--og {
    inset: 7.6% 4%;
  }

  .sz-safe--x {
    left: 16.67%;
    right: 16.67%;
    top: 16%;
    bottom: 16%;
  }

  .sz-danger--x-avatar {
    left: 0;
    bottom: 0;
    width: 17.33%;
    height: 36%;
  }

  .sz-danger--li-logo {
    left: 0;
    top: 0;
    bottom: 0;
    width: 18%;
  }

  .sz-safe--li {
    left: 19%;
    right: 3%;
    top: 12%;
    bottom: 12%;
  }

  .sz-box--yt-strip {
    left: 0;
    right: 0;
    top: 35.31%;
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
    left: 0;
    right: 0;
    top: 0;
    height: 18%;
  }

  .sz-safe--dc {
    left: 15%;
    right: 15%;
    top: 20%;
    bottom: 15%;
  }

  .sz-tag {
    position: absolute;
    font-family: var(--font-mono);
    font-size: clamp(7px, 1.5cqw, 9.5px);
    font-weight: 700;
    padding: 2px 5px;
    border-radius: 4px;
    background-color: rgba(15, 17, 21, 0.86);
    color: #f4f4f6;
    white-space: nowrap;
    line-height: 1.2;
  }

  .sz-tag--tr {
    top: 4px;
    right: 4px;
  }

  .sz-tag--tl {
    top: 4px;
    left: 4px;
  }

  .sz-tag--br {
    bottom: 4px;
    right: 4px;
  }

  /* OG card internals using container-query cqw sizing so copy stays inside 48px safe margins */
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

  /* Wordmarks, avatars & app icons suite */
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

  .avatar-crop-ring {
    position: absolute;
    width: 80%;
    height: 80%;
    border-radius: var(--radius-full);
    border: 2px dashed #38c2ff;
    box-shadow: 0 0 0 999px rgba(15, 17, 21, 0.14);
    pointer-events: none;
    display: none;
  }

  .avatar-outer-circle {
    position: absolute;
    inset: 0;
    border-radius: var(--radius-full);
    border: 1.5px solid rgba(239, 68, 68, 0.72);
    pointer-events: none;
    display: none;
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

  /* Channel banners with proportional cqw sizing */
  .banners-stack {
    display: flex;
    flex-direction: column;
    gap: 18px;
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

  .banner-x-body {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 18%;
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
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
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
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 50%, var(--color-brand-subtle), var(--color-bg) 68%);
    display: flex;
    align-items: center;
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
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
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

  /* Responsive breakpoints */
  @media (max-width: 960px) {
    .og-grid,
    .icons-suite-grid {
      grid-template-columns: 1fr;
    }
  }

  @media (max-width: 768px) {
    .bp-grid,
    .statement-grid,
    .marks-grid,
    .dodont-grid,
    .gallery-grid {
      grid-template-columns: 1fr;
    }

    .fact-grid {
      grid-template-columns: 1fr;
    }

    .fact-item {
      border-right: none;
    }
  }

  @media (max-width: 640px) {
    .press-page {
      padding: var(--space-xs) 0 var(--space-xl);
      gap: 24px;
    }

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

    .press-tablist {
      width: 100%;
      display: grid;
      grid-template-columns: 1fr;
    }

    .press-tab {
      height: 40px;
      width: 100%;
    }

    .press-panel {
      gap: 30px;
    }

    .press-sec__title {
      font-size: 1.3125rem;
    }

    .swatch-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .asset-card__stage {
      padding: 12px;
    }

    .asset-card__head,
    .asset-card__foot {
      padding: 10px 12px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .press-tab,
    .swatch-card,
    .seg-btn {
      transition: none;
    }

    .swatch-card:hover {
      transform: none;
    }
  }
</style>
