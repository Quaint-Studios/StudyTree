<script lang="ts">
  import { resolve } from '$app/paths';
  import { Mail, Play } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import QrShareCard from '#lib/components/molecules/QrShareCard.svelte';
  import {
    TRY_CONTACT_EMAIL,
    TRY_MAILTO_HREF,
    TRY_OBSERVATION_PROMPTS,
    TRY_PAGE_URL,
    TRY_VOICEMAIL_DISPLAY,
    TRY_VOICEMAIL_NOTE,
  } from '#lib/domain/playtest/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
</script>

<SeoHead
  title="Parent Playtest | StudyTree"
  description="Unlisted parent playtest invitation and observation guide for StudyTree Stage 1 Mathematics."
  path="/try"
  robots="noindex, nofollow, noarchive, nosnippet"
  image={OG_IMAGES.general}
/>

<article class="try-page" aria-labelledby="try-heading">
  <section class="hero-card">
    <div class="hero-copy">
      <h1 id="try-heading">Try StudyTree &amp; share honest parent feedback</h1>
      <p>
        StudyTree is a free, ad-free, open-source learning platform built from cognitive science.
        Instead of spending money on online ads, I am putting a small research budget directly into
        the hands of real parents who take ~15 minutes to test our first lesson honestly.
      </p>
      <div class="hero-actions no-print">
        <Button
          variant="primary"
          size="md"
          href={resolve('/learn/math/[course]/[lesson]/practice', {
            course: 'subitizing',
            lesson: 'flash-and-five-frames',
          })}
        >
          <Play size={15} strokeWidth={2.2} aria-hidden="true" />
          <span>Try Stage 1 Subitizing (No Account Needed)</span>
        </Button>
        <Button variant="outline" size="md" href={TRY_MAILTO_HREF}>
          <Mail size={15} strokeWidth={2} aria-hidden="true" />
          <span>Email Kris to Participate</span>
        </Button>
      </div>
    </div>

    <QrShareCard url={TRY_PAGE_URL} displayUrl="studytree.org/try" />
  </section>

  <section class="info-grid" aria-label="How this parent playtest works">
    <div class="info-card">
      <h2>1. Rolling 30-day rounds</h2>
      <p>
        Instead of running digital ads, I budget <strong>$500 to $1,000 per round</strong> directly
        for real parents (targeting <strong>~$35 per family</strong> across 10+ parents).
      </p>
      <p>
        When a mutual contact helps gather a group of 10+ families, up to $1,000 is allocated for
        that round, followed by a <strong>30-day pause</strong> before opening the next group.
      </p>
    </div>

    <div class="info-card">
      <h2>2. Two ways parents can evaluate</h2>
      <ul>
        <li>
          <strong>Parents of ages 3 to 7 (live co-play):</strong> Sit beside your child for ~15 minutes
          on Stage 1 Subitizing (try both Quick Flash and Steady view) without coaching them first.
        </li>
        <li>
          <strong>Parents of older kids &amp; teens:</strong> Try the lesson yourself imagining your
          child at that age, and tell me what exact topic or grade would help your child most in the
          next
          <strong>1 to 2 months</strong>.
        </li>
      </ul>
    </div>

    <div class="info-card">
      <h2>3. Volunteer ($0) or flexible ~$35 thank-you</h2>
      <p>
        You are welcome to participate purely for the love of the idea (<strong>$0</strong>), or
        accept the <strong>~$35 thank-you</strong> for genuine, thoughtful feedback.
      </p>
      <p>
        Payouts are never automated. I send cash in person, or via PayPal, Cash App, or whatever
        method you prefer as long as I do not have to sign up for a new app. If routed through the
        mutual friend who invited you, that friend will visually acknowledge and confirm the
        transfer to you.
      </p>
    </div>

    <div class="info-card">
      <h2>4. How to join &amp; privacy</h2>
      <p>
        To participate and be tracked for the current round, email me directly or let the mutual
        contact who shared this page know before you start.
      </p>
      <p>
        Stage 1 guest practice runs strictly in browser memory by default with zero ads, zero
        analytics on child lessons, and zero account required. Read our full
        <a class="inline-link" href={resolve('/privacy')}>Privacy Policy</a>.
      </p>
    </div>
  </section>

  <section class="checklist-card" aria-labelledby="notice-heading">
    <div class="checklist-head">
      <h2 id="notice-heading">What to notice (honest friction helps most)</h2>
      <p>Critical confusion points are far more valuable than polite compliments.</p>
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
    <div>
      <h2 id="contact-heading">Ready to try it or share your notes?</h2>
      <p>
        Send a quick note before or after trying Subitizing so I can count you in the current round
        and follow up on what your family noticed.
      </p>
      <p class="voicemail-note">
        Optional voicemail fallback:
        <a class="inline-link" href="tel:+18137733339">{TRY_VOICEMAIL_DISPLAY}</a>.
        {TRY_VOICEMAIL_NOTE}
      </p>
    </div>
    <div class="contact-card__actions no-print">
      <Button variant="primary" size="md" href={TRY_MAILTO_HREF}>
        <Mail size={15} strokeWidth={2} aria-hidden="true" />
        <span>Email {TRY_CONTACT_EMAIL}</span>
      </Button>
    </div>
  </section>
</article>

<style>
  .try-page {
    width: 100%;
    max-width: 880px;
    margin: 0 auto;
    padding: 8px 0 40px;
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }

  .hero-card {
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-xl);
    padding: 28px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 228px;
    gap: 28px;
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

  .hero-copy p {
    font-size: 15.5px;
    line-height: 1.6;
    color: var(--color-text-secondary);
    margin-top: 12px;
    max-width: 54ch;
  }

  .hero-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 18px;
  }

  .info-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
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

  .info-card p,
  .info-card li {
    font-size: 14.5px;
    color: var(--color-text-secondary);
    line-height: 1.55;
  }

  .info-card ul {
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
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
    padding: 22px 24px;
    display: flex;
    flex-direction: column;
    gap: 14px;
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
    font-size: 20px;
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
    padding: 13px 0;
    border-top: 1px solid var(--color-border-subtle);
    display: grid;
    grid-template-columns: 28px 1fr;
    gap: 10px;
    align-items: start;
  }

  .checklist-num {
    width: 24px;
    height: 24px;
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
    padding: 22px 24px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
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
    max-width: 54ch;
    line-height: 1.55;
  }

  .voicemail-note {
    font-size: 13px;
    margin-top: 8px;
  }

  .contact-card > div {
    min-width: 0;
  }

  .contact-card__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    align-items: center;
  }

  @media (max-width: 720px) {
    .hero-card {
      grid-template-columns: minmax(0, 1fr);
      padding: 18px;
      gap: 18px;
    }

    .info-grid {
      grid-template-columns: 1fr;
    }

    .info-card,
    .checklist-card,
    .contact-card {
      padding: 18px;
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
      padding: 10px 14px;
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

    .hero-copy h1 {
      font-size: 17px !important;
      line-height: 1.18 !important;
    }

    .hero-copy p {
      font-size: 10px !important;
      line-height: 1.4 !important;
      margin-top: 5px !important;
      max-width: none !important;
    }

    .info-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 8px !important;
    }

    .info-card,
    .checklist-card,
    .contact-card {
      padding: 9px 11px !important;
      gap: 5px !important;
      border-radius: 8px !important;
    }

    .info-card h2,
    .checklist-head h2,
    .contact-card h2 {
      font-size: 12px !important;
    }

    .info-card p,
    .info-card li,
    .checklist-head p,
    .checklist-item__title,
    .checklist-item__body,
    .contact-card p {
      font-size: 9.5px !important;
      line-height: 1.35 !important;
    }

    .info-card ul {
      gap: 4px !important;
    }

    .checklist-item {
      padding: 4px 0 !important;
      grid-template-columns: 20px 1fr !important;
      gap: 6px !important;
    }

    .checklist-num {
      width: 17px !important;
      height: 17px !important;
      font-size: 9px !important;
    }

    .contact-card p {
      max-width: none !important;
      margin-top: 2px !important;
    }

    .contact-card .voicemail-note {
      font-size: 9px !important;
      margin-top: 4px !important;
    }
  }
</style>
