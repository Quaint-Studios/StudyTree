<script lang="ts">
  import { resolve } from '$app/paths';
  import { Check, ChevronDown, GitBranch, Play, RotateCcw, Search, X } from '@lucide/svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import { isValidAnalyticsLessonSlug } from '#lib/domain/analytics/events.ts';
  import { getSafeReviewUrl, type CurriculumLesson } from '#lib/domain/curriculum/catalog.ts';
  import {
    filterMathCourses,
    getDirectMathCourseDependents,
    getDirectMathCoursePrerequisites,
    getMathCourseHref,
    getMathLessonPracticeHref,
    MATH_ALL_STAGE_DEFINITIONS,
    MATH_COURSES,
    type CurriculumCourseSummary,
    type MathCourseGroup,
    type MathCourseSearchMatch,
    type MathStageDefinition,
    type MathStageNumber,
  } from '#lib/domain/curriculum/math-courses.ts';
  import {
    getCourseProgressRollup,
    getReadyMathLessonIdsForCourse,
    type CourseProgressRollup,
  } from '#lib/domain/curriculum/ready-lessons.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ReviewStatusPill from '#lib/components/atoms/ReviewStatusPill.svelte';
  import WorkspaceSection from '#lib/components/molecules/WorkspaceSection.svelte';

  type Props = {
    courses?: readonly CurriculumCourseSummary[];
    progressByLessonId?: Readonly<Record<string, LessonProgressSummary>>;
    featuredLesson?: CurriculumLesson | undefined;
    featuredLessonProgress?: LessonProgressSummary | null;
    initialStageFilter?: MathStageNumber | 'all';
  };

  interface GroupedCourseBucket {
    readonly group: MathCourseGroup;
    readonly items: readonly MathCourseSearchMatch[];
  }

  interface StageSectionView {
    readonly stage: MathStageDefinition;
    readonly matches: readonly MathCourseSearchMatch[];
    readonly readyCount: number;
    readonly plannedCount: number;
    readonly stepItems: readonly MathCourseSearchMatch[];
    readonly gridBuckets: readonly GroupedCourseBucket[];
  }

  const SCHOOL_ALIAS_CHIPS: readonly string[] = [
    'Calculus 1',
    'Calculus 2',
    'AP Calc BC',
    'Calc 3',
    'PEMDAS',
  ];

  let {
    courses = MATH_COURSES,
    progressByLessonId,
    featuredLesson = undefined,
    featuredLessonProgress = null,
    initialStageFilter = 'all',
  }: Props = $props();

  let query = $state('');
  let stageOverride = $state<MathStageNumber | 'all' | null>(null);
  let lastInitialStageFilter: MathStageNumber | 'all' | undefined = undefined;
  let openConnectionsId = $state<string | null>(null);

  $effect(() => {
    const nextInitial = initialStageFilter;
    if (lastInitialStageFilter !== undefined && lastInitialStageFilter !== nextInitial) {
      stageOverride = null;
    }
    lastInitialStageFilter = nextInitial;
  });

  const stageFilter = $derived<MathStageNumber | 'all'>(stageOverride ?? initialStageFilter);

  const readyCourseCount = $derived(courses.filter((course) => course.status === 'ready').length);
  const stageCounts = $derived<Readonly<Record<MathStageNumber, number>>>({
    1: courses.filter((course) => course.stageNumber === 1).length,
    2: courses.filter((course) => course.stageNumber === 2).length,
    3: courses.filter((course) => course.stageNumber === 3).length,
    4: courses.filter((course) => course.stageNumber === 4).length,
    5: courses.filter((course) => course.stageNumber === 5).length,
    6: courses.filter((course) => course.stageNumber === 6).length,
  });

  const effectiveProgressByLessonId = $derived.by<Readonly<Record<string, LessonProgressSummary>>>(
    () => {
      if (progressByLessonId) {
        return progressByLessonId;
      }
      if (featuredLesson && featuredLessonProgress) {
        return { [featuredLesson.id]: featuredLessonProgress };
      }
      return {};
    },
  );

  const filteredMatches = $derived(filterMathCourses(courses, query, stageFilter));
  const hasActiveFilter = $derived(query.trim().length > 0 || stageFilter !== 'all');

  const visibleStageSections = $derived.by<readonly StageSectionView[]>(() => {
    const sections: StageSectionView[] = [];
    for (const stage of MATH_ALL_STAGE_DEFINITIONS) {
      if (stageFilter !== 'all' && stage.stageNumber !== stageFilter) {
        continue;
      }
      const matches = filteredMatches.filter(
        (match) => match.course.stageNumber === stage.stageNumber,
      );
      if (matches.length === 0) {
        continue;
      }

      let readyCount = 0;
      for (const match of matches) {
        if (match.course.status === 'ready') {
          readyCount += 1;
        }
      }

      let stepItems: readonly MathCourseSearchMatch[] = [];
      const gridBuckets: GroupedCourseBucket[] = [];

      if (stage.layout === 'step') {
        stepItems = matches;
      } else if (stage.layout === 'hybrid') {
        stepItems = matches.filter((match) => match.course.group === 'Core courses');
        const electives = matches.filter((match) => match.course.group === 'Electives');
        if (electives.length > 0) {
          gridBuckets.push({ group: 'Electives', items: electives });
        }
      } else {
        for (const group of stage.groups) {
          const items = matches.filter((match) => match.course.group === group);
          if (items.length > 0) {
            gridBuckets.push({ group, items });
          }
        }
      }

      sections.push({
        stage,
        matches,
        readyCount,
        plannedCount: matches.length - readyCount,
        stepItems,
        gridBuckets,
      });
    }
    return sections;
  });

  function getCourseRollup(course: CurriculumCourseSummary): CourseProgressRollup {
    if (course.status !== 'ready') {
      return {
        totalReadyCount: 0,
        completedCount: 0,
        masteredCount: 0,
        status: 'none',
      };
    }
    const readyLessonIds = course.readyLessonIds ?? getReadyMathLessonIdsForCourse(course.slug);
    return getCourseProgressRollup(readyLessonIds, effectiveProgressByLessonId);
  }

  function getProgressBadgeLabel(rollup: CourseProgressRollup): string | null {
    if (rollup.completedCount === 0) {
      return null;
    }
    if (rollup.totalReadyCount > 1) {
      if (rollup.status === 'mastered') {
        return 'Completed';
      }
      return `${rollup.completedCount} of ${rollup.totalReadyCount} completed`;
    }
    return rollup.status === 'mastered' ? 'Completed' : 'Practiced';
  }

  function trackCourseLaunch(course: CurriculumCourseSummary) {
    if (isValidAnalyticsLessonSlug(course.slug)) {
      analytics.track('Lesson Launched', {
        lesson: course.slug,
        source: 'learn_track',
      });
    }
  }

  function getCoursePracticeHref(course: CurriculumCourseSummary): string | null {
    if (course.status !== 'ready' || !course.featuredLessonSlug) {
      return null;
    }
    return getMathLessonPracticeHref(course.slug, course.featuredLessonSlug);
  }

  function toggleConnections(courseId: string) {
    openConnectionsId = openConnectionsId === courseId ? null : courseId;
  }

  function applyAliasChip(alias: string) {
    stageOverride = 'all';
    query = alias;
  }

  function resetFilters() {
    query = '';
    stageOverride = 'all';
  }
</script>

{#snippet courseChip(target: CurriculumCourseSummary)}
  <a href={resolve(getMathCourseHref(target.slug) as '/')} class="course-chip">
    <span>{target.num}. {target.title}</span>
    <span class="course-chip__stage">Stage {target.stageNumber}</span>
  </a>
{/snippet}

{#snippet connectionsDrawer(course: CurriculumCourseSummary)}
  {@const prereqs = getDirectMathCoursePrerequisites(course.id)}
  {@const dependents = getDirectMathCourseDependents(course.id)}
  <div
    id="connections-{course.id}"
    class="path-drawer"
    role="region"
    aria-label="Connections for {course.title}"
  >
    <div class="path-drawer__row">
      <span class="path-drawer__label">Before this</span>
      <div class="path-drawer__val">
        {#if prereqs.length > 0}
          {#each prereqs as prereq (prereq.id)}
            {@render courseChip(prereq)}
          {/each}
        {:else}
          <span>No prerequisites; learners can start directly here.</span>
        {/if}
      </div>
    </div>

    <div class="path-drawer__row">
      <span class="path-drawer__label">Leads to</span>
      <div class="path-drawer__val">
        {#if dependents.length > 0}
          {#each dependents as dependent (dependent.id)}
            {@render courseChip(dependent)}
          {/each}
        {:else}
          <span>Advanced destination in Stage {course.stageNumber} Mathematics.</span>
        {/if}
      </div>
    </div>
  </div>
{/snippet}

{#snippet stepCourseRow(match: MathCourseSearchMatch)}
  {@const course = match.course}
  {@const isReady = course.status === 'ready'}
  {@const courseHref = getMathCourseHref(course.slug)}
  {@const practiceHref = getCoursePracticeHref(course)}
  {@const safeReviewUrl = getSafeReviewUrl(course)}
  {@const rollup = getCourseRollup(course)}
  {@const hasProgress = rollup.completedCount > 0}
  {@const isMastered = rollup.status === 'mastered'}
  {@const progressBadgeLabel = getProgressBadgeLabel(rollup)}
  {@const actionLabel = hasProgress ? 'Practice Again' : 'Start Lesson'}
  {@const prereqs = getDirectMathCoursePrerequisites(course.id)}
  {@const dependents = getDirectMathCourseDependents(course.id)}
  {@const isPathOpen = openConnectionsId === course.id}
  <li
    id="course-{course.slug}"
    class="course-row"
    class:course-row--ready={isReady}
    class:course-row--done={isMastered}
    class:is-focused={isPathOpen}
  >
    <div class="course-row__main">
      <span class="course-node" aria-hidden="true">
        {#if isMastered}
          <Check size={16} strokeWidth={2.25} />
        {:else}
          {course.num}
        {/if}
      </span>

      <div class="course-content">
        <div class="course-copy">
          <div class="course-title-row">
            <a href={resolve(courseHref as '/')} class="course-name">
              {course.title}
            </a>
            {#if progressBadgeLabel}
              <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
            {/if}
            {#if safeReviewUrl}
              <ReviewStatusPill
                href={safeReviewUrl}
                onclick={() =>
                  analytics.track('Outbound Link Click', { target: 'curriculum_review' })}
              />
            {/if}
          </div>

          <p class="course-desc">{course.description}</p>

          {#if course.schoolEquivalents}
            <p class="course-school">
              <strong>Often called in school:</strong>
              {course.schoolEquivalents}
            </p>
          {/if}

          <div class="course-meta-strip">
            <span class="course-units">
              {course.unitCount}
              {course.unitCount === 1 ? 'unit' : 'units'}
            </span>
            {#if match.matchedAlias}
              <span class="course-alias-match">Matches "{match.matchedAlias}"</span>
            {/if}
            <button
              type="button"
              class="path-trigger"
              class:is-open={isPathOpen}
              aria-expanded={isPathOpen}
              aria-controls="connections-{course.id}"
              onclick={() => toggleConnections(course.id)}
            >
              <GitBranch size={12} strokeWidth={2} aria-hidden="true" />
              <span>
                {#if prereqs.length > 0 && dependents.length > 0}
                  Before this ({prereqs.length}) &middot; Leads to ({dependents.length})
                {:else if prereqs.length > 0}
                  Before this ({prereqs.length})
                {:else if dependents.length > 0}
                  Starting point &middot; Leads to ({dependents.length})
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

        <div class="course-actions">
          {#if isReady && practiceHref}
            <Button variant="outline" size="sm" href={resolve(courseHref as '/')}>
              View Course
            </Button>
            <Button
              variant="primary"
              size="sm"
              href={resolve(practiceHref as '/')}
              onclick={() => trackCourseLaunch(course)}
            >
              {#if hasProgress}
                <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
              {:else}
                <Play size={14} strokeWidth={1.75} aria-hidden="true" />
              {/if}
              <span>{actionLabel}</span>
            </Button>
          {:else}
            <Badge tone="neutral" size="sm" label="Planned" />
          {/if}
        </div>
      </div>
    </div>

    {#if isPathOpen}
      <div class="course-row__drawer">
        {@render connectionsDrawer(course)}
      </div>
    {/if}
  </li>
{/snippet}

{#snippet gridCourseCard(match: MathCourseSearchMatch)}
  {@const course = match.course}
  {@const isReady = course.status === 'ready'}
  {@const courseHref = getMathCourseHref(course.slug)}
  {@const practiceHref = getCoursePracticeHref(course)}
  {@const safeReviewUrl = getSafeReviewUrl(course)}
  {@const rollup = getCourseRollup(course)}
  {@const hasProgress = rollup.completedCount > 0}
  {@const isMastered = rollup.status === 'mastered'}
  {@const progressBadgeLabel = getProgressBadgeLabel(rollup)}
  {@const actionLabel = hasProgress ? 'Practice Again' : 'Start Lesson'}
  {@const prereqs = getDirectMathCoursePrerequisites(course.id)}
  {@const dependents = getDirectMathCourseDependents(course.id)}
  {@const isPathOpen = openConnectionsId === course.id}
  <article
    id="course-{course.slug}"
    class="area-card"
    class:area-card--ready={isReady}
    class:area-card--done={isMastered}
    class:is-focused={isPathOpen}
  >
    <div class="area-card__top">
      <span class="area-card__num" aria-hidden="true">
        {#if isMastered}
          <Check size={13} strokeWidth={2.4} />
        {:else}
          {course.num}
        {/if}
      </span>
      <div class="area-card__badges">
        <span class="course-units">
          {course.unitCount}
          {course.unitCount === 1 ? 'unit' : 'units'}
        </span>
        {#if progressBadgeLabel}
          <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
        {:else if !isReady}
          <Badge tone="neutral" size="sm" label="Planned" />
        {/if}
        {#if safeReviewUrl}
          <ReviewStatusPill
            href={safeReviewUrl}
            onclick={() => analytics.track('Outbound Link Click', { target: 'curriculum_review' })}
          />
        {/if}
      </div>
    </div>

    <a href={resolve(courseHref as '/')} class="area-card__title">
      {course.title}
    </a>
    <p class="area-card__desc">{course.description}</p>

    {#if course.schoolEquivalents}
      <p class="course-school">
        <strong>Often called in school:</strong>
        {course.schoolEquivalents}
      </p>
    {/if}

    {#if isReady && practiceHref}
      <div class="area-card__actions">
        <Button variant="outline" size="sm" href={resolve(courseHref as '/')}>View Course</Button>
        <Button
          variant="primary"
          size="sm"
          href={resolve(practiceHref as '/')}
          onclick={() => trackCourseLaunch(course)}
        >
          {#if hasProgress}
            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
          {:else}
            <Play size={14} strokeWidth={1.75} aria-hidden="true" />
          {/if}
          <span>{actionLabel}</span>
        </Button>
      </div>
    {/if}

    <div class="area-card__foot">
      {#if match.matchedAlias}
        <span class="course-alias-match">Matches "{match.matchedAlias}"</span>
      {/if}
      <button
        type="button"
        class="path-trigger"
        class:is-open={isPathOpen}
        aria-expanded={isPathOpen}
        aria-controls="connections-{course.id}"
        onclick={() => toggleConnections(course.id)}
      >
        <GitBranch size={12} strokeWidth={2} aria-hidden="true" />
        <span>
          {#if prereqs.length > 0 && dependents.length > 0}
            Before ({prereqs.length}) &middot; Leads to ({dependents.length})
          {:else if prereqs.length > 0}
            Before ({prereqs.length})
          {:else if dependents.length > 0}
            Leads to ({dependents.length})
          {:else}
            Connections
          {/if}
        </span>
        <span class="path-trigger__chev" aria-hidden="true">
          <ChevronDown size={13} strokeWidth={2.1} />
        </span>
      </button>
    </div>

    {#if isPathOpen}
      {@render connectionsDrawer(course)}
    {/if}
  </article>
{/snippet}

<WorkspaceSection
  headingId="math-catalog-heading"
  title="All Mathematics courses"
  meta="{courses.length} courses across 6 stages"
  trailingMeta={hasActiveFilter
    ? `Showing ${filteredMatches.length} of ${courses.length}`
    : `${readyCourseCount} live | ${courses.length - readyCourseCount} planned`}
>
  <div class="catalog-controls">
    <div class="search-field">
      <label for="math-course-search" class="sr-only">Search Mathematics courses</label>
      <span class="search-field__icon" aria-hidden="true">
        <Search size={16} strokeWidth={1.9} />
      </span>
      <input
        id="math-course-search"
        type="search"
        class="search-field__input"
        placeholder="Search courses or school names (e.g., Calculus 1, PEMDAS, Algebra)..."
        bind:value={query}
        autocomplete="off"
      />
      {#if query.trim().length > 0}
        <button
          type="button"
          class="search-field__clear"
          aria-label="Clear course search"
          onclick={() => {
            query = '';
          }}
        >
          <X size={15} strokeWidth={2} aria-hidden="true" />
        </button>
      {/if}
    </div>

    <div class="alias-row" aria-label="Popular school course names">
      <span class="alias-row__label">Common school names:</span>
      {#each SCHOOL_ALIAS_CHIPS as chip (chip)}
        <button
          type="button"
          class="alias-chip"
          class:alias-chip--active={query.trim().toLowerCase() === chip.toLowerCase()}
          onclick={() => applyAliasChip(chip)}
        >
          {chip}
        </button>
      {/each}
    </div>

    <div class="stage-filter-bar" role="group" aria-label="Filter by stage">
      <button
        type="button"
        class="stage-pill"
        class:stage-pill--active={stageFilter === 'all'}
        aria-pressed={stageFilter === 'all'}
        onclick={() => {
          stageOverride = 'all';
        }}
      >
        All 6 stages ({courses.length})
      </button>
      {#each MATH_ALL_STAGE_DEFINITIONS as stage (stage.stageNumber)}
        <button
          type="button"
          class="stage-pill"
          class:stage-pill--active={stageFilter === stage.stageNumber}
          aria-pressed={stageFilter === stage.stageNumber}
          onclick={() => {
            stageOverride = stage.stageNumber;
          }}
        >
          Stage {stage.stageNumber} ({stageCounts[stage.stageNumber]})
        </button>
      {/each}
    </div>
  </div>

  {#if visibleStageSections.length === 0}
    <div class="empty-results" role="status">
      <p class="empty-results__title">No Mathematics courses match "{query.trim()}".</p>
      <p class="empty-results__body">
        Try a broader keyword, a school name like "Calculus 1" or "PEMDAS", or clear your stage
        filter.
      </p>
      <Button variant="outline" size="sm" onclick={resetFilters}>Reset filters</Button>
    </div>
  {:else}
    <div class="stage-stack">
      {#each visibleStageSections as section (section.stage.stageNumber)}
        <section
          id="stage-{section.stage.stageNumber}"
          class="stage-card"
          aria-labelledby="stage-{section.stage.stageNumber}-heading"
        >
          <div class="stage-card__header">
            <div class="stage-card__head-left">
              <h3 id="stage-{section.stage.stageNumber}-heading" class="stage-card__name">
                {section.stage.title}
              </h3>
              <span class="stage-card__age">{section.stage.ageRange}</span>
              <span class="stage-card__layout">{section.stage.layoutLabel}</span>
            </div>
            <span class="stage-card__count">
              {#if section.readyCount > 0}
                {section.readyCount} live &middot; {section.plannedCount} planned
              {:else}
                {section.plannedCount} planned
              {/if}
            </span>
          </div>

          {#if section.stage.layout === 'step'}
            <ol class="course-ol">
              {#each section.stepItems as match (match.course.id)}
                {@render stepCourseRow(match)}
              {/each}
            </ol>
          {:else if section.stage.layout === 'hybrid'}
            {#if section.stepItems.length > 0}
              <div class="group-header">Core courses</div>
              <ol class="course-ol">
                {#each section.stepItems as match (match.course.id)}
                  {@render stepCourseRow(match)}
                {/each}
              </ol>
            {/if}

            {#each section.gridBuckets as bucket (bucket.group)}
              <div class="group-header group-header--bordered">{bucket.group}</div>
              <div class="area-grid">
                {#each bucket.items as match (match.course.id)}
                  {@render gridCourseCard(match)}
                {/each}
              </div>
            {/each}
          {:else}
            {#each section.gridBuckets as bucket, bucketIndex (bucket.group)}
              <div class="group-header" class:group-header--bordered={bucketIndex > 0}>
                {bucket.group}
              </div>
              <div class="area-grid">
                {#each bucket.items as match (match.course.id)}
                  {@render gridCourseCard(match)}
                {/each}
              </div>
            {/each}
          {/if}
        </section>
      {/each}
    </div>
  {/if}
</WorkspaceSection>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  .catalog-controls {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .search-field {
    position: relative;
    display: flex;
    align-items: center;
  }

  .search-field__icon {
    position: absolute;
    left: 12px;
    color: var(--color-text-muted);
    display: inline-flex;
    align-items: center;
    pointer-events: none;
  }

  .search-field__input {
    width: 100%;
    height: 42px;
    padding: 0 38px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    color: var(--color-text);
    font-family: var(--font-sans);
    font-size: 14px;
    transition: border-color 140ms ease;
  }

  .search-field__input::placeholder {
    color: var(--color-text-muted);
  }

  .search-field__input:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 1px;
    border-color: var(--color-brand);
  }

  .search-field__clear {
    position: absolute;
    right: 8px;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-xs);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    background: transparent;
    border: none;
    cursor: pointer;
  }

  .search-field__clear:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .search-field__clear:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 1px;
  }

  .alias-row,
  .stage-filter-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .alias-row__label {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
    margin-right: 2px;
  }

  .alias-chip,
  .stage-pill {
    border: 1px solid var(--color-border);
    background-color: var(--color-surface-subtle);
    color: var(--color-text-secondary);
    cursor: pointer;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      color 140ms ease;
  }

  .alias-chip {
    height: 26px;
    padding: 0 10px;
    border-radius: var(--radius-full);
    font-size: 12px;
    font-weight: 500;
  }

  .stage-pill {
    height: 32px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    font-size: 12.5px;
    font-weight: 600;
  }

  .alias-chip:hover,
  .stage-pill:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .alias-chip--active {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-weight: 600;
  }

  .stage-pill--active {
    background-color: var(--color-btn-selected-bg);
    border-color: var(--color-btn-selected-border);
    color: var(--color-btn-selected-fg);
  }

  .alias-chip:focus-visible,
  .stage-pill:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .empty-results {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 28px 22px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .empty-results__title {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    color: var(--color-text);
  }

  .empty-results__body {
    font-size: 13.5px;
    color: var(--color-text-secondary);
    max-width: 48ch;
  }

  .stage-stack {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .stage-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    scroll-margin-top: 84px;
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

  .stage-card__age,
  .stage-card__layout {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .stage-card__layout::before {
    content: '| ';
    opacity: 0.6;
  }

  .stage-card__count {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .group-header {
    padding: 11px 22px;
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    color: var(--color-text-secondary);
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border-subtle);
  }

  .group-header--bordered {
    border-top: 1px solid var(--color-border-subtle);
  }

  .course-ol {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  /* Continuous vertical connector rail aligned with the 34px numbered node. */
  .course-row {
    position: relative;
    border-top: 1px solid var(--color-border-subtle);
    scroll-margin-top: 84px;
    transition: background-color 140ms ease;
  }

  .course-row:first-child {
    border-top: none;
  }

  .course-row.is-focused {
    background-color: var(--color-brand-subtle);
  }

  .course-row::before,
  .course-row::after {
    content: '';
    position: absolute;
    left: 38px;
    width: 2px;
    background-color: var(--color-border);
    z-index: 0;
    pointer-events: none;
  }

  .course-row::before {
    top: 0;
    height: 36px;
  }

  .course-row::after {
    top: 36px;
    bottom: 0;
  }

  .course-row:first-child::before,
  .course-row:last-child::after {
    display: none;
  }

  .course-row--ready::after {
    background-color: var(--color-brand-subtle-border);
  }

  .course-row--done::after {
    background-color: var(--color-brand-focus-border);
  }

  .course-row__main {
    position: relative;
    z-index: 1;
    padding: 18px 22px;
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }

  .course-node {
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

  .course-row--ready .course-node {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .course-row--done .course-node {
    border-color: var(--color-brand-focus-border);
  }

  .course-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-width: 0;
  }

  .course-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .course-title-row {
    min-height: 24px;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .course-name,
  .area-card__title {
    font-family: var(--font-display);
    font-weight: 600;
    color: var(--color-text);
    text-decoration: none;
    transition: color var(--transition-fast);
  }

  .course-name {
    font-size: 16px;
    line-height: 1.25;
  }

  .area-card__title {
    font-size: 15.5px;
    line-height: 1.28;
  }

  .course-name:hover,
  .area-card__title:hover {
    color: var(--color-brand-subtle-fg);
  }

  .course-name:focus-visible,
  .area-card__title:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .course-desc {
    font-size: 13.5px;
    line-height: 1.48;
    color: var(--color-text-secondary);
    max-width: 60ch;
  }

  .course-school {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-muted);
  }

  .course-school strong {
    color: var(--color-text-secondary);
    font-weight: 600;
  }

  .course-meta-strip {
    margin-top: 3px;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .course-units {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .course-alias-match {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    border-radius: var(--radius-full);
    padding: 2px 8px;
  }

  .course-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
    flex-shrink: 0;
  }

  .course-row__drawer {
    position: relative;
    z-index: 1;
    margin: 0 22px 18px 70px;
  }

  .area-grid {
    padding: 16px 22px 20px;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .area-card {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    border-radius: var(--radius-md);
    padding: 15px 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    scroll-margin-top: 84px;
    transition:
      background-color 140ms ease,
      border-color 140ms ease;
  }

  .area-card--ready {
    background-color: var(--color-surface);
    border-color: var(--color-brand-subtle-border);
  }

  .area-card--done {
    border-color: var(--color-brand-focus-border);
  }

  .area-card.is-focused {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
  }

  .area-card__top {
    min-height: 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .area-card__num {
    display: inline-flex;
    align-items: center;
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .area-card--ready .area-card__num {
    color: var(--color-brand-subtle-fg);
  }

  .area-card__badges {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px;
  }

  .area-card__desc {
    font-size: 13px;
    line-height: 1.48;
    color: var(--color-text-secondary);
  }

  .area-card__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 2px;
  }

  .area-card__foot {
    margin-top: auto;
    padding-top: 4px;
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
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    cursor: pointer;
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

  .path-drawer {
    border-radius: var(--radius-md);
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    overflow: hidden;
  }

  .path-drawer__row {
    padding: 11px 14px;
    display: grid;
    grid-template-columns: 92px minmax(0, 1fr);
    gap: 10px;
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
    font-size: 12.5px;
    color: var(--color-text-secondary);
  }

  .course-chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 9px;
    border-radius: var(--radius-sm);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    font-size: 12px;
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: none;
    transition: background-color 140ms ease;
  }

  .course-chip:hover {
    background-color: var(--color-btn-selected-hover);
  }

  .course-chip:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .course-chip__stage {
    font-size: 11px;
    font-weight: 500;
    opacity: 0.85;
  }

  @media (max-width: 720px) {
    .course-content {
      flex-direction: column;
      align-items: flex-start;
    }

    .course-actions {
      justify-content: flex-start;
      width: 100%;
    }

    .area-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 640px) {
    .catalog-controls {
      padding: 14px;
    }

    .stage-card__header,
    .group-header,
    .area-grid {
      padding-left: 16px;
      padding-right: 16px;
    }

    .course-row::before,
    .course-row::after {
      left: 32px;
    }

    .course-row__main {
      padding: 16px;
      gap: 12px;
    }

    .course-row__drawer {
      margin: 0 16px 16px 16px;
    }

    .path-drawer__row {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .search-field__input,
    .alias-chip,
    .stage-pill,
    .course-row,
    .course-name,
    .area-card,
    .area-card__title,
    .path-trigger,
    .path-trigger__chev,
    .course-chip {
      transition: none;
    }
  }
</style>
