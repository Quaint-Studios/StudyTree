<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { Check, Copy, Mail, Play } from '@lucide/svelte';
  import { themeState } from '#lib/client/theme.svelte.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import QrShareCard from '#lib/components/molecules/QrShareCard.svelte';
  import PressMediaFallback from '#lib/components/organisms/press/PressMediaFallback.svelte';
  import TryFeedbackModal from '#lib/components/organisms/try/TryFeedbackModal.svelte';
  import {
    TRY_CONTACT_EMAIL,
    TRY_OBSERVATION_PROMPTS,
    TRY_PAGE_URL,
    TRY_PREVIEW_CARDS,
    TRY_VOICEMAIL_DISPLAY,
    TRY_VOICEMAIL_NOTE,
    TRY_VOICEMAIL_TEL_HREF,
  } from '#lib/domain/playtest/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';

  type NavigatorWithConnection = Navigator & {
    readonly connection?: {
      readonly saveData?: boolean;
    };
  };

  const COPY_FEEDBACK_MS = 1800;

  const rawId = $props.id();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const practiceHref = `${resolve('/learn/math/[course]/[lesson]/practice', {
    course: 'subitizing',
    lesson: 'flash-and-five-frames',
  })}?from=try`;
  const mathRoadmapHref = resolve('/learn/math');
  const signupHref = resolve('/signup');
  const loginHref = resolve('/login');
  const privacyHref = resolve('/privacy');

  let feedbackModalOpen = $state(false);
  let returnedFromLesson = $state(false);
  let saveDataEnabled = $state(false);
  let userRequestedPreviews = $state(false);
  let failedPreviews = $state<Record<string, boolean>>({});
  let stepThreeCard: HTMLDivElement | null = null;

  let emailCopied = $state(false);
  let emailLiveAnnouncement = $state('');
  let emailCopyTimerId: ReturnType<typeof setTimeout> | null = null;
  let returnFocusTimerId: ReturnType<typeof setTimeout> | null = null;
  let returnFocusRafId: number | null = null;

  const previewFallbackTheme = $derived<'light' | 'dark'>(
    themeState.resolved === 'dark' ? 'dark' : 'light',
  );
  const deferPreviewsForSaveData = $derived(saveDataEnabled && !userRequestedPreviews);

  function openFeedbackModal() {
    feedbackModalOpen = true;
  }

  function closeFeedbackModal() {
    feedbackModalOpen = false;
  }

  function clearEmailCopyTimer() {
    if (emailCopyTimerId !== null) {
      clearTimeout(emailCopyTimerId);
      emailCopyTimerId = null;
    }
  }

  function clearReturnFocusSchedule() {
    if (returnFocusTimerId !== null) {
      clearTimeout(returnFocusTimerId);
      returnFocusTimerId = null;
    }
    if (returnFocusRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(returnFocusRafId);
      returnFocusRafId = null;
    }
  }

  function fallbackCopyText(text: string): boolean {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let succeeded: boolean;
    try {
      succeeded = document.execCommand('copy');
    } catch {
      succeeded = false;
    }
    document.body.removeChild(textarea);
    return succeeded;
  }

  async function handleCopyEmail() {
    let succeeded: boolean;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(TRY_CONTACT_EMAIL);
        succeeded = true;
      } else {
        succeeded = fallbackCopyText(TRY_CONTACT_EMAIL);
      }
    } catch {
      succeeded = fallbackCopyText(TRY_CONTACT_EMAIL);
    }

    if (!succeeded) {
      emailLiveAnnouncement = `Could not copy automatically. Email address is ${TRY_CONTACT_EMAIL}.`;
      return;
    }

    clearEmailCopyTimer();
    emailCopied = true;
    emailLiveAnnouncement = `Copied ${TRY_CONTACT_EMAIL} to clipboard.`;
    emailCopyTimerId = setTimeout(() => {
      emailCopied = false;
      emailCopyTimerId = null;
    }, COPY_FEEDBACK_MS);
  }

  function markPreviewFailed(id: string) {
    failedPreviews[id] = true;
  }

  function watchPreviewImage(
    container: HTMLElement,
    params: { readonly active: boolean; readonly onError: () => void },
  ) {
    let currentOnError = params.onError;
    let boundImg: HTMLImageElement | null = null;

    const listener = () => {
      currentOnError();
    };

    const detach = () => {
      if (boundImg) {
        boundImg.removeEventListener('error', listener);
        boundImg = null;
      }
    };

    const sync = (active: boolean) => {
      if (!active) {
        detach();
        return;
      }
      const nextImg = container.querySelector('img');
      if (nextImg === boundImg) {
        return;
      }
      detach();
      if (!nextImg) {
        return;
      }
      boundImg = nextImg;
      boundImg.addEventListener('error', listener);
      if (
        boundImg.complete &&
        boundImg.naturalWidth === 0 &&
        Boolean(boundImg.currentSrc || boundImg.getAttribute('src'))
      ) {
        currentOnError();
      }
    };

    sync(params.active);

    return {
      update(nextParams: { readonly active: boolean; readonly onError: () => void }) {
        currentOnError = nextParams.onError;
        sync(nextParams.active);
      },
      destroy() {
        detach();
      },
    };
  }

  afterNavigate(() => {
    clearReturnFocusSchedule();

    const params = new URLSearchParams(window.location.search);
    if (params.get('returned') !== '1') {
      returnedFromLesson = false;
      return;
    }

    returnedFromLesson = true;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const bringStepThreeIntoView = () => {
      if (!stepThreeCard) {
        return;
      }
      if (typeof stepThreeCard.scrollIntoView === 'function') {
        stepThreeCard.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
      if (typeof stepThreeCard.focus === 'function') {
        stepThreeCard.focus({ preventScroll: true });
      }
    };

    // Run after SvelteKit finishes post-navigation scroll restoration so Step 3 stays in view.
    returnFocusTimerId = setTimeout(() => {
      returnFocusTimerId = null;
      if (typeof requestAnimationFrame === 'function') {
        returnFocusRafId = requestAnimationFrame(() => {
          returnFocusRafId = null;
          bringStepThreeIntoView();
        });
      } else {
        bringStepThreeIntoView();
      }
    }, 60);
  });

  $effect(() => {
    if (typeof navigator !== 'undefined') {
      const connection = (navigator as NavigatorWithConnection).connection;
      if (connection?.saveData === true) {
        saveDataEnabled = true;
      }
    }

    return () => {
      clearEmailCopyTimer();
      clearReturnFocusSchedule();
    };
  });
</script>

<SeoHead
  title="Parent Guide | StudyTree"
  description="Unlisted parent invitation and feedback guide for StudyTree Stage 1 Mathematics."
  path="/try"
  robots="noindex, nofollow, noarchive, nosnippet"
  image={OG_IMAGES.general}
/>

<article class="try-page" aria-labelledby="try-heading">
  <span class="sr-only" role="status" aria-live="polite">{emailLiveAnnouncement}</span>

  <section class="hero-card">
    <div class="hero-copy">
      <h1 id="try-heading">Try StudyTree &amp; share honest parent feedback</h1>
      <p class="hero-lead">
        StudyTree is a free, ad-free learning site. Instead of paying for online ads, I put a small
        research budget directly into the hands of real parents who spend ~10&ndash;15 minutes
        testing our first math lesson honestly.
      </p>

      <div class="hero-pills">
        <span class="pill pill--brand">Free &bull; No account needed</span>
        <span class="pill">5&ndash;15 min</span>
        <span class="pill">Volunteer ($0) or ~$35 thank-you</span>
        <span class="pill">Phone or computer</span>
      </div>

      <div class="hero-actions no-print">
        <Button variant="primary" size="md" href={practiceHref}>
          <Play size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>Start 5-Min Lesson</span>
        </Button>
        <Button variant="outline" size="md" href={mathRoadmapHref}>
          <span>See All 77 Math Courses</span>
        </Button>
      </div>

      <p class="hero-helper">
        <strong>Ages 3&ndash;7:</strong> try our quick dot-counting game (no login required).
        <strong>Older kids:</strong> try a quick round, then browse upcoming grades.
      </p>
    </div>

    <div class="hero-qr">
      <QrShareCard url={TRY_PAGE_URL} displayUrl="studytree.org/try" />
    </div>
  </section>

  <section class="section-card preview-section no-print" aria-labelledby="preview-heading">
    <div class="preview-head">
      <div>
        <h2 id="preview-heading">A quick peek inside StudyTree</h2>
        <p class="section-lead">See what StudyTree looks like before you dive in.</p>
      </div>
      {#if deferPreviewsForSaveData}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onclick={() => {
            userRequestedPreviews = true;
          }}
        >
          Load preview images
        </Button>
      {/if}
    </div>

    <div class="preview-grid">
      {#each TRY_PREVIEW_CARDS as card (card.id)}
        {@const showFallback = deferPreviewsForSaveData || Boolean(failedPreviews[card.id])}
        <figure class="preview-tile">
          <div
            class="preview-tile__frame"
            use:watchPreviewImage={{
              active: !showFallback,
              onError: () => markPreviewFailed(card.id),
            }}
          >
            {#if !showFallback}
              <img
                class="preview-tile__img"
                src={card.url}
                alt={card.altText}
                width={card.width}
                height={card.height}
                loading="lazy"
                decoding="async"
              />
            {:else}
              <PressMediaFallback
                kind={card.previewKind}
                prefix="{safeId}-{card.id}"
                theme={previewFallbackTheme}
              />
            {/if}
          </div>
          <figcaption class="preview-tile__meta">
            <h3>{card.title}</h3>
            <p>{card.description}</p>
          </figcaption>
        </figure>
      {/each}
    </div>
  </section>

  <section class="section-card" aria-labelledby="steps-heading">
    <h2 id="steps-heading">How to participate in 3 simple steps</h2>
    <p class="section-lead">
      Zero pressure and zero apps to download &mdash; go at your family&rsquo;s own pace.
    </p>

    <div class="steps-grid">
      <div class="step-card">
        <div class="step-card__body">
          <div class="step-head">
            <span class="step-num" aria-hidden="true">1</span>
            <h3>Try the math game</h3>
          </div>
          <p>
            Play 8 short dot rounds (~5 min). When you finish, tap
            <strong>Back to Parent Guide</strong> to return here.
          </p>
        </div>
        <div class="step-links no-print">
          <Button variant="primary" size="sm" href={practiceHref}>Start 5-Min Lesson</Button>
        </div>
      </div>

      <div class="step-card">
        <div class="step-card__body">
          <div class="step-head">
            <span class="step-num" aria-hidden="true">2</span>
            <h3>Optional: try an account</h3>
          </div>
          <p>
            Want to test saving progress or Parent &amp; Child profiles? You can create a free
            account anytime &mdash; never required.
          </p>
        </div>
        <div class="step-links no-print">
          <Button variant="outline" size="sm" href={signupHref}>Create Free Account</Button>
          <!-- eslint-disable svelte/no-navigation-without-resolve -->
          <a class="inline-link" href={loginHref}>Sign In</a>
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
        </div>
      </div>

      <div
        id="step-send-notes"
        class="step-card"
        class:step-card--returned={returnedFromLesson}
        tabindex="-1"
        aria-labelledby="step-send-notes-heading"
        bind:this={stepThreeCard}
      >
        <div class="step-card__body">
          <div class="step-head">
            <span class="step-num" aria-hidden="true">3</span>
            <h3 id="step-send-notes-heading">Send Kris your notes</h3>
          </div>
          <p>
            Tell me what felt smooth or confusing so I can count you in this round ($0 volunteer or
            ~$35 thank-you).
          </p>
        </div>
        <div class="step-links no-print">
          <Button type="button" variant="primary" size="sm" onclick={openFeedbackModal}>
            Send Notes to Kris
          </Button>
        </div>
      </div>
    </div>
  </section>

  <section class="info-grid" aria-label="How this parent playtest works">
    <div class="info-card">
      <h2>Two ways parents can help</h2>
      <p>
        <strong>Ages 3 to 7 (try it together):</strong> Sit beside your child for ~10&ndash;15 minutes
        on the quick-dot lesson (try both Quick Flash and Steady view) without coaching them first.
      </p>
      <p>
        <strong>Older kids &amp; teens:</strong> Try a quick round to feel the style, then
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a class="inline-link" href={mathRoadmapHref}>browse all 77 math courses</a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
        and tell me which exact topic or grade would help your child in the next 1&ndash;2 months.
      </p>
    </div>

    <div class="info-card">
      <h2>How rounds, thank-you &amp; privacy work</h2>
      <p>
        <strong>Rolling 30-day rounds:</strong> $500&ndash;$1,000 per group (targeting ~$35 per
        family across 10+ parents), or participate purely as a <strong>$0 volunteer</strong>.
      </p>
      <p>
        <strong>No new apps &amp; zero child tracking:</strong> Cash in person, PayPal, Cash App, or
        whatever you prefer. Practice without an account stays only on your screen while you play
        &mdash; nothing is saved or tracked on child lessons, and there are zero ads (<!-- eslint-disable svelte/no-navigation-without-resolve --><a
          class="inline-link"
          href={privacyHref}
        >
          Privacy Policy
        </a><!-- eslint-enable svelte/no-navigation-without-resolve -->).
      </p>
    </div>
  </section>

  <section class="checklist-card" aria-labelledby="notice-heading">
    <div class="checklist-head">
      <h2 id="notice-heading">5 quick things to notice (what felt confusing helps most)</h2>
      <p>Confusion points help us far more than polite compliments.</p>
    </div>
    <ol class="checklist-list">
      {#each TRY_OBSERVATION_PROMPTS as prompt, index (prompt.id)}
        <li class="checklist-item">
          <span class="checklist-num" aria-hidden="true">{index + 1}</span>
          <div>
            <div class="checklist-item__title">{prompt.title}</div>
            <p class="checklist-item__body">{prompt.detail}</p>
          </div>
        </li>
      {/each}
    </ol>
  </section>

  <section class="contact-card" aria-labelledby="contact-heading">
    <div class="contact-card__copy">
      <h2 id="contact-heading">Ready to share your notes?</h2>
      <p>
        Tap Send Notes to Kris (works with Gmail, Yahoo, or any email app), email me directly, or
        tell the friend who invited you.
      </p>
      <div class="email-chip">
        <span class="email-chip__address">{TRY_CONTACT_EMAIL}</span>
        <Button
          type="button"
          variant="outline"
          size="xs"
          class="no-print"
          onclick={() => void handleCopyEmail()}
        >
          {#if emailCopied}
            <Check size={13} strokeWidth={2.2} aria-hidden="true" />
            <span>Copied!</span>
          {:else}
            <Copy size={13} strokeWidth={2} aria-hidden="true" />
            <span>Copy email</span>
          {/if}
        </Button>
      </div>
      <p class="voicemail-note">
        Optional voicemail:
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a class="inline-link" href={TRY_VOICEMAIL_TEL_HREF}>{TRY_VOICEMAIL_DISPLAY}</a>.
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
        {TRY_VOICEMAIL_NOTE}
      </p>
    </div>
    <div class="contact-card__actions no-print">
      <Button type="button" variant="primary" size="md" onclick={openFeedbackModal}>
        <Mail size={15} strokeWidth={2} aria-hidden="true" />
        <span>Send Notes to Kris</span>
      </Button>
    </div>
  </section>

  <section class="section-card mobile-qr-card no-print" aria-labelledby="share-heading">
    <h2 id="share-heading">Share with another parent</h2>
    <p class="section-lead">
      Know another family who might want to try StudyTree? Share this link or QR code.
    </p>
    <div class="mobile-qr-card__wrap">
      <QrShareCard url={TRY_PAGE_URL} displayUrl="studytree.org/try" />
    </div>
  </section>
</article>

<TryFeedbackModal open={feedbackModalOpen} onclose={closeFeedbackModal} />

<style>
  .try-page {
    width: 100%;
    max-width: 900px;
    margin: 0 auto;
    padding: 8px 0 40px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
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

  /* Scoped preview tokens so PressMediaFallback renders faithfully in Light and Dark themes */
  .try-page :global(.asset-light),
  .try-page :global(.asset-dark) {
    --manip-c-top: #ffd24c;
    --manip-c-lip: #c7880a;
    --manip-c-rim: #cc8b0c;
  }

  .try-page :global(.asset-light) {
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
    --skc-out-bg: #ffffff;
    --skc-out-bd: #cfd6e2;
    --skc-out-lip: #e2e7f0;
    --skc-out-sheen: rgba(255, 255, 255, 0.96);
    color: #1f1e1b;
  }

  .try-page :global(.asset-dark) {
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
    --skc-out-bg: #1e222b;
    --skc-out-bd: #434c61;
    --skc-out-lip: #3d4659;
    --skc-out-sheen: rgba(255, 255, 255, 0.08);
    color: #f5f4f0;
  }

  .hero-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
    padding: 26px 28px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 228px;
    gap: 24px;
    align-items: center;
    box-shadow: var(--shadow-sm);
  }

  .hero-copy {
    min-width: 0;
  }

  .hero-copy h1 {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.15;
    color: var(--color-text);
  }

  .hero-lead {
    font-size: 15px;
    line-height: 1.58;
    color: var(--color-text-secondary);
    margin-top: 10px;
    max-width: 56ch;
  }

  .hero-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 14px;
  }

  .pill {
    display: inline-flex;
    align-items: center;
    padding: 4px 10px;
    border-radius: var(--radius-full);
    background: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text);
  }

  .pill--brand {
    background: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 16px;
  }

  .hero-helper {
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
    margin-top: 10px;
  }

  .hero-helper strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .hero-qr {
    min-width: 0;
  }

  .section-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }

  .section-card h2 {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .section-lead {
    font-size: 14px;
    line-height: 1.5;
    color: var(--color-text-secondary);
    margin-top: 4px;
  }

  .steps-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }

  .step-card {
    background: var(--color-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 15px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
    scroll-margin-top: 84px;
  }

  .step-card--returned {
    background: var(--color-brand-subtle);
    border-width: 2px;
    border-color: var(--color-brand-border);
    padding: 14px;
    box-shadow:
      0 0 0 4px var(--color-focus-ring),
      0 10px 24px -8px rgba(85, 163, 51, 0.36);
    animation: try-step-return-pulse 1.5s ease-out 1;
  }

  .step-card--returned .step-num {
    background: var(--color-brand);
    border-color: var(--color-brand-border);
    color: var(--color-brand-fg);
  }

  @keyframes try-step-return-pulse {
    0% {
      box-shadow:
        0 0 0 0 rgba(126, 207, 88, 0.65),
        0 12px 28px -6px rgba(85, 163, 51, 0.45);
    }
    30% {
      box-shadow:
        0 0 0 11px rgba(126, 207, 88, 0.35),
        0 12px 28px -6px rgba(85, 163, 51, 0.48);
    }
    55% {
      box-shadow:
        0 0 0 5px rgba(126, 207, 88, 0.48),
        0 10px 24px -8px rgba(85, 163, 51, 0.4);
    }
    78% {
      box-shadow:
        0 0 0 9px rgba(126, 207, 88, 0.28),
        0 10px 24px -8px rgba(85, 163, 51, 0.38);
    }
    100% {
      box-shadow:
        0 0 0 4px var(--color-focus-ring),
        0 10px 24px -8px rgba(85, 163, 51, 0.36);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .step-card--returned {
      animation: none;
    }
  }

  .step-card:focus,
  .step-card:focus-visible {
    outline: none;
  }

  .step-card__body p {
    font-size: 14px;
    line-height: 1.5;
    color: var(--color-text-secondary);
    margin-top: 8px;
  }

  .step-card__body strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .step-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .step-head h3 {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .step-num,
  .checklist-num {
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 12.5px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .step-links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .preview-head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .preview-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }

  .preview-tile {
    margin: 0;
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    overflow: hidden;
    background: var(--color-surface);
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .preview-tile__frame {
    aspect-ratio: 16 / 10;
    width: 100%;
    background: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border);
    overflow: hidden;
    display: flex;
  }

  .preview-tile__img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  .preview-tile__meta {
    padding: 10px 12px 12px;
  }

  .preview-tile__meta h3 {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .preview-tile__meta p {
    font-size: 13px;
    line-height: 1.45;
    color: var(--color-text-secondary);
    margin-top: 4px;
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  .info-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }

  .info-card h2 {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .info-card p {
    font-size: 14.5px;
    color: var(--color-text-secondary);
    line-height: 1.55;
  }

  .info-card strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .inline-link {
    color: var(--color-brand-subtle-fg);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .inline-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  .checklist-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .checklist-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .checklist-head h2 {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    color: var(--color-text);
  }

  .checklist-head p {
    font-size: 14px;
    color: var(--color-text-secondary);
  }

  .checklist-list {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .checklist-item {
    padding: 12px 0;
    border-top: 1px solid var(--color-border-subtle);
    display: grid;
    grid-template-columns: 28px 1fr;
    gap: 10px;
    align-items: start;
  }

  .checklist-num {
    width: 24px;
    height: 24px;
    margin-top: 1px;
  }

  .checklist-item__title {
    font-size: 14.5px;
    font-weight: 700;
    color: var(--color-text);
  }

  .checklist-item__body {
    font-size: 14px;
    color: var(--color-text-secondary);
    margin-top: 2px;
    line-height: 1.5;
  }

  .contact-card {
    background: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    border-radius: var(--radius-lg);
    padding: 20px 22px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .contact-card__copy {
    min-width: 0;
  }

  .contact-card h2 {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    color: var(--color-text);
  }

  .contact-card p {
    font-size: 14px;
    color: var(--color-text-secondary);
    margin-top: 4px;
    max-width: 56ch;
    line-height: 1.55;
  }

  .email-chip {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    padding: 6px 8px 6px 12px;
    margin-top: 10px;
    max-width: 100%;
  }

  .email-chip__address {
    font-family: var(--font-mono);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
    user-select: all;
    overflow-wrap: anywhere;
  }

  .voicemail-note {
    font-size: 13px;
    margin-top: 10px;
  }

  .contact-card__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  .mobile-qr-card {
    display: none;
  }

  .mobile-qr-card__wrap {
    margin-top: 2px;
  }

  @media (max-width: 720px) {
    .hero-card {
      grid-template-columns: minmax(0, 1fr);
      padding: 18px;
      gap: 16px;
    }

    .hero-copy h1 {
      font-size: 24px;
    }

    .hero-qr {
      display: none;
    }

    .steps-grid,
    .preview-grid,
    .info-grid {
      grid-template-columns: minmax(0, 1fr);
    }

    .section-card,
    .info-card,
    .checklist-card,
    .contact-card {
      padding: 18px;
    }

    .mobile-qr-card {
      display: flex;
    }
  }

  @media (max-width: 520px) {
    .contact-card__actions {
      width: 100%;
    }

    .hero-actions :global(.btn),
    .contact-card__actions :global(.btn) {
      width: 100%;
      max-width: 100%;
      white-space: normal;
      text-align: center;
      height: auto;
      min-height: 44px;
      padding: 10px 14px 12px;
      line-height: 1.3;
    }

    .hero-actions :global(.btn svg),
    .contact-card__actions :global(.btn svg) {
      flex-shrink: 0;
    }
  }

  @media print {
    @page {
      size: letter portrait;
      margin: 0.45in;
    }

    :global(html),
    :global(body),
    :global(.app-shell),
    :global(.main-content) {
      display: block !important;
      min-height: 0 !important;
      height: auto !important;
      padding: 0 !important;
      margin: 0 !important;
      background: #ffffff !important;
      overflow: visible !important;
    }

    :global(.st-nav),
    :global(.st-footer),
    :global(.drawer),
    :global(.drawer-backdrop),
    .no-print {
      display: none !important;
    }

    .try-page {
      max-width: 100%;
      padding: 0;
      gap: 8px;
    }

    .hero-card,
    .section-card,
    .info-card,
    .checklist-card,
    .contact-card {
      box-shadow: none !important;
      background: #ffffff !important;
      border-color: #d6d1c7 !important;
      break-inside: avoid;
    }

    .hero-card {
      grid-template-columns: minmax(0, 1fr) 144px !important;
      gap: 14px !important;
      padding: 10px 12px !important;
      align-items: center !important;
    }

    .hero-qr {
      display: block !important;
    }

    .hero-copy h1 {
      font-size: 16.5px !important;
      line-height: 1.18 !important;
    }

    .hero-lead,
    .hero-helper {
      font-size: 9.5px !important;
      line-height: 1.38 !important;
      margin-top: 4px !important;
      max-width: none !important;
    }

    .hero-pills {
      margin-top: 6px !important;
      gap: 4px !important;
    }

    .pill {
      font-size: 8.5px !important;
      padding: 2px 7px !important;
      background: #ffffff !important;
      border-color: #d6d1c7 !important;
      color: #1f1e1b !important;
    }

    .steps-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
      gap: 6px !important;
    }

    .step-card {
      padding: 7px 9px !important;
      gap: 4px !important;
      background: #ffffff !important;
      border-width: 1px !important;
      border-color: #d6d1c7 !important;
      box-shadow: none !important;
      animation: none !important;
    }

    .step-head h3 {
      font-size: 10px !important;
    }

    .step-card__body p {
      font-size: 8.5px !important;
      line-height: 1.32 !important;
      margin-top: 4px !important;
    }

    .info-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 8px !important;
    }

    .section-card,
    .info-card,
    .checklist-card,
    .contact-card {
      padding: 8px 11px !important;
      gap: 5px !important;
      border-radius: 8px !important;
    }

    .section-card h2,
    .info-card h2,
    .checklist-head h2,
    .contact-card h2 {
      font-size: 11.5px !important;
    }

    .section-lead,
    .info-card p,
    .checklist-head p,
    .checklist-item__title,
    .checklist-item__body,
    .contact-card p {
      font-size: 9px !important;
      line-height: 1.34 !important;
    }

    .checklist-item {
      padding: 4px 0 !important;
      grid-template-columns: 20px 1fr !important;
      gap: 6px !important;
    }

    .step-num,
    .checklist-num {
      width: 17px !important;
      height: 17px !important;
      font-size: 8.5px !important;
    }

    .email-chip {
      margin-top: 4px !important;
      padding: 2px 6px !important;
      border-color: #d6d1c7 !important;
    }

    .email-chip__address {
      font-size: 9.5px !important;
    }

    .contact-card p {
      max-width: none !important;
      margin-top: 2px !important;
    }

    .contact-card .voicemail-note {
      font-size: 8.5px !important;
      margin-top: 4px !important;
    }
  }
</style>
