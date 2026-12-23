<script lang="ts">
  import { resolve } from '$app/paths';
  import { Check, ChevronDown, GitBranch, Lock, Play, RotateCcw } from '@lucide/svelte';
  import { getSafeReviewUrl, type CurriculumLesson } from '#lib/domain/curriculum/catalog.ts';
  import {
    getDirectDependents,
    getDirectPrerequisites,
    type CurriculumStageGroup,
  } from '#lib/domain/curriculum/dag.ts';
  import { hasMathCourseSyllabus } from '#lib/domain/curriculum/syllabi/index.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ReviewStatusPill from '#lib/components/atoms/ReviewStatusPill.svelte';
  import { analytics } from '#lib/client/analytics.ts';

  type Props = {
    steps?: readonly CurriculumLesson[];
    stageGroups?: readonly CurriculumStageGroup<CurriculumLesson>[];
    allLessons?: readonly CurriculumLesson[];
    progressByLessonId?: Readonly<Record<string, LessonProgressSummary>>;
    onStart?: (lesson: CurriculumLesson) => void;
    class?: string;
  };

  let {
    steps = [],
    stageGroups,
    allLessons,
    progressByLessonId = {},
    onStart,
    class: className = '',
  }: Props = $props();

  let openPathUnitId = $state<string | null>(null);

  const learnPath = resolve('/learn');
  const graphLessons = $derived<readonly CurriculumLesson[]>(
    allLessons ?? (stageGroups ? stageGroups.flatMap((group) => group.lessons) : steps),
  );

  function resolvePracticeHref(step: CurriculumLesson): string {
    if (step.practiceHref) {
      return step.practiceHref;
    }
    if (step.href && step.href !== '/learn') {
      return step.href;
    }
    return `${learnPath}#lesson-${step.id}`;
  }

  function trackLessonLaunch(step: CurriculumLesson) {
    if (step.slug === 'subitizing') {
      analytics.track('Lesson Launched', { lesson: 'subitizing', source: 'learn_track' });
    }
  }

  function resolveCourseHref(lesson: CurriculumLesson, isReady: boolean): string | null {
    return lesson.courseHref ?? (isReady ? lesson.overviewHref : null);
  }

  function hasCourseGuide(lesson: CurriculumLesson): boolean {
    const isReady = lesson.status === 'ready';
    return (
      !isReady && Boolean(resolveCourseHref(lesson, isReady)) && hasMathCourseSyllabus(lesson.slug)
    );
  }

  function countStageCourseGuides(lessons: readonly CurriculumLesson[]): number {
    let count = 0;
    for (const lesson of lessons) {
      if (hasCourseGuide(lesson)) {
        count += 1;
      }
    }
    return count;
  }

  function toggleConnections(unitId: string) {
    openPathUnitId = openPathUnitId === unitId ? null : unitId;
  }
</script>

{#snippet unitChip(unit: CurriculumLesson)}
  {@const chipHref = unit.courseHref ?? (unit.status === 'ready' ? unit.overviewHref : null)}
  {#if chipHref}
    <a href={resolve(chipHref as '/')} class="unit-chip">
      <span>{unit.num}. {unit.title}</span>
      <span class="unit-chip__stage">Stage {unit.stageNumber}</span>
    </a>
  {:else}
    <span class="unit-chip">
      <span>{unit.num}. {unit.title}</span>
      <span class="unit-chip__stage">Stage {unit.stageNumber}</span>
    </span>
  {/if}
{/snippet}

{#snippet reviewPill(safeReviewUrl: string)}
  <ReviewStatusPill
    href={safeReviewUrl}
    onclick={() => analytics.track('Outbound Link Click', { target: 'curriculum_review' })}
  />
{/snippet}

{#if stageGroups}
  <div class="stage-stack {className}">
    {#each stageGroups as group (group.stageNumber)}
      {@const guideCount = countStageCourseGuides(group.lessons)}
      {@const remainingPlanned = Math.max(0, group.plannedCount - guideCount)}
      {@const guideLabel = guideCount === 1 ? 'guide' : 'guides'}
      <article class="stage-card">
        <div class="stage-card__header">
          <div class="stage-card__head-left">
            <h3 class="stage-card__name">{group.title}</h3>
            <span class="stage-card__age">{group.ageRange}</span>
          </div>
          <span class="stage-card__count">
            {#if group.readyCount > 0 && guideCount > 0}
              {#if remainingPlanned > 0}
                {group.readyCount} interactive &middot; {guideCount} course {guideLabel} &middot; {remainingPlanned}
                planned
              {:else}
                {group.readyCount} interactive &middot; {guideCount} course {guideLabel}
              {/if}
            {:else if group.readyCount > 0}
              {group.readyCount} live &middot; {group.plannedCount} planned
            {:else if guideCount > 0}
              {#if remainingPlanned > 0}
                {guideCount} course {guideLabel} &middot; {remainingPlanned} planned
              {:else}
                {guideCount} course {guideLabel}
              {/if}
            {:else}
              {group.plannedCount} planned preview
            {/if}
          </span>
        </div>

        <ol class="unit-ol">
          {#each group.lessons as unit (unit.id)}
            {@const isReady = unit.status === 'ready'}
            {@const unitCourseHref = resolveCourseHref(unit, isReady)}
            {@const hasGuide =
              !isReady && Boolean(unitCourseHref) && hasMathCourseSyllabus(unit.slug)}
            {@const safeReviewUrl = getSafeReviewUrl(unit)}
            {@const progress =
              isReady && Object.hasOwn(progressByLessonId, unit.id)
                ? (progressByLessonId[unit.id] ?? null)
                : null}
            {@const isMastered = progress?.status === 'mastered'}
            {@const progressBadgeLabel = progress ? (isMastered ? 'Completed' : 'Practiced') : null}
            {@const actionLabel = progress ? 'Practice Again' : 'Start Lesson'}
            {@const prereqs = getDirectPrerequisites(graphLessons, unit.id)}
            {@const dependents = getDirectDependents(graphLessons, unit.id)}
            {@const isPathOpen = openPathUnitId === unit.id}
            <li
              id="lesson-{unit.id}"
              class="unit-row"
              class:unit-row--ready={isReady}
              class:unit-row--guide={hasGuide}
              class:unit-row--done={isMastered}
              class:is-focused={isPathOpen}
            >
              <div class="unit-row__main">
                <span class="unit-node" aria-hidden="true">
                  {#if isMastered}
                    <Check size={16} strokeWidth={2.25} />
                  {:else}
                    {unit.num}
                  {/if}
                </span>

                <div class="unit-content">
                  <div class="unit-copy">
                    <div class="unit-title-row">
                      {#if unitCourseHref}
                        <a href={resolve(unitCourseHref as '/')} class="unit-name">
                          {unit.title}
                        </a>
                      {:else}
                        <span class="unit-name">{unit.title}</span>
                      {/if}
                      {#if progressBadgeLabel}
                        <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
                      {/if}
                      {#if safeReviewUrl}
                        {@render reviewPill(safeReviewUrl)}
                      {/if}
                    </div>

                    <p class="unit-desc">{unit.description}</p>

                    <div class="unit-meta-strip">
                      <button
                        type="button"
                        class="path-trigger"
                        class:is-open={isPathOpen}
                        aria-expanded={isPathOpen}
                        aria-controls="connections-{unit.id}"
                        onclick={() => toggleConnections(unit.id)}
                      >
                        <GitBranch size={12} strokeWidth={2} aria-hidden="true" />
                        <span>
                          {#if prereqs.length > 0 && dependents.length > 0}
                            Needs {prereqs.length} &middot; Leads to {dependents.length}
                          {:else if prereqs.length > 0}
                            Needs {prereqs.length} {prereqs.length === 1 ? 'unit' : 'units'}
                          {:else if dependents.length > 0}
                            Starting point &middot; Leads to {dependents.length}
                          {:else}
                            Connections
                          {/if}
                        </span>
                        <span class="path-trigger__chev" aria-hidden="true">
                          <ChevronDown size={13} strokeWidth={2.1} />
                        </span>
                      </button>
                    </div>
                  </div>

                  <div class="unit-actions">
                    {#if isReady}
                      {#if unitCourseHref}
                        <Button variant="outline" size="sm" href={resolve(unitCourseHref as '/')}>
                          View Course
                        </Button>
                      {/if}
                      {#if onStart}
                        <Button
                          variant="primary"
                          size="sm"
                          onclick={() => {
                            trackLessonLaunch(unit);
                            onStart(unit);
                          }}
                        >
                          {#if progress}
                            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                          {:else}
                            <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                          {/if}
                          <span>{actionLabel}</span>
                        </Button>
                      {:else}
                        <Button
                          variant="primary"
                          size="sm"
                          href={resolvePracticeHref(unit)}
                          onclick={() => trackLessonLaunch(unit)}
                        >
                          {#if progress}
                            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                          {:else}
                            <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                          {/if}
                          <span>{actionLabel}</span>
                        </Button>
                      {/if}
                    {:else if hasGuide && unitCourseHref}
                      <Badge tone="neutral" size="sm" label="Practice soon" />
                      <Button variant="outline" size="sm" href={resolve(unitCourseHref as '/')}>
                        View Course Guide
                      </Button>
                    {:else}
                      <Badge tone="neutral" size="sm" label="Coming soon" />
                      <span class="track-lock" aria-label="Locked">
                        <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                      </span>
                    {/if}
                  </div>
                </div>
              </div>

              {#if isPathOpen}
                <div
                  id="connections-{unit.id}"
                  class="path-drawer"
                  role="region"
                  aria-label="Connections for {unit.title}"
                >
                  <div class="path-drawer__row">
                    <span class="path-drawer__label">Before this</span>
                    <div class="path-drawer__val">
                      {#if prereqs.length > 0}
                        {#each prereqs as prereq (prereq.id)}
                          {@render unitChip(prereq)}
                        {/each}
                      {:else}
                        <span>None; learners can start directly here.</span>
                      {/if}
                    </div>
                  </div>

                  <div class="path-drawer__row">
                    <span class="path-drawer__label">Leads to</span>
                    <div class="path-drawer__val">
                      {#if dependents.length > 0}
                        {#each dependents as dependent (dependent.id)}
                          {@render unitChip(dependent)}
                        {/each}
                      {:else}
                        <span>Leads into later Stage 2 and Stage 3 units.</span>
                      {/if}
                    </div>
                  </div>
                </div>
              {/if}
            </li>
          {/each}
        </ol>
      </article>
    {/each}
  </div>
{:else}
  <div class="track-card {className}">
    <ol class="track-ol">
      {#each steps as step (step.id)}
        {@const isReady = step.status === 'ready'}
        {@const stepCourseHref = resolveCourseHref(step, isReady)}
        {@const hasGuide = !isReady && Boolean(stepCourseHref) && hasMathCourseSyllabus(step.slug)}
        {@const safeReviewUrl = getSafeReviewUrl(step)}
        {@const progress =
          isReady && Object.hasOwn(progressByLessonId, step.id)
            ? (progressByLessonId[step.id] ?? null)
            : null}
        {@const isMastered = progress?.status === 'mastered'}
        {@const progressBadgeLabel = progress ? (isMastered ? 'Completed' : 'Practiced') : null}
        {@const actionLabel = progress ? 'Practice Again' : 'Start Lesson'}
        <li
          id="lesson-{step.id}"
          class="track-item"
          class:track-item--ready={isReady}
          class:track-item--guide={hasGuide}
          class:track-item--completed={isMastered}
        >
          <div class="track-node-wrap">
            <span class="track-node" aria-hidden="true">
              {#if isMastered}
                <Check size={16} strokeWidth={2.25} />
              {:else}
                {step.num}
              {/if}
            </span>
          </div>
          <div class="track-content">
            <div class="track-copy">
              <span class="track-kicker">{step.kicker}</span>
              {#if stepCourseHref}
                <a href={resolve(stepCourseHref as '/')} class="track-name track-name--link">
                  {step.title}
                </a>
              {:else}
                <span class="track-name">{step.title}</span>
              {/if}
            </div>
            <div class="track-right">
              {#if progressBadgeLabel || safeReviewUrl}
                <div class="track-pills">
                  {#if progressBadgeLabel}
                    <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
                  {/if}
                  {#if safeReviewUrl}
                    {@render reviewPill(safeReviewUrl)}
                  {/if}
                </div>
              {/if}
              {#if isReady}
                {#if stepCourseHref}
                  <Button variant="outline" size="sm" href={resolve(stepCourseHref as '/')}>
                    View Course
                  </Button>
                {/if}
                {#if onStart}
                  <Button
                    variant="primary"
                    size="sm"
                    onclick={() => {
                      trackLessonLaunch(step);
                      onStart(step);
                    }}
                  >
                    {#if progress}
                      <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                    {:else}
                      <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                    {/if}
                    <span>{actionLabel}</span>
                  </Button>
                {:else}
                  <Button
                    variant="primary"
                    size="sm"
                    href={resolvePracticeHref(step)}
                    onclick={() => trackLessonLaunch(step)}
                  >
                    {#if progress}
                      <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                    {:else}
                      <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                    {/if}
                    <span>{actionLabel}</span>
                  </Button>
                {/if}
              {:else if hasGuide && stepCourseHref}
                <Badge tone="neutral" size="sm" label="Practice soon" />
                <Button variant="outline" size="sm" href={resolve(stepCourseHref as '/')}>
                  View Course Guide
                </Button>
              {:else}
                <Badge tone="neutral" size="sm" label={step.statusLabel} />
                <span class="track-lock" aria-label="Locked">
                  <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
                </span>
              {/if}
            </div>
          </div>
        </li>
      {/each}
    </ol>
  </div>
{/if}

<style>
  /* Stage-grouped curriculum units with continuous left spine across expanded drawers */
  .stage-stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .stage-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .stage-card__header {
    padding: 14px 22px;
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .stage-card__head-left {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }

  .stage-card__name {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .stage-card__age {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .stage-card__count {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .unit-ol {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  /*
   * Draw vertical rail segments directly on .unit-row aligned with the 34px node
   * center (22px padding + 17px = 39px; 2px rail at left: 38px) so the spine
   * stays continuous even when an inline connections drawer expands below.
   */
  .unit-row {
    position: relative;
    border-top: 1px solid var(--color-border-subtle);
    scroll-margin-top: 84px;
    transition: background-color 140ms ease;
  }

  .unit-row:first-child {
    border-top: none;
  }

  .unit-row.is-focused {
    background-color: var(--color-brand-subtle);
  }

  .unit-row::before,
  .unit-row::after {
    content: '';
    position: absolute;
    left: 38px;
    width: 2px;
    background-color: var(--color-border);
    z-index: 0;
    pointer-events: none;
  }

  .unit-row::before {
    top: 0;
    height: 36px;
  }

  .unit-row::after {
    top: 36px;
    bottom: 0;
  }

  .unit-row:first-child::before,
  .unit-row:last-child::after {
    display: none;
  }

  .unit-row--ready::after {
    background-color: var(--color-brand-subtle-border);
  }

  .unit-row--done::after {
    background-color: var(--color-brand-focus-border);
  }

  .unit-row__main {
    position: relative;
    z-index: 1;
    padding: 18px 22px;
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }

  .unit-node {
    position: relative;
    z-index: 2;
    width: 34px;
    height: 34px;
    margin-top: 1px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1.5px solid var(--color-border);
    color: var(--color-text-muted);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }

  .unit-row--ready .unit-node {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .unit-row--done .unit-node {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-focus-border);
    color: var(--color-brand-subtle-fg);
  }

  .unit-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-width: 0;
  }

  .unit-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .unit-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .unit-name {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text-secondary);
    text-decoration: none;
    transition: color var(--transition-fast);
  }

  .unit-row--ready .unit-name,
  .unit-row--guide .unit-name {
    color: var(--color-text);
  }

  a.unit-name:hover {
    color: var(--color-brand-subtle-fg);
  }

  a.unit-name:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .unit-desc {
    font-size: 13.5px;
    line-height: 1.48;
    color: var(--color-text-muted);
    max-width: 60ch;
  }

  .unit-row--ready .unit-desc {
    color: var(--color-text-secondary);
  }

  .unit-meta-strip {
    margin-top: 3px;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .path-trigger {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: var(--radius-full);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-text-secondary);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease;
  }

  .path-trigger:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .path-trigger:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .path-trigger.is-open {
    background-color: var(--color-btn-selected-bg);
    border-color: var(--color-btn-selected-border);
    color: var(--color-btn-selected-fg);
  }

  .path-trigger__chev {
    display: inline-flex;
    align-items: center;
    transition: transform 160ms ease;
  }

  .path-trigger.is-open .path-trigger__chev {
    transform: rotate(180deg);
  }

  .unit-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
    flex-shrink: 0;
  }

  .path-drawer {
    position: relative;
    z-index: 1;
    margin: 0 22px 20px 70px;
    border-radius: var(--radius-md);
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    overflow: hidden;
  }

  .path-drawer__row {
    padding: 12px 16px;
    display: grid;
    grid-template-columns: 112px minmax(0, 1fr);
    gap: 12px;
    align-items: baseline;
    border-top: 1px solid var(--color-border-subtle);
  }

  .path-drawer__row:first-child {
    border-top: none;
  }

  .path-drawer__label {
    font-size: 12px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .path-drawer__val {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--color-text-secondary);
  }

  .unit-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text);
    text-decoration: none;
    transition: background-color 140ms ease;
  }

  a.unit-chip {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  a.unit-chip:hover {
    background-color: var(--color-btn-selected-hover);
  }

  a.unit-chip:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .unit-chip__stage {
    font-size: 11px;
    font-weight: 500;
    color: var(--color-text-muted);
  }

  a.unit-chip .unit-chip__stage {
    color: var(--color-brand-subtle-fg);
    opacity: 0.85;
  }

  /* Flat track list mode */
  .track-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .track-ol {
    list-style: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: 1fr;
  }

  .track-item {
    position: relative;
    padding: 18px 22px;
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 14px;
    align-items: center;
    scroll-margin-top: 84px;
  }

  .track-item + .track-item {
    border-top: 1px solid var(--color-border-subtle);
  }

  .track-node-wrap {
    position: relative;
    width: 34px;
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .track-node-wrap::before,
  .track-node-wrap::after {
    content: '';
    position: absolute;
    left: 50%;
    width: 2px;
    transform: translateX(-50%);
    background-color: var(--color-border);
    z-index: 0;
  }

  .track-node-wrap::before {
    top: -18px;
    bottom: calc(50% + 18px);
  }

  .track-node-wrap::after {
    top: calc(50% + 18px);
    bottom: -18px;
  }

  .track-item:first-child .track-node-wrap::before {
    display: none;
  }

  .track-item:last-child .track-node-wrap::after {
    display: none;
  }

  .track-item--ready .track-node-wrap::after {
    background-color: var(--color-brand-subtle-border);
  }

  .track-item--completed .track-node-wrap::after {
    background-color: var(--color-brand-focus-border);
  }

  .track-node {
    position: relative;
    z-index: 1;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1.5px solid var(--color-border);
    color: var(--color-text-muted);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-variant-numeric: tabular-nums;
  }

  .track-item--ready .track-node {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .track-item--completed .track-node {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-focus-border);
    color: var(--color-brand-subtle-fg);
  }

  .track-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-width: 0;
  }

  .track-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .track-kicker {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .track-item--ready .track-kicker {
    color: var(--color-brand-subtle-fg);
  }

  .track-name {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text-secondary);
    text-decoration: none;
  }

  .track-item--ready .track-name,
  .track-item--guide .track-name {
    color: var(--color-text);
  }

  .track-name--link:hover {
    color: var(--color-brand-subtle-fg);
  }

  .track-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px 10px;
    flex-shrink: 0;
  }

  .track-pills {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .track-lock {
    color: var(--color-text-muted);
    display: inline-flex;
    align-items: center;
  }

  @media (max-width: 640px) {
    .stage-card__header {
      padding: 12px 16px;
    }

    .unit-row::before,
    .unit-row::after {
      left: 32px;
    }

    .unit-row::before {
      height: 34px;
    }

    .unit-row::after {
      top: 34px;
    }

    .unit-row__main {
      padding: 16px;
      gap: 12px;
    }

    .unit-content {
      flex-direction: column;
      align-items: stretch;
    }

    .unit-actions {
      justify-content: flex-start;
    }

    .path-drawer {
      margin: 0 16px 16px 56px;
    }

    .path-drawer__row {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }

    .track-item {
      padding: 16px;
      gap: 12px;
    }

    .track-node-wrap::before {
      top: -16px;
    }

    .track-node-wrap::after {
      bottom: -16px;
    }

    .track-content {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }

    .track-right {
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 10px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .unit-row,
    .unit-name,
    .path-trigger,
    .path-trigger__chev,
    .unit-chip {
      transition: none;
    }
  }
</style>
