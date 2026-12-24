<script lang="ts">
  import { page } from '$app/state';
  import {
    DEVELOPMENTAL_STAGES,
    LANDING_FAQS,
    LANDING_PILLARS,
  } from '#lib/domain/curriculum/catalog.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildLandingJsonLd } from '#lib/domain/seo/structured-data.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import FaqCard from '#lib/components/molecules/FaqCard.svelte';
  import PillarCard from '#lib/components/molecules/PillarCard.svelte';
  import StageRow from '#lib/components/molecules/StageRow.svelte';
  import HeroSection from '#lib/components/organisms/HeroSection.svelte';
  import SubjectOverview from '#lib/components/organisms/SubjectOverview.svelte';

  function hasAccountDeletedParam(): boolean {
    try {
      return page.url.searchParams.get('accountDeleted') === '1';
    } catch {
      return false;
    }
  }

  const landingJsonLd = buildLandingJsonLd(LANDING_FAQS);
  let accountDeletedDismissed = $state(false);
  const showAccountDeletedBanner = $derived(!accountDeletedDismissed && hasAccountDeletedParam());
</script>

<SeoHead
  title="StudyTree - Free Interactive STEM, Languages, Music & Art"
  description="Free, open-source interactive lessons from Pre-K to graduate level that fill knowledge gaps with clear prerequisite maps. Zero ads, paywalls, or login."
  path="/"
  robots="index, follow"
  image={OG_IMAGES.general}
  jsonLd={landingJsonLd}
/>

<div class="landing-page">
  <div class="landing-top">
    {#if showAccountDeletedBanner}
      <div class="landing-notice">
        <AlertBanner
          tone="info"
          title="Account deleted"
          message="Your account and saved learning data have been deleted."
          dismissible
          ondismiss={() => {
            accountDeletedDismissed = true;
          }}
        />
      </div>
    {/if}

    <HeroSection />
  </div>

  <section class="l-sec" id="how-it-works" aria-labelledby="how-heading">
    <div class="l-sec__head">
      <h2 class="l-sec__title" id="how-heading">How StudyTree works</h2>
      <p class="l-sec__sub">
        Built around mastery, clear prerequisites, and finding missing steps before moving on.
      </p>
    </div>

    <div class="pillar-grid">
      {#each LANDING_PILLARS as pillar (pillar.id)}
        <PillarCard
          icon={pillar.icon}
          tag={pillar.tag}
          title={pillar.title}
          description={pillar.description}
          highlight={pillar.highlight}
        />
      {/each}
    </div>
  </section>

  <SubjectOverview />

  <section class="l-sec" id="stages" aria-labelledby="stages-heading">
    <div class="l-sec__head l-sec__head--center">
      <h2 class="l-sec__title" id="stages-heading">
        One roadmap from early basics to graduate depth
      </h2>
      <p class="l-sec__sub">
        Six connected developmental stages designed to grow with you over time.
      </p>
    </div>

    <StageRow stages={DEVELOPMENTAL_STAGES} />
  </section>

  <section class="l-sec" id="faq" aria-labelledby="faq-heading">
    <div class="l-sec__head l-sec__head--center">
      <h2 class="l-sec__title" id="faq-heading">Frequently asked questions</h2>
    </div>

    <div class="faq-wrap">
      <FaqCard items={LANDING_FAQS} />
    </div>
  </section>
</div>

<style>
  /* Vertical padding complements the root layout main-content padding to match editorial rhythm. */
  .landing-page {
    width: 100%;
    max-width: 1072px;
    margin: 0 auto;
    padding: var(--space-xl) 0 56px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 88px;
  }

  .landing-top {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 24px;
  }

  .landing-notice {
    width: 100%;
    max-width: 780px;
  }

  .l-sec {
    width: 100%;
    max-width: 1040px;
    display: flex;
    flex-direction: column;
    gap: 28px;
    scroll-margin-top: 88px;
  }

  .l-sec__head {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    max-width: 640px;
  }

  .l-sec__head--center {
    align-items: center;
    text-align: center;
    margin: 0 auto;
  }

  .l-sec__title {
    font-family: var(--font-display);
    font-size: var(--font-size-h2);
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
    text-wrap: balance;
  }

  .l-sec__sub {
    font-size: var(--font-size-base);
    line-height: 1.6;
    color: var(--color-text-secondary);
    max-width: 58ch;
  }

  .pillar-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }

  .faq-wrap {
    width: 100%;
    max-width: 780px;
    margin: 0 auto;
  }

  @media (max-width: 720px) {
    .pillar-grid {
      grid-template-columns: 1fr;
      gap: 14px;
    }
  }

  @media (max-width: 640px) {
    .landing-page {
      padding: var(--space-sm) 0 40px;
      gap: 64px;
    }

    .l-sec {
      gap: 20px;
      scroll-margin-top: 76px;
    }

    .l-sec__title {
      font-size: 1.625rem;
    }

    .l-sec__sub {
      font-size: 0.9375rem;
    }
  }
</style>
