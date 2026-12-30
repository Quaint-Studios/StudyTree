<script lang="ts">
  import { refreshAll } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { ArrowRight, BookOpen, Brush, Compass, FlaskConical, Lock, Pi } from '@lucide/svelte';
  import type { LearnLayout } from '#lib/domain/auth/index.ts';
  import {
    getActiveSubjects,
    getFeaturedLesson,
    getUpcomingSubjects,
    MATH_CURRICULUM_LESSONS,
    MATH_STAGE_DEFINITIONS,
    SUBJECTS,
    type CurriculumLesson,
    type SubjectIconKey,
    type SubjectId,
  } from '#lib/domain/curriculum/catalog.ts';
  import { analytics } from '#lib/client/analytics.ts';
  import { readGuestProgress } from '#lib/client/guest-progress.ts';
  import type { MathCatalogClickSource } from '#lib/domain/analytics/events.ts';
  import { groupLessonsByStage, type CurriculumStageGroup } from '#lib/domain/curriculum/dag.ts';
  import { MATH_COURSES, STAGE_1_MATH_COURSES } from '#lib/domain/curriculum/math-courses.ts';
  import { READY_MATH_LESSONS } from '#lib/domain/curriculum/ready-lessons.ts';
  import {
    toGuestProgressSummaryMap,
    type GuestProgressStore,
  } from '#lib/domain/progress/guest.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ChildAvatar from '#lib/components/atoms/ChildAvatar.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildLearnJsonLd } from '#lib/domain/seo/structured-data.ts';
  import ExitLockModal from '#lib/components/molecules/ExitLockModal.svelte';
  import GuestProgressBar from '#lib/components/molecules/GuestProgressBar.svelte';
  import LessonLaunchCard from '#lib/components/molecules/LessonLaunchCard.svelte';
  import MathStageQuickJump from '#lib/components/molecules/MathStageQuickJump.svelte';
  import QuickPreferencesPopover from '#lib/components/molecules/QuickPreferencesPopover.svelte';
  import TrackStepCard from '#lib/components/molecules/TrackStepCard.svelte';
  import WorkspaceHeader from '#lib/components/molecules/WorkspaceHeader.svelte';
  import WorkspaceSection from '#lib/components/molecules/WorkspaceSection.svelte';
  import GuestProgressClaimBanner from '#lib/components/organisms/GuestProgressClaimBanner.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form?: ActionData;
  };

  let { data, form = null }: Props = $props();

  let layoutOverride = $state<LearnLayout | null>(null);
  let selectedSubjectId = $state<SubjectId>('math');
  let tabEls: (HTMLButtonElement | undefined)[] = $state([]);
  let exitModalOpen = $state(false);
  let switchingToParent = $state(false);
  let guestProgressStore = $state<GuestProgressStore | null>(null);

  $effect(() => {
    if (!data.user) {
      guestProgressStore = readGuestProgress();
    } else {
      guestProgressStore = null;
    }
  });

  function withLearnReturnHref(practiceHref: string | null | undefined): string | null {
    if (!practiceHref) {
      return null;
    }
    if (practiceHref.includes('?')) {
      return practiceHref.includes('from=') ? practiceHref : `${practiceHref}&from=learn`;
    }
    return `${practiceHref}?from=learn`;
  }

  const activeSubjects = getActiveSubjects();
  const upcomingSubjects = getUpcomingSubjects();
  const learnJsonLd = buildLearnJsonLd(SUBJECTS);
  const learnMathLessons: readonly CurriculumLesson[] = MATH_CURRICULUM_LESSONS.map((lesson) =>
    lesson.status === 'ready' && lesson.practiceHref
      ? { ...lesson, practiceHref: withLearnReturnHref(lesson.practiceHref) }
      : lesson,
  );
  const mathStageGroups = groupLessonsByStage(learnMathLessons, MATH_STAGE_DEFINITIONS);
  const mathStageOnePreview = mathStageGroups.slice(0, 1);

  const totalMathCourses = MATH_COURSES.length;
  const liveMathCourses = MATH_COURSES.filter((course) => course.status === 'ready').length;
  const totalLiveMathLessons = READY_MATH_LESSONS.length;
  const upcomingMathCourseGuides = MATH_COURSES.filter(
    (course) => course.status !== 'ready',
  ).length;
  const stage1CourseSlugs = new Set(STAGE_1_MATH_COURSES.map((course) => course.slug));
  const stage1LiveCourses = STAGE_1_MATH_COURSES.filter(
    (course) => course.status === 'ready',
  ).length;
  const stage1LiveMathLessons = READY_MATH_LESSONS.filter((lesson) =>
    stage1CourseSlugs.has(lesson.courseSlug),
  ).length;
  const stage1UpcomingCourseGuides = STAGE_1_MATH_COURSES.filter(
    (course) => course.status !== 'ready',
  ).length;

  function formatCount(count: number, singular: string, plural: string): string {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  const mathQuickJumpSummary = `${formatCount(liveMathCourses, 'live course', 'live courses')} (${formatCount(totalLiveMathLessons, 'lesson', 'lessons')}), ${formatCount(upcomingMathCourseGuides, 'course guide', 'course guides')}`;
  const stage1Summary = `${formatCount(stage1LiveCourses, 'live course', 'live courses')} (${formatCount(stage1LiveMathLessons, 'lesson', 'lessons')}), ${formatCount(stage1UpcomingCourseGuides, 'course guide', 'course guides')}`;
  const mathFooterSummary = `${formatCount(liveMathCourses, 'live course', 'live courses')} (${formatCount(totalLiveMathLessons, 'lesson', 'lessons')}) and ${formatCount(upcomingMathCourseGuides, 'course guide', 'course guides')}`;

  const activeChild = $derived(
    data.activeLearner?.mode === 'child' ? data.activeLearner.child : null,
  );
  const isChildMode = $derived(activeChild !== null);
  const childExitLock = $derived(data.familySettings?.childExitLock ?? 'password');
  const allowSiblingSwitch = $derived(data.familySettings?.allowSiblingSwitch ?? false);
  const siblingProfiles = $derived(data.childProfiles ?? []);

  async function handleChildSwitchClick() {
    if (!activeChild || switchingToParent) return;
    if (childExitLock === 'none') {
      switchingToParent = true;
      try {
        const response = await fetch(resolve('/family/switch'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target: 'self' }),
        });
        if (response.ok) {
          await refreshAll();
        }
      } catch {
        // Keep current child state if the network request fails.
      } finally {
        switchingToParent = false;
      }
      return;
    }

    exitModalOpen = true;
  }

  const serverLayout = $derived<LearnLayout>(
    form?.learnLayout ?? data.initialLayout ?? data.learnLayout ?? 'default',
  );
  const learnLayout = $derived<LearnLayout>(layoutOverride ?? serverLayout);

  const currentSubject = $derived.by(() => {
    const picked = SUBJECTS.find((subject) => subject.id === selectedSubjectId);
    if (learnLayout === 'compact') {
      return picked ?? SUBJECTS[0];
    }
    if (picked && picked.status === 'active') {
      return picked;
    }
    return activeSubjects[0] ?? SUBJECTS[0];
  });

  const featuredLesson = $derived.by(() => {
    const lesson = getFeaturedLesson(currentSubject.id);
    if (!lesson || lesson.status !== 'ready' || !lesson.practiceHref) {
      return lesson;
    }
    return {
      ...lesson,
      practiceHref: withLearnReturnHref(lesson.practiceHref),
    };
  });
  const progressByLessonId = $derived(
    data.user
      ? (data.lessonProgressById ?? {})
      : guestProgressStore
        ? toGuestProgressSummaryMap(guestProgressStore)
        : (data.lessonProgressById ?? {}),
  );
  const featuredLessonProgress = $derived(
    featuredLesson && Object.hasOwn(progressByLessonId, featuredLesson.id)
      ? (progressByLessonId[featuredLesson.id] ?? null)
      : null,
  );

  function handleLayoutChange(next: LearnLayout) {
    layoutOverride = next;
  }

  function handleLayoutSynced() {
    layoutOverride = null;
  }

  function trackCatalogClick(source: MathCatalogClickSource) {
    analytics.track('Math Catalog Clicked', { source, stage: 'all' });
  }

  function handleTabKeydown(event: KeyboardEvent, currentIndex: number) {
    const count = SUBJECTS.length;
    let targetIndex: number;

    if (event.key === 'ArrowRight') {
      targetIndex = (currentIndex + 1) % count;
    } else if (event.key === 'ArrowLeft') {
      targetIndex = (currentIndex - 1 + count) % count;
    } else if (event.key === 'Home') {
      targetIndex = 0;
    } else if (event.key === 'End') {
      targetIndex = count - 1;
    } else {
      return;
    }

    event.preventDefault();
    const target = SUBJECTS[targetIndex];
    if (!target) return;
    selectedSubjectId = target.id;
    tabEls[targetIndex]?.focus();
  }
</script>

<SeoHead
  title="Learn - Interactive Tracks & Lessons | StudyTree"
  description="Explore StudyTree interactive learning tracks starting with Foundations of Mathematics, with Science, Reading, and Art in development."
  path="/learn"
  robots="index, follow"
  image={OG_IMAGES.general}
  imageAlt="StudyTree interactive learning tracks across Mathematics, Science, and Reading"
  jsonLd={learnJsonLd}
/>

{#snippet subjectIcon(iconKey: SubjectIconKey, size: number)}
  {#if iconKey === 'pi'}
    <Pi {size} strokeWidth={1.75} aria-hidden="true" />
  {:else if iconKey === 'flask'}
    <FlaskConical {size} strokeWidth={1.75} aria-hidden="true" />
  {:else if iconKey === 'book-open'}
    <BookOpen {size} strokeWidth={1.75} aria-hidden="true" />
  {:else if iconKey === 'compass'}
    <Compass {size} strokeWidth={1.75} aria-hidden="true" />
  {:else}
    <Brush {size} strokeWidth={1.75} aria-hidden="true" />
  {/if}
{/snippet}

{#snippet startHereSection()}
  {#if featuredLesson}
    <WorkspaceSection
      headingId="start-here-heading"
      title={featuredLessonProgress ? 'Up next' : 'Start here'}
    >
      {#snippet meta()}
        Stage {featuredLesson.stageNumber} &middot; {featuredLesson.status === 'ready'
          ? 'Live interactive lesson'
          : currentSubject.title}
      {/snippet}
      <LessonLaunchCard
        lesson={featuredLesson}
        variant="banner"
        icon={currentSubject.icon}
        progress={featuredLessonProgress}
      />
    </WorkspaceSection>
  {/if}
{/snippet}

{#snippet mathQuickJumpSection()}
  <WorkspaceSection
    headingId="math-stages-heading"
    title="Browse all {totalMathCourses} Math courses"
  >
    {#snippet meta()}
      Pre-K to Graduate &middot; {mathQuickJumpSummary}
    {/snippet}
    <MathStageQuickJump />
  </WorkspaceSection>
{/snippet}

{#snippet trackRailSection(stageGroups: readonly CurriculumStageGroup<CurriculumLesson>[])}
  <WorkspaceSection headingId="track-heading" title="Stage 1: Early Childhood">
    {#snippet meta()}
      Ages 2 to 6 &middot; {stage1Summary}
    {/snippet}

    {#snippet action()}
      <Button
        variant="outline"
        size="sm"
        href={resolve('/learn/math')}
        onclick={() => trackCatalogClick('track_header')}
      >
        <span>View full Math catalog</span>
        <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
      </Button>
    {/snippet}

    <TrackStepCard {stageGroups} allLessons={learnMathLessons} {progressByLessonId} />

    <div class="track-footer-bar">
      <div class="track-footer-bar__copy">
        <div class="track-footer-bar__title">Browse all {totalMathCourses} Mathematics courses</div>
        <div class="track-footer-bar__sub">
          Stage 1 to Graduate &middot; {mathFooterSummary}
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        href={resolve('/learn/math')}
        onclick={() => trackCatalogClick('track_footer')}
      >
        <span>View full Math catalog</span>
        <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
      </Button>
    </div>
  </WorkspaceSection>
{/snippet}

<section class="learn-page" data-layout={learnLayout} aria-label="Learner Home">
  {#if activeChild}
    <section class="child-banner" aria-label="Child profile notice">
      <div class="child-banner__left">
        <ChildAvatar icon={activeChild.avatarIcon} color={activeChild.avatarColor} size="md" />
        <div class="child-banner__copy">
          <div class="child-banner__title">Learning as {activeChild.nickname}</div>
          <p class="child-banner__body">
            Your parent or guardian can see and manage your learning progress.
          </p>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={switchingToParent}
        onclick={() => void handleChildSwitchClick()}
      >
        {switchingToParent ? 'Switching...' : 'Switch profile'}
      </Button>
    </section>
  {/if}

  <WorkspaceHeader
    title={activeChild
      ? `Welcome back, ${activeChild.nickname}`
      : data.user
        ? `Welcome back, ${data.user.name}`
        : 'Start learning'}
    subtitle="What would you like to learn today?"
    wrapActions={false}
  >
    {#snippet actions()}
      <QuickPreferencesPopover
        layout={learnLayout}
        isSignedIn={Boolean(data.user)}
        layoutAction="?/setLayout"
        onLayoutChange={handleLayoutChange}
        onLayoutSynced={handleLayoutSynced}
      />
    {/snippet}
  </WorkspaceHeader>

  {#if data.user}
    <GuestProgressClaimBanner
      userName={data.user.name}
      {isChildMode}
      childProfiles={siblingProfiles}
      onclaimed={() => refreshAll()}
    />
  {:else if !isChildMode}
    <GuestProgressBar
      store={guestProgressStore}
      onchange={(nextStore) => {
        guestProgressStore = nextStore;
      }}
    />

    <AlertBanner
      tone="info"
      title="Exploring as a guest"
      message="You can try lessons right away. Create a free account anytime to save your progress across devices."
      class="learn-guest-banner"
    >
      {#snippet action()}
        <Button variant="outline" size="sm" href={resolve('/signup')}>Create Account</Button>
      {/snippet}
    </AlertBanner>
  {/if}

  {#if learnLayout === 'default'}
    {#if activeSubjects.length > 1}
      <div class="subj-tabs" role="tablist" aria-label="Active subjects">
        {#each activeSubjects as subj (subj.id)}
          {@const selected = subj.id === currentSubject.id}
          <button
            type="button"
            class="subj-tab"
            role="tab"
            aria-selected={selected}
            onclick={() => {
              selectedSubjectId = subj.id;
            }}
          >
            {@render subjectIcon(subj.icon, 16)}
            <span>{subj.title}</span>
            <Badge tone="brand-solid" size="sm" label={subj.statusLabel} />
          </button>
        {/each}
      </div>
    {/if}

    {@render startHereSection()}
    {#if !isChildMode}
      {@render mathQuickJumpSection()}
    {/if}
    {@render trackRailSection(mathStageOnePreview)}

    <WorkspaceSection
      headingId="more-subj-heading"
      title="More subjects coming soon"
      meta="Expanding as curriculum grows"
    >
      <div class="shelf-grid">
        {#each upcomingSubjects as subj (subj.id)}
          <article class="shelf-card">
            <div class="shelf-card__left">
              <span class="shelf-card__icon" aria-hidden="true">
                {@render subjectIcon(subj.icon, 18)}
              </span>
              <div class="shelf-card__copy">
                <div class="shelf-card__name">{subj.title}</div>
                <div class="shelf-card__stages">{subj.stages}</div>
              </div>
            </div>
            <div class="shelf-card__right">
              <Badge tone="neutral" size="sm" label={subj.statusLabel} />
              <span class="shelf-card__lock" aria-hidden="true">
                <Lock size={14} strokeWidth={1.75} />
              </span>
            </div>
          </article>
        {/each}
      </div>
    </WorkspaceSection>
  {:else if learnLayout === 'compact'}
    <div class="subj-tabs" role="tablist" aria-label="Curriculum subjects">
      {#each SUBJECTS as subj, idx (subj.id)}
        {@const selected = subj.id === currentSubject.id}
        {@const isUpcoming = subj.status !== 'active'}
        <button
          bind:this={tabEls[idx]}
          id="subj-tab-{subj.id}"
          type="button"
          class="subj-tab"
          class:subj-tab--soon={isUpcoming}
          role="tab"
          aria-selected={selected}
          aria-controls="learn-compact-panel"
          tabindex={selected ? 0 : -1}
          onclick={() => {
            selectedSubjectId = subj.id;
          }}
          onkeydown={(event) => handleTabKeydown(event, idx)}
        >
          {@render subjectIcon(subj.icon, 16)}
          <span>{subj.title}</span>
          {#if isUpcoming}
            <span class="subj-tab__soon-tag">{subj.statusLabel}</span>
          {/if}
        </button>
      {/each}
    </div>

    <div
      id="learn-compact-panel"
      class="compact-panel"
      role="tabpanel"
      aria-labelledby="subj-tab-{currentSubject.id}"
    >
      {#if currentSubject.status === 'active'}
        {@render startHereSection()}
        {#if currentSubject.id === 'math' && !isChildMode}
          {@render mathQuickJumpSection()}
        {/if}
        {@render trackRailSection(mathStageOnePreview)}
      {:else}
        <section class="soon-stage" aria-label="Upcoming subject preview">
          <span class="soon-stage__icon" aria-hidden="true">
            {@render subjectIcon(currentSubject.icon, 24)}
          </span>
          <div class="soon-stage__head">
            <h2 class="soon-stage__title">{currentSubject.title}</h2>
            <Badge tone="neutral" size="sm" label={currentSubject.statusLabel} />
          </div>
          <p class="soon-stage__desc">{currentSubject.description}</p>
          <div class="topic-pills">
            {#each currentSubject.previewCourses as topic (topic)}
              <span class="topic-pill">{topic}</span>
            {/each}
          </div>
          <div class="soon-stage__meta">{currentSubject.stages}</div>
          <div class="soon-stage__act">
            <Button
              variant="outline"
              size="md"
              onclick={() => {
                selectedSubjectId = 'math';
              }}
            >
              Back to Mathematics
            </Button>
          </div>
        </section>
      {/if}
    </div>
  {:else}
    {@render startHereSection()}

    <WorkspaceSection headingId="hub-heading" title="Subjects">
      {#snippet meta()}
        {activeSubjects.length} available &middot; {upcomingSubjects.length} coming soon
      {/snippet}

      <div class="hub-grid">
        {#each SUBJECTS as subj (subj.id)}
          {#if subj.status === 'active'}
            <a
              href={resolve('/learn/math')}
              class="hub-card hub-card--selected"
              onclick={() => trackCatalogClick('subject_card')}
            >
              <div class="hub-card__top">
                <span class="hub-card__icon" aria-hidden="true">
                  {@render subjectIcon(subj.icon, 19)}
                </span>
                <Badge tone="brand-solid" size="sm" label={subj.statusLabel} />
              </div>
              <div class="hub-card__name">{subj.title}</div>
              <p class="hub-card__desc">{subj.description}</p>
              <div class="hub-card__meta">Pre-K to Graduate &middot; 77 Math courses</div>
              <div class="hub-card__foot">
                <span>Browse all 77 Math courses</span>
                <ArrowRight size={15} strokeWidth={1.9} aria-hidden="true" />
              </div>
            </a>
          {:else}
            <article class="hub-card hub-card--soon">
              <div class="hub-card__top">
                <span class="hub-card__icon" aria-hidden="true">
                  {@render subjectIcon(subj.icon, 19)}
                </span>
                <Badge tone="neutral" size="sm" label={subj.statusLabel} />
              </div>
              <div class="hub-card__name">{subj.title}</div>
              <p class="hub-card__desc">{subj.description}</p>
              <div class="hub-card__foot">
                <span>{subj.stages}</span>
                <span class="hub-card__lock" aria-hidden="true">
                  <Lock size={13} strokeWidth={1.75} />
                </span>
              </div>
            </article>
          {/if}
        {/each}
      </div>
    </WorkspaceSection>

    {@render trackRailSection(mathStageOnePreview)}
  {/if}
</section>

{#if activeChild}
  <ExitLockModal
    open={exitModalOpen}
    lockMode={childExitLock}
    {allowSiblingSwitch}
    siblings={siblingProfiles}
    activeChildId={activeChild.id}
    onClose={() => {
      exitModalOpen = false;
    }}
  />
{/if}

<style>
  .learn-page {
    width: 100%;
    max-width: 980px;
    margin: 0 auto;
    padding: 4px 0 32px;
    display: flex;
    flex-direction: column;
    gap: 28px;
    min-width: 0;
  }

  .child-banner {
    background-color: var(--color-brand-subtle);
    border: 1.5px solid var(--color-brand-subtle-border);
    border-radius: var(--radius-lg);
    padding: 14px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .child-banner__left {
    display: flex;
    align-items: center;
    gap: 12px;
    flex: 1 1 260px;
    min-width: 0;
  }

  .child-banner__copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .child-banner__title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .child-banner__body {
    font-size: 13px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .track-footer-bar {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 15px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .track-footer-bar__copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .track-footer-bar__title {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text);
  }

  .track-footer-bar__sub {
    font-size: 13px;
    color: var(--color-text-muted);
  }

  /* Default layout: quiet 2x2 upcoming subjects shelf with mobile overflow guards */
  .shelf-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    min-width: 0;
  }

  .shelf-card {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    border-radius: 14px;
    padding: 15px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
  }

  .shelf-card__left {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    flex: 1 1 auto;
  }

  .shelf-card__icon {
    width: 38px;
    height: 38px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .shelf-card__copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .shelf-card__name {
    font-family: var(--font-display);
    font-size: 15.5px;
    font-weight: 600;
    color: var(--color-text-secondary);
    line-height: 1.25;
  }

  .shelf-card__stages {
    font-size: 12px;
    line-height: 1.35;
    color: var(--color-text-muted);
    overflow-wrap: anywhere;
  }

  .shelf-card__right {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-shrink: 0;
  }

  .shelf-card__lock,
  .hub-card__lock {
    color: var(--color-text-muted);
    display: inline-flex;
    align-items: center;
  }

  /* Compact layout: scrollable subject tabs + upcoming preview panel */
  .subj-tabs {
    display: flex;
    align-items: center;
    gap: 8px;
    overflow-x: auto;
    padding: 2px 0 4px;
    scrollbar-width: thin;
    max-width: 100%;
  }

  .subj-tab {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 42px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--color-border);
    background-color: var(--color-surface);
    color: var(--color-text);
    font-size: 13.5px;
    font-weight: 600;
    white-space: nowrap;
    flex-shrink: 0;
    transition:
      background-color 140ms ease,
      border-color 140ms ease,
      box-shadow 120ms ease;
  }

  .subj-tab:hover {
    background-color: var(--color-surface-hover);
  }

  .subj-tab:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .subj-tab--soon {
    background-color: var(--color-surface-subtle);
    border-color: var(--color-border-subtle);
    color: var(--color-text-secondary);
    font-weight: 500;
  }

  .subj-tab[aria-selected='true'] {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-border);
    color: var(--color-brand-subtle-fg);
    font-weight: 600;
    box-shadow:
      0 2px 0 0 var(--color-brand-soft-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .subj-tab--soon[aria-selected='true'] {
    background-color: var(--color-btn-outline-bg);
    border-color: var(--color-btn-outline-border);
    color: var(--color-text);
    box-shadow:
      0 2px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .subj-tab__soon-tag {
    font-size: 10.5px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: var(--radius-full);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    color: var(--color-text-muted);
    line-height: 1.1;
  }

  .compact-panel {
    display: flex;
    flex-direction: column;
    gap: 28px;
    min-width: 0;
  }

  .soon-stage {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 36px 26px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 14px;
  }

  .soon-stage__icon {
    width: 52px;
    height: 52px;
    border-radius: 14px;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .soon-stage__head {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .soon-stage__title {
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 700;
    color: var(--color-text);
  }

  .soon-stage__desc {
    font-size: 14.5px;
    line-height: 1.6;
    color: var(--color-text-secondary);
    max-width: 52ch;
  }

  .soon-stage__meta {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .topic-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: center;
  }

  .topic-pill {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 0 9px;
    border-radius: var(--radius-xs);
    font-size: 12px;
    font-weight: 500;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text-secondary);
  }

  .soon-stage__act {
    margin-top: 6px;
  }

  /* Browse layout: 3-column subject hub grid */
  .hub-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    min-width: 0;
  }

  .hub-card {
    border-radius: 14px;
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    text-align: left;
    height: 100%;
    min-width: 0;
    text-decoration: none;
    transition:
      border-color 140ms ease,
      box-shadow 140ms ease;
  }

  .hub-card:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .hub-card--selected {
    background-color: var(--color-surface);
    border: 1px solid var(--color-brand-focus-border);
    box-shadow: var(--shadow-sm);
    cursor: pointer;
  }

  .hub-card--selected:hover {
    border-color: var(--color-brand-border);
  }

  .hub-card--soon {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    cursor: default;
  }

  .hub-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .hub-card__icon {
    width: 38px;
    height: 38px;
    border-radius: var(--radius-sm);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .hub-card--selected .hub-card__icon {
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .hub-card--soon .hub-card__icon {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text-muted);
  }

  .hub-card__name {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text);
  }

  .hub-card--soon .hub-card__name {
    color: var(--color-text-secondary);
  }

  .hub-card__desc {
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .hub-card--soon .hub-card__desc {
    color: var(--color-text-muted);
  }

  .hub-card__meta {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .hub-card__foot {
    margin-top: auto;
    padding-top: 10px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .hub-card--selected .hub-card__foot {
    color: var(--color-brand-subtle-fg);
  }

  @media (max-width: 860px) {
    .hub-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 640px) {
    .learn-page {
      padding: 0 0 24px;
      gap: 22px;
    }

    .compact-panel {
      gap: 22px;
    }

    .shelf-grid,
    .hub-grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
    }

    .soon-stage {
      padding: 26px 18px;
    }

    .track-footer-bar :global(.btn),
    :global(.learn-guest-banner .alert__trailing),
    :global(.learn-guest-banner .alert__trailing .btn),
    .child-banner :global(.btn) {
      width: 100%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .subj-tab,
    .hub-card {
      transition: none;
    }
  }
</style>
