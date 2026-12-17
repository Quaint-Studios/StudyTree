<script lang="ts">
  import type { Action } from 'svelte/action';
  import { resolve } from '$app/paths';
  import {
    ArrowLeft,
    ArrowRight,
    BookOpen,
    Eye,
    FlaskConical,
    Pi,
    RotateCcw,
  } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import CelebrationVfx from '#lib/components/atoms/CelebrationVfx.svelte';
  import { SUBITIZING_COURSE_HREF } from '#lib/domain/curriculum/catalog.ts';
  import { analytics } from '#lib/client/analytics.ts';

  type ShowcaseView = 'cards' | 'preview';
  type PreviewPhase = 'ready' | 'flashing' | 'ask' | 'correct' | 'miss';
  type CardId = 'subitizing' | 'science' | 'reading';
  type TokenGroup = 'A' | 'B';

  type Props = {
    class?: string;
  };

  interface FiveFrameSlot {
    readonly index: number;
    readonly wx: number;
    readonly cx: number;
    readonly cy: number;
    readonly group: TokenGroup;
    readonly staggerMs: number;
  }

  const CELL_X0 = 21;
  const CELL_Y0 = 22;
  const CELL_SIZE = 50;
  const CELL_GAP = 7;
  const TOKEN_SIZE = 30;
  const PREVIEW_FLASH_MS = 850;
  const PREVIEW_ANSWER = 5;
  const CARD_ANIMATION_MS = 1050;
  const PREVIEW_KEYS: readonly number[] = [1, 2, 3, 4, 5];

  const FIVE_FRAME_SLOTS: readonly FiveFrameSlot[] = (['A', 'A', 'A', 'B', 'B'] as const).map(
    (group, index) => {
      const wx = CELL_X0 + index * (CELL_SIZE + CELL_GAP);
      return {
        index,
        wx,
        cx: wx + CELL_SIZE / 2,
        cy: CELL_Y0 + CELL_SIZE / 2 - 1,
        group,
        staggerMs: index * 55,
      };
    },
  );

  let { class: className = '' }: Props = $props();

  const rawId = $props.id();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const subitizingHref = resolve(SUBITIZING_COURSE_HREF as '/');

  let view = $state<ShowcaseView>('cards');
  let miniPhase = $state<PreviewPhase>('ready');
  let miniPicked = $state<number | null>(null);
  let burstTriggerKey = $state(0);
  let prefersReducedMotion = $state(false);

  let animatingCards = $state<Record<CardId, boolean>>({
    subitizing: false,
    science: false,
    reading: false,
  });

  const cardTimers: Record<CardId, ReturnType<typeof setTimeout> | null> = {
    subitizing: null,
    science: null,
    reading: null,
  };
  const cardRafs: Record<CardId, number | null> = {
    subitizing: null,
    science: null,
    reading: null,
  };
  let flashTimerId: ReturnType<typeof setTimeout> | null = null;

  const previewShowsDots = $derived(
    miniPhase === 'flashing' ||
      miniPhase === 'correct' ||
      miniPhase === 'miss' ||
      (prefersReducedMotion && miniPhase === 'ask'),
  );

  const previewShowPartBars = $derived(miniPhase === 'correct' || miniPhase === 'miss');

  const previewPrompt = $derived.by(() => {
    if (miniPhase === 'ready') return 'Ready to see how many?';
    if (miniPhase === 'flashing') return '';
    if (miniPhase === 'ask') return 'How many dots did you see?';
    if (miniPhase === 'correct') return 'Yes, 5! 3 and 2 make 5.';
    return 'There were 5. 3 and 2 make 5.';
  });

  function clearFlashTimer() {
    if (flashTimerId !== null) {
      clearTimeout(flashTimerId);
      flashTimerId = null;
    }
  }

  function clearCardAnimationHandles(cardId: CardId) {
    const timer = cardTimers[cardId];
    if (timer !== null) {
      clearTimeout(timer);
      cardTimers[cardId] = null;
    }
    const raf = cardRafs[cardId];
    if (raf !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(raf);
      cardRafs[cardId] = null;
    }
  }

  function clearAllTimers() {
    clearFlashTimer();
    clearCardAnimationHandles('subitizing');
    clearCardAnimationHandles('science');
    clearCardAnimationHandles('reading');
  }

  function startCardAnimation(cardId: CardId) {
    animatingCards[cardId] = true;
    cardTimers[cardId] = setTimeout(() => {
      animatingCards[cardId] = false;
      cardTimers[cardId] = null;
    }, CARD_ANIMATION_MS);
  }

  function triggerCardAnimation(cardId: CardId) {
    if (prefersReducedMotion) return;
    clearCardAnimationHandles(cardId);
    if (animatingCards[cardId]) {
      animatingCards[cardId] = false;
      if (typeof requestAnimationFrame === 'function') {
        cardRafs[cardId] = requestAnimationFrame(() => {
          cardRafs[cardId] = null;
          startCardAnimation(cardId);
        });
        return;
      }
    }
    startCardAnimation(cardId);
  }

  function updateCardSheenPosition(cardEl: HTMLElement, event: PointerEvent) {
    if (prefersReducedMotion) return;
    const rect = cardEl.getBoundingClientRect();
    cardEl.style.setProperty('--mx', `${(event.clientX - rect.left).toFixed(1)}px`);
    cardEl.style.setProperty('--my', `${(event.clientY - rect.top).toFixed(1)}px`);
  }

  function handleCardPointerMove(event: PointerEvent) {
    const cardEl = event.currentTarget as HTMLElement | null;
    if (!cardEl) return;
    updateCardSheenPosition(cardEl, event);
  }

  const decorativeHover: Action<HTMLElement, CardId> = (node, initialCardId) => {
    let activeCardId = initialCardId;

    const handleEnter = () => {
      triggerCardAnimation(activeCardId);
    };

    const handleMove = (event: PointerEvent) => {
      updateCardSheenPosition(node, event);
    };

    node.addEventListener('pointerenter', handleEnter);
    node.addEventListener('pointermove', handleMove);

    return {
      update(nextCardId: CardId) {
        activeCardId = nextCardId;
      },
      destroy() {
        node.removeEventListener('pointerenter', handleEnter);
        node.removeEventListener('pointermove', handleMove);
      },
    };
  };

  function openPreview() {
    clearFlashTimer();
    miniPhase = 'ready';
    miniPicked = null;
    view = 'preview';
    analytics.track('Hero Preview Started', { subject: 'math' });
  }

  function handleOpenFullLesson() {
    analytics.track('Hero CTA Click', { target: 'open_full_lesson' });
    analytics.track('Lesson Launched', { lesson: 'subitizing', source: 'landing' });
  }

  function closePreview() {
    clearFlashTimer();
    miniPhase = 'ready';
    miniPicked = null;
    view = 'cards';
  }

  function triggerMiniFlash() {
    clearFlashTimer();
    if (prefersReducedMotion) {
      miniPhase = 'ask';
      return;
    }
    miniPhase = 'flashing';
    flashTimerId = setTimeout(() => {
      flashTimerId = null;
      miniPhase = 'ask';
    }, PREVIEW_FLASH_MS);
  }

  function handleMiniAnswer(choice: number) {
    if (miniPhase !== 'ask') return;
    miniPicked = choice;
    if (choice === PREVIEW_ANSWER) {
      miniPhase = 'correct';
      burstTriggerKey += 1;
      analytics.track('Hero Preview Completed', { subject: 'math' });
    } else {
      miniPhase = 'miss';
    }
  }

  function resetPreview() {
    clearFlashTimer();
    miniPhase = 'ready';
    miniPicked = null;
  }

  $effect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => {
        clearAllTimers();
      };
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    prefersReducedMotion = mediaQuery.matches;

    const handleChange = (event: MediaQueryListEvent) => {
      prefersReducedMotion = event.matches;
      if (event.matches && miniPhase === 'flashing') {
        clearFlashTimer();
        miniPhase = 'ask';
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
      clearAllTimers();
    };
  });
</script>

{#snippet fiveFrameSvg(
  prefix: string,
  showTokens: boolean,
  showStaticBars: boolean,
  animateHoverBars: boolean,
  cheerTokens: boolean,
)}
  <svg
    class="showcase-svg"
    viewBox="0 0 320 104"
    role="img"
    aria-label={showTokens
      ? 'Five-frame showing 3 green and 2 blue tokens'
      : 'Empty five-frame display'}
    xmlns="http://www.w3.org/2000/svg"
  >
    <title>
      {showTokens ? 'Five-frame showing 3 green and 2 blue tokens' : 'Empty five-frame display'}
    </title>
    <defs>
      <clipPath id="{prefix}-tray">
        <rect x="12" y="12" width="296" height="70" rx="20" />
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

    <rect x="12" y="15.5" width="296" height="70" rx="20" fill="var(--tray-lip)" />
    <rect x="12" y="12" width="296" height="70" rx="20" fill="var(--tray-bg)" />
    <g clip-path="url(#{prefix}-tray)">
      <rect
        x="12"
        y="13.5"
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
      y="12"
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
          fill={showTokens ? 'var(--well-fill)' : 'var(--well-empty)'}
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

    {#if showTokens}
      {#each FIVE_FRAME_SLOTS as slot (slot.index)}
        {@const isB = slot.group === 'B'}
        <g
          class="sub-piece"
          class:sub-piece--cheer={cheerTokens}
          style:--stagger="{slot.staggerMs}ms"
        >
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
              d="M {slot.cx - 6} {slot.cy + 2.5} Q {slot.cx} {slot.cy + 8.5} {slot.cx +
                6} {slot.cy + 2.5}"
              fill="none"
              stroke="rgba(255, 255, 255, 0.92)"
              stroke-width="2.2"
              stroke-linecap="round"
            />
          {/if}
        </g>
      {/each}
    {/if}

    {#if showStaticBars || animateHoverBars}
      <rect
        class={animateHoverBars ? 'sub-part-bar' : 'sub-part-bar-static'}
        x="21"
        y="88"
        width="164"
        height="4"
        rx="2"
        fill="var(--manip-a-bot)"
      />
      <rect
        class={animateHoverBars ? 'sub-part-bar' : 'sub-part-bar-static'}
        x="192"
        y="88"
        width="107"
        height="4"
        rx="2"
        fill="var(--manip-b-bot)"
      />
    {/if}
  </svg>
{/snippet}

<div class="hero-showcase {className}">
  {#if view === 'cards'}
    <div class="showcase-head">
      <h2 class="showcase-head__title">Try an interactive lesson</h2>
      <p class="showcase-head__sub">Start with Mathematics or preview what is coming next.</p>
    </div>

    <div class="cards-grid">
      <button
        type="button"
        class="course-card course-card--live"
        class:is-animating={animatingCards.subitizing}
        onpointerenter={() => triggerCardAnimation('subitizing')}
        onpointermove={handleCardPointerMove}
        onclick={openPreview}
      >
        <span class="card-sheen" aria-hidden="true"></span>

        <div class="card-head">
          <span class="card-icon" aria-hidden="true">
            <Pi size={18} strokeWidth={1.85} />
          </span>
        </div>

        <div class="card-art">
          {@render fiveFrameSvg(`${safeId}-card`, true, false, true, false)}
          <span class="art-glint" aria-hidden="true"></span>
        </div>

        <div class="card-copy">
          <div class="title-row">
            <span class="card-title">Mathematics</span>
          </div>
          <span class="card-desc">Visual number sense, subitizing, and clear prerequisites.</span>
        </div>

        <div class="card-footer-slot">
          <span class="cta-inline">
            <span>Try Preview</span>
            <span class="cta-inline__arrow" aria-hidden="true">
              <ArrowRight size={15} strokeWidth={2.2} />
            </span>
          </span>
        </div>

        <div class="mobile-end-slot">
          <span class="arrow-badge" aria-hidden="true">
            <ArrowRight size={15} strokeWidth={2.2} />
          </span>
        </div>
      </button>

      <div
        class="course-card course-card--soon"
        class:is-animating={animatingCards.science}
        aria-disabled="true"
        use:decorativeHover={'science'}
      >
        <span class="card-sheen" aria-hidden="true"></span>

        <div class="card-head">
          <span class="card-icon" aria-hidden="true">
            <FlaskConical size={18} strokeWidth={1.85} />
          </span>
        </div>

        <div class="card-art">
          <svg
            class="showcase-svg"
            viewBox="0 0 320 116"
            role="img"
            aria-label="Crystal prism splitting an incoming light ray into three spectrum bars inside a dashed protractor ring"
            xmlns="http://www.w3.org/2000/svg"
          >
            <title>
              Crystal prism splitting an incoming light ray into three spectrum bars inside a dashed
              protractor ring
            </title>
            <circle
              class="sci-ring-outer"
              cx="142"
              cy="59"
              r="50"
              fill="none"
              stroke="var(--prism-dial-ring)"
              stroke-width="1.8"
              stroke-dasharray="5 4"
            />
            <circle
              class="sci-ring-outer"
              cx="142"
              cy="59"
              r="37"
              fill="none"
              stroke="var(--prism-dial-ring)"
              stroke-width="1.2"
              opacity="0.58"
            />
            <circle
              class="sci-ring-ripple"
              cx="142"
              cy="59"
              r="46"
              fill="none"
              stroke="var(--prism-ripple-stroke)"
              stroke-width="2.2"
            />

            <g class="sci-beam-in">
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
            </g>

            <g class="sci-bar" style:--stagger="60ms">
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
            </g>

            <g class="sci-bar" style:--stagger="140ms">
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
            </g>

            <g class="sci-bar" style:--stagger="220ms">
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
            </g>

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

          <span class="pill-soon art-corner-pill">
            <span class="pill-soon__dot" aria-hidden="true"></span>
            <span>Soon</span>
          </span>
          <span class="art-glint" aria-hidden="true"></span>
        </div>

        <div class="card-copy">
          <div class="title-row">
            <span class="card-title">Science</span>
            <span class="pill-soon mobile-inline-soon">
              <span class="pill-soon__dot" aria-hidden="true"></span>
              <span>Soon</span>
            </span>
          </div>
          <span class="card-desc">Visual experiments from optics and motion to biology.</span>
        </div>

        <div class="card-footer-slot">
          <span class="card-status-text">In development</span>
        </div>
      </div>

      <div
        class="course-card course-card--soon"
        class:is-animating={animatingCards.reading}
        aria-disabled="true"
        use:decorativeHover={'reading'}
      >
        <span class="card-sheen" aria-hidden="true"></span>

        <div class="card-head">
          <span class="card-icon" aria-hidden="true">
            <BookOpen size={18} strokeWidth={1.85} />
          </span>
        </div>

        <div class="card-art">
          <svg
            class="showcase-svg"
            viewBox="0 0 320 114"
            role="img"
            aria-label="Onset and rime letter tiles c and at joined by a blending arc"
            xmlns="http://www.w3.org/2000/svg"
          >
            <title>Onset and rime letter tiles c and at joined by a blending arc</title>
            <g class="read-tile read-tile--c">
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
              <ellipse
                cx="76"
                cy="30"
                rx="12"
                ry="3"
                fill="rgba(255, 255, 255, 0.42)"
                transform="rotate(-6 76 30)"
              />
              <text
                x="90"
                y="54"
                text-anchor="middle"
                class="read-tile__letter"
                fill="var(--color-brand-fg)"
              >
                c
              </text>
            </g>

            <g class="read-tile read-tile--at">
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
              <ellipse
                cx="182"
                cy="30"
                rx="16"
                ry="3"
                fill="rgba(255, 255, 255, 0.4)"
                transform="rotate(-4 182 30)"
              />
              <text x="207" y="54" text-anchor="middle" class="read-tile__letter" fill="#ffffff">
                at
              </text>
            </g>

            <path
              class="read-arc"
              d="M 90 83 Q 148 105 207 83"
              fill="none"
              stroke="var(--color-brand)"
              stroke-width="3.4"
              stroke-linecap="round"
            />
            <circle
              class="read-dot read-dot--c"
              cx="90"
              cy="83"
              r="4.5"
              fill="var(--manip-a-bot)"
            />
            <circle
              class="read-dot read-dot--at"
              cx="207"
              cy="83"
              r="4.5"
              fill="var(--manip-b-bot)"
            />
          </svg>

          <span class="pill-soon art-corner-pill">
            <span class="pill-soon__dot" aria-hidden="true"></span>
            <span>Soon</span>
          </span>
          <span class="art-glint" aria-hidden="true"></span>
        </div>

        <div class="card-copy">
          <div class="title-row">
            <span class="card-title">Reading &amp; Literacy</span>
            <span class="pill-soon mobile-inline-soon">
              <span class="pill-soon__dot" aria-hidden="true"></span>
              <span>Soon</span>
            </span>
          </div>
          <span class="card-desc">Phonics, sound patterns, and structured comprehension.</span>
        </div>

        <div class="card-footer-slot">
          <span class="card-status-text">In development</span>
        </div>
      </div>
    </div>
  {:else}
    <div class="mini-play">
      <div class="mini-topbar">
        <Button variant="outline" size="sm" onclick={closePreview}>
          <ArrowLeft size={14} strokeWidth={2} aria-hidden="true" />
          <span>Back</span>
        </Button>

        <Button variant="primary" size="sm" href={subitizingHref} onclick={handleOpenFullLesson}>
          <span>View Course</span>
          <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
        </Button>
      </div>

      <div class="mini-stage">
        <div class="mini-frame">
          {@render fiveFrameSvg(
            `${safeId}-preview`,
            previewShowsDots,
            previewShowPartBars,
            false,
            miniPhase === 'correct',
          )}

          <div class="mini-veil" class:is-open={previewShowsDots} aria-hidden={previewShowsDots}>
            {#if miniPhase === 'ready'}
              <Button variant="primary" size="lg" onclick={triggerMiniFlash}>
                <Eye size={18} strokeWidth={2.2} aria-hidden="true" />
                <span>Show Dots</span>
              </Button>
            {:else if !previewShowsDots}
              <svg
                class="mini-veil__mark"
                width="40"
                height="40"
                viewBox="0 0 36 36"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                focusable="false"
              >
                <path
                  d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
                <circle cx="18" cy="7" r="2.5" fill="currentColor" />
              </svg>
            {/if}
          </div>
        </div>

        <div class="mini-panel">
          <p
            class="mini-prompt"
            class:mini-prompt--correct={miniPhase === 'correct'}
            class:mini-prompt--miss={miniPhase === 'miss'}
            aria-live="polite"
          >
            {previewPrompt}
          </p>

          <div class="mini-keys" role="group" aria-label="Number choices">
            {#each PREVIEW_KEYS as num (num)}
              {@const isCorrect = miniPhase === 'correct' && num === PREVIEW_ANSWER}
              {@const isMiss = miniPhase === 'miss' && num === miniPicked}
              {@const isReveal = miniPhase === 'miss' && num === PREVIEW_ANSWER}
              {@const isDimmed =
                (miniPhase === 'correct' || miniPhase === 'miss') &&
                !isCorrect &&
                !isMiss &&
                !isReveal}
              <button
                type="button"
                class="mini-key"
                class:mini-key--correct={isCorrect}
                class:mini-key--miss={isMiss}
                class:mini-key--reveal={isReveal}
                class:mini-key--dimmed={isDimmed}
                disabled={miniPhase !== 'ask'}
                aria-label="Choose {num}"
                aria-pressed={miniPicked === num}
                onclick={() => handleMiniAnswer(num)}
              >
                <span>{num}</span>
                {#if isCorrect}
                  <CelebrationVfx kind="burst" spreadMode="even" triggerKey={burstTriggerKey} />
                {/if}
              </button>
            {/each}
          </div>

          <div class="mini-actions">
            {#if miniPhase === 'ask' && !prefersReducedMotion}
              <Button variant="outline" size="sm" onclick={triggerMiniFlash}>
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>Peek Again</span>
              </Button>
            {:else if miniPhase === 'correct' || miniPhase === 'miss'}
              <Button variant="outline" size="sm" onclick={resetPreview}>
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>Try Again</span>
              </Button>
              <Button
                variant="primary"
                size="sm"
                href={subitizingHref}
                onclick={handleOpenFullLesson}
              >
                <span>View Course</span>
                <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
              </Button>
            {/if}
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .hero-showcase {
    width: 100%;
    height: 100%;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
    color: var(--color-text);
  }

  .showcase-head {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .showcase-head__title {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .showcase-head__sub {
    font-size: 13.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .cards-grid {
    flex: 1 1 auto;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    align-items: stretch;
  }

  .course-card {
    position: relative;
    overflow: hidden;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    text-align: left;
    box-shadow: var(--shadow-sm);
    transition:
      transform 220ms cubic-bezier(0.34, 1.4, 0.64, 1),
      border-color 180ms ease,
      box-shadow 220ms ease,
      opacity 200ms ease;
  }

  .course-card--live {
    border-color: var(--color-brand-subtle-border);
    cursor: pointer;
  }

  .course-card--live:hover {
    border-color: var(--color-brand);
    transform: translateY(-3px);
    box-shadow: var(--shadow-md);
  }

  .course-card--live:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .course-card--soon {
    background-color: var(--color-surface-subtle);
    opacity: 0.9;
    cursor: default;
  }

  .course-card--soon:hover {
    opacity: 1;
    border-color: var(--color-text-muted);
    transform: translateY(-2px);
    box-shadow: var(--shadow-sm);
  }

  .card-sheen {
    position: absolute;
    inset: 0;
    pointer-events: none;
    opacity: 0;
    transition: opacity 240ms ease;
    z-index: 1;
  }

  .course-card--live .card-sheen {
    background: radial-gradient(
      320px circle at var(--mx, 50%) var(--my, 50%),
      var(--sheen-live),
      transparent 76%
    );
  }

  .course-card--soon .card-sheen {
    background: radial-gradient(
      300px circle at var(--mx, 50%) var(--my, 50%),
      var(--sheen-soon),
      transparent 76%
    );
  }

  .course-card:hover .card-sheen {
    opacity: 1;
  }

  .card-head,
  .card-art,
  .card-copy,
  .card-footer-slot,
  .mobile-end-slot {
    position: relative;
    z-index: 2;
  }

  .card-head {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
  }

  .card-icon {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    transition: transform 340ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .course-card--soon .card-icon {
    background-color: var(--color-surface);
    border-color: var(--color-border);
    color: var(--color-text-muted);
  }

  .course-card:hover .card-icon {
    transform: scale(1.09) rotate(-5deg);
  }

  .card-art {
    position: relative;
    flex: 1 1 auto;
    min-height: 118px;
    border-radius: var(--radius-md);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 10px;
    overflow: hidden;
  }

  .course-card--soon .card-art {
    background-color: var(--color-surface);
  }

  .showcase-svg {
    width: 100%;
    max-width: 268px;
    height: auto;
    display: block;
    overflow: visible;
  }

  .art-glint {
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(
      112deg,
      transparent 30%,
      var(--art-glint-peak) 48%,
      var(--art-glint-tail) 56%,
      transparent 68%
    );
    transform: translateX(-130%);
    opacity: 0;
    z-index: 2;
  }

  .course-card.is-animating .art-glint {
    animation: glint-sweep 760ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes glint-sweep {
    0% {
      transform: translateX(-130%);
      opacity: 0;
    }
    18% {
      opacity: 1;
    }
    100% {
      transform: translateX(130%);
      opacity: 0;
    }
  }

  .card-copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    flex: 1;
  }

  .title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .card-title {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    color: var(--color-text);
    line-height: 1.2;
  }

  .card-desc {
    font-size: 12.5px;
    color: var(--color-text-secondary);
    line-height: 1.4;
  }

  .pill-soon {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 22px;
    padding: 0 8px;
    border-radius: var(--radius-full);
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text-muted);
    flex-shrink: 0;
  }

  .pill-soon__dot {
    width: 5.5px;
    height: 5.5px;
    border-radius: var(--radius-full);
    background-color: currentColor;
    opacity: 0.7;
  }

  .art-corner-pill {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 3;
  }

  .mobile-inline-soon {
    display: none;
  }

  .card-footer-slot {
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 24px;
    padding-top: 2px;
  }

  .cta-inline {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12.5px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
  }

  .cta-inline__arrow {
    display: inline-flex;
    align-items: center;
    transition: transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1);
  }

  .course-card--live:hover .cta-inline__arrow {
    transform: translateX(4px);
  }

  .card-status-text {
    font-size: 12px;
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .mobile-end-slot {
    display: none;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-end;
  }

  .arrow-badge {
    width: 32px;
    height: 32px;
    border-radius: var(--radius-sm);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  /* Subject card hover animations (GPU-composited SVG transforms and stroke offsets) */
  .sub-piece {
    transform-box: fill-box;
    transform-origin: center;
  }

  .course-card.is-animating .sub-piece {
    animation: sub-wave 460ms cubic-bezier(0.22, 1.38, 0.45, 1) var(--stagger, 0ms) both;
  }

  .sub-piece--cheer {
    animation: sub-wave 440ms cubic-bezier(0.175, 0.885, 0.32, 1.35) var(--stagger, 0ms) both;
  }

  @keyframes sub-wave {
    0% {
      transform: translateY(0) scale(1);
    }
    40% {
      transform: translateY(-5.5px) scale(1.04);
    }
    75% {
      transform: translateY(1px) scale(0.99);
    }
    100% {
      transform: translateY(0) scale(1);
    }
  }

  .sub-part-bar {
    opacity: 0;
  }

  .sub-part-bar-static {
    opacity: 0.92;
  }

  .course-card.is-animating .sub-part-bar {
    animation: part-bar-peek 820ms ease 160ms both;
  }

  @keyframes part-bar-peek {
    0%,
    100% {
      opacity: 0;
    }
    35%,
    65% {
      opacity: 0.9;
    }
  }

  .sci-bar {
    transform-box: fill-box;
    transform-origin: left center;
  }

  .course-card.is-animating .sci-bar {
    animation: sci-bar-wave 520ms cubic-bezier(0.22, 1.38, 0.45, 1) var(--stagger, 0ms) both;
  }

  @keyframes sci-bar-wave {
    0% {
      transform: translate(0, 0) scaleX(1);
    }
    42% {
      transform: translate(4px, -3.5px) scaleX(1.06);
    }
    100% {
      transform: translate(0, 0) scaleX(1);
    }
  }

  .sci-ring-outer {
    transform-box: fill-box;
    transform-origin: center;
  }

  .course-card.is-animating .sci-ring-outer {
    animation: sci-ring-breathe 760ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  @keyframes sci-ring-breathe {
    0% {
      transform: scale(1) rotate(0deg);
      opacity: 0.85;
    }
    45% {
      transform: scale(1.08) rotate(12deg);
      opacity: 1;
    }
    100% {
      transform: scale(1) rotate(18deg);
      opacity: 0.85;
    }
  }

  .sci-ring-ripple {
    transform-box: fill-box;
    transform-origin: center;
    opacity: 0;
  }

  .course-card.is-animating .sci-ring-ripple {
    animation: sci-ripple-out 760ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  @keyframes sci-ripple-out {
    0% {
      transform: scale(0.76);
      opacity: 0.72;
    }
    100% {
      transform: scale(1.24);
      opacity: 0;
    }
  }

  .sci-beam-in {
    transform-box: fill-box;
    transform-origin: left center;
  }

  .course-card.is-animating .sci-beam-in {
    animation: beam-pulse 420ms ease both;
  }

  @keyframes beam-pulse {
    0% {
      opacity: 0.82;
    }
    45% {
      opacity: 1;
      filter: brightness(1.3);
    }
    100% {
      opacity: 0.82;
    }
  }

  .read-tile {
    transform-box: fill-box;
    transform-origin: center;
  }

  .read-tile__letter {
    font-family: var(--font-display);
    font-size: 25px;
    font-weight: 700;
  }

  .course-card.is-animating .read-tile--c {
    animation: read-pronounce 360ms cubic-bezier(0.22, 1.45, 0.45, 1) 0ms both;
  }

  .course-card.is-animating .read-tile--at {
    animation: read-pronounce 380ms cubic-bezier(0.22, 1.45, 0.45, 1) 480ms both;
  }

  @keyframes read-pronounce {
    0% {
      transform: translateY(0) scale(1);
    }
    42% {
      transform: translateY(-7px) scale(1.06);
    }
    78% {
      transform: translateY(1px) scale(0.99);
    }
    100% {
      transform: translateY(0) scale(1);
    }
  }

  .read-arc {
    stroke-dasharray: 150;
    stroke-dashoffset: 0;
  }

  .course-card.is-animating .read-arc {
    animation: arc-trace 780ms cubic-bezier(0.22, 1, 0.36, 1) 120ms both;
  }

  @keyframes arc-trace {
    0% {
      stroke-dashoffset: 150;
    }
    100% {
      stroke-dashoffset: 0;
    }
  }

  .read-dot {
    transform-box: fill-box;
    transform-origin: center;
  }

  .course-card.is-animating .read-dot--c {
    animation: dot-pop 300ms cubic-bezier(0.22, 1.5, 0.45, 1) 40ms both;
  }

  .course-card.is-animating .read-dot--at {
    animation: dot-pop 300ms cubic-bezier(0.22, 1.5, 0.45, 1) 520ms both;
  }

  @keyframes dot-pop {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.65);
    }
  }

  /* Inline 1-round playable subitizing preview */
  .mini-play {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .mini-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-shrink: 0;
  }

  .mini-stage {
    flex: 1 1 auto;
    min-height: 0;
    display: grid;
    grid-template-columns: 1.2fr 0.8fr;
    gap: 20px;
    align-items: center;
  }

  .mini-frame {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 210px;
    border-radius: var(--radius-lg);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 18px;
    overflow: hidden;
  }

  .mini-frame .showcase-svg {
    max-width: 340px;
  }

  .mini-veil {
    position: absolute;
    inset: 0;
    background-color: var(--veil-bg);
    backdrop-filter: blur(1.5px);
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 1;
    transition: opacity 200ms ease;
  }

  .mini-veil.is-open {
    opacity: 0;
    pointer-events: none;
  }

  .mini-veil__mark {
    color: var(--color-text-muted);
    opacity: 0.34;
    display: block;
  }

  .mini-panel {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }

  .mini-prompt {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.02em;
    color: var(--color-text);
    min-height: 26px;
  }

  .mini-prompt--correct {
    color: var(--color-success-fg);
  }

  .mini-prompt--miss {
    color: var(--color-miss-fg);
  }

  .mini-keys {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 8px;
  }

  .mini-key {
    position: relative;
    height: 50px;
    border-radius: 11px;
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    user-select: none;
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease,
      border-color var(--transition-fast),
      opacity 140ms ease;
  }

  .mini-key:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .mini-key:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.2);
  }

  .mini-key:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .mini-key:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .mini-key--dimmed:disabled {
    opacity: 0.4;
  }

  .mini-key--correct:disabled {
    opacity: 1;
    cursor: default;
    background-color: var(--color-brand);
    color: var(--color-brand-fg);
    border-color: var(--color-btn-primary-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-primary-sheen),
      inset 0 -2.5px 0 var(--color-btn-primary-lip),
      0 0 0 3px rgba(126, 207, 88, 0.24);
    z-index: 4;
    animation: mini-key-pop 420ms cubic-bezier(0.175, 0.885, 0.32, 1.35) 1;
  }

  @keyframes mini-key-pop {
    0% {
      transform: scale(1);
    }
    35% {
      transform: scale(1.1);
    }
    68% {
      transform: scale(0.97);
    }
    100% {
      transform: scale(1);
    }
  }

  .mini-key--reveal:disabled {
    opacity: 1;
    cursor: default;
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -2.5px 0 var(--color-btn-selected-lip);
  }

  .mini-key--miss:disabled {
    opacity: 1;
    cursor: default;
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-border);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.4),
      inset 0 -2.5px 0 var(--color-miss-lip);
    animation: mini-key-wiggle 240ms ease-in-out 1;
  }

  @keyframes mini-key-wiggle {
    0%,
    100% {
      transform: translateX(0);
    }
    25% {
      transform: translateX(-3px);
    }
    75% {
      transform: translateX(3px);
    }
  }

  .mini-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    min-height: 36px;
  }

  /* Mobile Portrait: 1-column compact horizontal rows */
  @media (max-width: 640px) {
    .hero-showcase {
      gap: 12px;
    }

    .showcase-head__title {
      font-size: 18px;
    }

    .showcase-head__sub {
      font-size: 13px;
    }

    .cards-grid {
      grid-template-columns: 1fr;
      gap: 10px;
    }

    .course-card {
      flex-direction: row;
      align-items: center;
      gap: 12px;
      padding: 13px 14px;
    }

    .card-head {
      width: auto;
    }

    .card-art,
    .card-footer-slot {
      display: none;
    }

    .mobile-inline-soon {
      display: inline-flex;
    }

    .mobile-end-slot {
      display: inline-flex;
    }

    .mini-stage {
      grid-template-columns: 1fr;
      gap: 14px;
    }

    .mini-frame {
      min-height: 164px;
      padding: 14px;
    }

    .mini-prompt {
      font-size: 18px;
    }

    .mini-key {
      height: 48px;
      font-size: 19px;
    }
  }

  /* Mobile Landscape: keep 3-column compact grid legible without clipping */
  @media (max-height: 480px) and (min-width: 560px) {
    .hero-showcase {
      gap: 10px;
    }

    .showcase-head__title {
      font-size: 16px;
    }

    .showcase-head__sub {
      font-size: 12px;
    }

    .cards-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }

    .course-card {
      flex-direction: column;
      align-items: stretch;
      padding: 10px 12px;
      gap: 7px;
      border-radius: var(--radius-md);
    }

    .card-head {
      width: 100%;
    }

    .card-icon {
      width: 28px;
      height: 28px;
      border-radius: 8px;
    }

    .card-art {
      display: flex;
      min-height: 64px;
      padding: 6px;
    }

    .card-title {
      font-size: 14px;
    }

    .card-desc {
      font-size: 11px;
      line-height: 1.3;
    }

    .card-footer-slot {
      display: flex;
      min-height: 20px;
    }

    .mobile-inline-soon,
    .mobile-end-slot {
      display: none;
    }

    .mini-play {
      gap: 10px;
    }

    .mini-stage {
      grid-template-columns: 1.15fr 0.85fr;
      gap: 14px;
    }

    .mini-frame {
      min-height: 160px;
      padding: 10px;
    }

    .mini-prompt {
      font-size: 16px;
    }

    .mini-key {
      height: 42px;
      font-size: 17px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .course-card,
    .card-icon,
    .card-sheen,
    .cta-inline__arrow,
    .mini-veil,
    .mini-key {
      transition: none;
    }

    .course-card:hover,
    .course-card:hover .card-icon,
    .course-card--live:hover .cta-inline__arrow,
    .mini-key:active:not(:disabled) {
      transform: none;
    }

    .course-card.is-animating *,
    .sub-piece--cheer,
    .mini-key--correct:disabled,
    .mini-key--miss:disabled {
      animation: none;
    }
  }
</style>
