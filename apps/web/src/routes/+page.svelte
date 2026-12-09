<script lang="ts">
  import {
    DEVELOPMENTAL_STAGES,
    LANDING_FAQS,
    LANDING_PILLARS,
  } from '#lib/domain/curriculum/catalog.ts';
  import FaqCard from '#lib/components/molecules/FaqCard.svelte';
  import PillarCard from '#lib/components/molecules/PillarCard.svelte';
  import StageRow from '#lib/components/molecules/StageRow.svelte';
  import HeroSection from '#lib/components/organisms/HeroSection.svelte';
  import SubjectOverview from '#lib/components/organisms/SubjectOverview.svelte';
</script>

<svelte:head>
  <title>StudyTree&trade; - Master STEM, Languages, Music, and Art</title>
  <meta
    name="description"
    content="StudyTree gives structured and interactive learning across all academic fields: from foundational early childhood to graduate depth. Open-source and research-grounded."
  />
  <meta property="og:title" content="StudyTree - Master STEM, Languages, Music, and Art" />
  <meta
    property="og:description"
    content="Free, interactive lessons from early childhood to graduate level, built to help you fill knowledge gaps."
  />
  <meta property="og:url" content="https://studytree.org/" />
</svelte:head>

<div class="landing-page">
  <HeroSection />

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
