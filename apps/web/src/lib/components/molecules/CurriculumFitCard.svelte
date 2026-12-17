<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowRight } from '@lucide/svelte';
  import {
    getMathCourseHref,
    type CurriculumCourseSummary,
    type MathStageNumber,
  } from '#lib/domain/curriculum/math-courses.ts';
  import Button from '#lib/components/atoms/Button.svelte';

  type Props = {
    headingId?: string;
    heading?: string;
    courseTitle: string;
    stageNumber: MathStageNumber;
    prerequisites: readonly CurriculumCourseSummary[];
    dependents: readonly CurriculumCourseSummary[];
    noPrereqsLead?: string;
    noPrereqsBody?: string;
    bridgeNotes?: Readonly<Record<string, string>>;
    footerText: string;
  };

  let {
    headingId = 'fits-heading',
    heading = 'Where this fits in Mathematics',
    courseTitle,
    stageNumber,
    prerequisites,
    dependents,
    noPrereqsLead = 'No prerequisites.',
    noPrereqsBody,
    bridgeNotes,
    footerText,
  }: Props = $props();

  const effectiveNoPrereqsBody = $derived(
    noPrereqsBody ??
      `${courseTitle} is a Stage ${stageNumber} starting point, so learners can begin right here.`,
  );

  function getBridgeNote(dependentId: string, fallback: string): string {
    if (bridgeNotes && Object.hasOwn(bridgeNotes, dependentId)) {
      const note = bridgeNotes[dependentId];
      if (typeof note === 'string' && note.trim().length > 0) {
        return note;
      }
    }
    return fallback;
  }
</script>

<section class="fit-card" aria-labelledby={headingId}>
  <div class="fit-card__head">
    <h2 class="fit-card__title" id={headingId}>{heading}</h2>
  </div>

  <ol class="fits-list">
    <li class="fits-row">
      <span class="fits-row__label">Before this</span>
      <div class="fits-row__content">
        {#if prerequisites.length === 0}
          <p class="fits-row__note">
            <strong>{noPrereqsLead}</strong>
            {effectiveNoPrereqsBody}
          </p>
        {:else}
          <ul class="fits-sublist">
            {#each prerequisites as prereq (prereq.id)}
              <li class="fits-subitem">
                <div class="fits-subitem__left">
                  <a
                    href={resolve(getMathCourseHref(prereq.slug) as '/')}
                    class="fits-subitem__title fits-subitem__title--link"
                  >
                    {prereq.num}. {prereq.title}
                  </a>
                  <span class="fits-subitem__why">{prereq.description}</span>
                </div>
                <span class="fits-subitem__meta">
                  Stage {prereq.stageNumber} &middot; {prereq.status === 'ready'
                    ? 'Live'
                    : 'Planned'}
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </li>

    <li class="fits-row">
      <span class="fits-row__label">Builds toward</span>
      <div class="fits-row__content">
        {#if dependents.length === 0}
          <p class="fits-row__note">
            Advanced destination in Stage {stageNumber} Mathematics.
          </p>
        {:else}
          <ul class="fits-sublist">
            {#each dependents as dependent (dependent.id)}
              <li class="fits-subitem">
                <div class="fits-subitem__left">
                  <a
                    href={resolve(getMathCourseHref(dependent.slug) as '/')}
                    class="fits-subitem__title fits-subitem__title--link"
                  >
                    {dependent.num}. {dependent.title}
                  </a>
                  <span class="fits-subitem__why">
                    {getBridgeNote(dependent.id, dependent.description)}
                  </span>
                </div>
                <span class="fits-subitem__meta">
                  Stage {dependent.stageNumber} &middot; {dependent.status === 'ready'
                    ? 'Live'
                    : 'Planned'}
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      </div>
    </li>
  </ol>

  <div class="fit-card__foot">
    <span>{footerText}</span>
    <Button variant="outline" size="sm" href={resolve('/learn/math')}>
      <span>View all Math stages</span>
      <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
    </Button>
  </div>
</section>

<style>
  .fit-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .fit-card__head {
    padding: 18px 24px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .fit-card__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .fit-card__foot {
    padding: 14px 24px;
    border-top: 1px solid var(--color-border-subtle);
    background-color: var(--color-surface-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 13px;
    color: var(--color-text-muted);
  }

  .fits-list {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .fits-row {
    padding: 16px 24px;
    border-top: 1px solid var(--color-border-subtle);
    display: grid;
    grid-template-columns: 116px minmax(0, 1fr);
    gap: 16px;
    align-items: baseline;
  }

  .fits-row:first-child {
    border-top: none;
  }

  .fits-row__label {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .fits-row__content {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }

  .fits-row__note {
    font-size: 14px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .fits-row__note strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .fits-sublist {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .fits-subitem {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    flex-wrap: wrap;
  }

  .fits-subitem__left {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .fits-subitem__title {
    font-family: var(--font-display);
    font-size: 14.5px;
    font-weight: 600;
    color: var(--color-text);
    text-decoration: none;
  }

  .fits-subitem__title--link:hover {
    color: var(--color-brand-subtle-fg);
  }

  .fits-subitem__title--link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .fits-subitem__why {
    font-size: 13px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .fits-subitem__meta {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
    white-space: nowrap;
  }

  @media (max-width: 640px) {
    .fit-card__head,
    .fit-card__foot,
    .fits-row {
      padding-left: 18px;
      padding-right: 18px;
    }

    .fits-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }
  }
</style>
