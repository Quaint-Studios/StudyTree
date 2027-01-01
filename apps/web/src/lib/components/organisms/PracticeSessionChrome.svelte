<script lang="ts" module>
  import type { LessonCompletionTier, LessonPracticeMode } from '#lib/domain/progress/index.ts';

  export type PracticeStageVariant = 'compact' | 'spacious';

  export interface PracticeNextLessonLink {
    readonly title: string;
    readonly href: string;
  }

  export interface PracticeFeedbackState {
    readonly tone: 'success' | 'miss';
    readonly title: string;
    readonly subtitle?: string;
    readonly nextLabel?: string;
    readonly isRetry?: boolean;
    readonly onNext?: () => void;
  }

  export interface PracticeUnifiedPromptState {
    readonly text: string;
    readonly headingId?: string;
    readonly isExample?: boolean;
    readonly exampleBadgeLabel?: string;
    readonly actionLabel?: string;
    readonly actionId?: string;
    readonly actionIcon?: 'book' | 'none';
    readonly actionHidden?: boolean;
    readonly actionAriaLabel?: string;
    readonly onAction?: () => void;
  }

  export interface PracticeCompletionState {
    readonly tier: LessonCompletionTier;
    readonly title: string;
    readonly kicker?: string;
    readonly body: string;
    readonly primaryLabel: string;
    readonly secondaryActionLabel?: string;
    readonly onPrimaryAction: () => void;
    readonly onSecondaryAction?: () => void;
    readonly practiceMode: LessonPracticeMode;
    readonly sessionNumber: number;
    readonly starPoolIndex?: number;
    readonly showGuestSave?: boolean;
  }
</script>

<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import { resolve } from '$app/paths';
  import { BookOpen, Check } from '@lucide/svelte';
  import type { RecordLessonCompletionInput } from '#lib/domain/progress/index.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import CelebrationVfx from '#lib/components/atoms/CelebrationVfx.svelte';
  import GuestSaveStrip from '#lib/components/molecules/GuestSaveStrip.svelte';
  import LessonFeedbackCard from '#lib/components/molecules/LessonFeedbackCard.svelte';
  import LessonHeader from '#lib/components/molecules/LessonHeader.svelte';

  type ProgressSyncStatus = 'idle' | 'saving' | 'saved' | 'error';

  type Props = {
    lessonId: string;
    title: string;
    mobileTitle?: string;
    meta: string;
    progressCurrent: number;
    progressTotal: number;
    progressAnimateSheen?: boolean;
    stageVariant?: PracticeStageVariant;
    isGuest?: boolean;
    activeChildName?: string | null;
    exitHref?: string;
    overviewHref?: string | null;
    courseHref?: string | null;
    courseTitle?: string | null;
    nextLesson?: PracticeNextLessonLink | null;
    headerRight?: Snippet;
    steadyMode?: boolean;
    highlightControlKey?: number;
    onToggleSteady?: (enabled: boolean) => void;
    feedback?: PracticeFeedbackState | null;
    completion?: PracticeCompletionState | null;
    unifiedPrompt?: PracticeUnifiedPromptState | null;
    promptExtraAction?: Snippet;
    promptBar?: Snippet;
    stage?: Snippet;
    answerZone?: Snippet;
    footerDock?: Snippet;
    overlay?: Snippet;
    class?: string;
  };

  const SAFE_MATH_PRACTICE_PATH_PATTERN =
    /^\/learn\/math\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\/practice$/;

  const FORBIDDEN_PATH_SEGMENTS: ReadonlySet<string> = new Set([
    '__proto__',
    'constructor',
    'prototype',
    'practice',
  ]);

  function hasControlOrWhitespaceChar(value: string): boolean {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code <= 0x20 || (code >= 0x7f && code <= 0x9f)) {
        return true;
      }
    }
    return false;
  }

  function normalizeSafeInternalPath(href: string, fallback: string): string {
    const trimmed = href.trim();
    if (
      trimmed.startsWith('/') &&
      !trimmed.startsWith('//') &&
      !trimmed.includes('\\') &&
      !trimmed.includes('..') &&
      !hasControlOrWhitespaceChar(trimmed)
    ) {
      return trimmed;
    }
    return fallback;
  }

  function splitInternalPath(path: string): { readonly pathname: string; readonly query: string } {
    const queryIndex = path.indexOf('?');
    if (queryIndex === -1) {
      return { pathname: path, query: '' };
    }
    return {
      pathname: path.slice(0, queryIndex),
      query: path.slice(queryIndex),
    };
  }

  function normalizeSafeNextLessonHref(href: string | null | undefined): string | null {
    if (typeof href !== 'string') {
      return null;
    }
    const trimmed = href.trim();
    if (
      !trimmed.startsWith('/learn/math/') ||
      trimmed.startsWith('//') ||
      trimmed.includes('\\') ||
      trimmed.includes('..') ||
      hasControlOrWhitespaceChar(trimmed)
    ) {
      return null;
    }
    const { pathname, query } = splitInternalPath(trimmed);
    if (!SAFE_MATH_PRACTICE_PATH_PATTERN.test(pathname)) {
      return null;
    }
    const segments = pathname.split('/');
    if (
      segments.length !== 6 ||
      FORBIDDEN_PATH_SEGMENTS.has(segments[3] ?? '') ||
      FORBIDDEN_PATH_SEGMENTS.has(segments[4] ?? '')
    ) {
      return null;
    }
    if (query.length > 0 && query !== '?from=learn') {
      return null;
    }
    return `${pathname}${query}`;
  }

  let {
    lessonId,
    title,
    mobileTitle,
    meta,
    progressCurrent,
    progressTotal,
    progressAnimateSheen = false,
    stageVariant = 'compact',
    isGuest = true,
    activeChildName = null,
    exitHref = '/learn',
    overviewHref = null,
    courseHref = null,
    courseTitle = null,
    nextLesson = null,
    headerRight,
    steadyMode,
    highlightControlKey = 0,
    onToggleSteady,
    feedback = null,
    completion = null,
    unifiedPrompt = null,
    promptExtraAction,
    promptBar,
    stage,
    answerZone,
    footerDock,
    overlay,
    class: className = '',
  }: Props = $props();

  const safeExitPath = $derived(normalizeSafeInternalPath(exitHref, '/learn'));
  const exitParts = $derived(splitInternalPath(safeExitPath));
  const exitPathname = $derived(exitParts.pathname);
  const resolvedExitHref = $derived(`${resolve(exitPathname as '/')}${exitParts.query}`);
  const isLearnHomeExit = $derived(exitPathname === '/learn' || exitPathname === '/');
  const isPlaytestExit = $derived(exitPathname === '/try');

  const safeNextLessonPath = $derived(
    nextLesson && !isPlaytestExit ? normalizeSafeNextLessonHref(nextLesson.href) : null,
  );
  const nextLessonParts = $derived(
    safeNextLessonPath ? splitInternalPath(safeNextLessonPath) : null,
  );
  const resolvedNextLessonHref = $derived(
    nextLessonParts ? `${resolve(nextLessonParts.pathname as '/')}${nextLessonParts.query}` : null,
  );
  const nextLessonTitle = $derived(nextLesson?.title.trim() ?? '');

  const safeCoursePath = $derived(
    courseHref ? splitInternalPath(normalizeSafeInternalPath(courseHref, '')).pathname : '',
  );
  const normalizedCourseTitle = $derived(courseTitle?.trim() ?? '');
  const isCourseExit = $derived(safeCoursePath.length > 0 && exitPathname === safeCoursePath);
  const isCourseLessonExit = $derived(
    safeCoursePath.length > 0 && exitPathname.startsWith(`${safeCoursePath}/`),
  );
  const useCourseCompletionExit = $derived(
    isCourseExit || (resolvedNextLessonHref === null && isCourseLessonExit),
  );
  const completionExitHref = $derived(
    useCourseCompletionExit && safeCoursePath.length > 0
      ? resolve(safeCoursePath as '/')
      : resolvedExitHref,
  );
  const completionExitLabel = $derived(
    isPlaytestExit
      ? 'Back to Parent Guide'
      : isLearnHomeExit
        ? 'Back to Learn'
        : useCourseCompletionExit && normalizedCourseTitle.length > 0
          ? `Back to ${normalizedCourseTitle}`
          : 'Lesson Overview',
  );

  const isFeedback = $derived(feedback !== null);
  const isComplete = $derived(completion !== null);
  const isTrickyCompletion = $derived(completion?.tier === 'tricky');
  const completionVfxKind = $derived<'stars' | 'ring' | 'none'>(
    completion === null
      ? 'none'
      : completion.tier === 'strong' || completion.tier === 'graduate'
        ? 'stars'
        : completion.tier === 'growing'
          ? 'ring'
          : 'none',
  );
  const showNextLessonPrimary = $derived(
    resolvedNextLessonHref !== null && completion?.tier === 'strong',
  );
  const showNextLessonSecondary = $derived(
    resolvedNextLessonHref !== null && completion?.tier === 'growing',
  );
  const completionSessionKey = $derived(
    completion !== null ? `${lessonId}:${completion.sessionNumber}` : null,
  );
  const syncTargetKey = $derived(
    !isGuest && completionSessionKey !== null ? completionSessionKey : null,
  );

  let completionVfxKey = $state(0);
  let progressSyncStatus = $state<ProgressSyncStatus>('idle');

  let syncAbortController: AbortController | null = null;
  let lastCompletedSessionKey: string | null = null;
  let lastSyncedSessionKey: string | null = null;
  let pendingSyncPayload: RecordLessonCompletionInput | null = null;

  function abortProgressSync() {
    if (syncAbortController !== null) {
      syncAbortController.abort();
      syncAbortController = null;
    }
  }

  function resetProgressSync() {
    abortProgressSync();
    progressSyncStatus = 'idle';
    pendingSyncPayload = null;
  }

  async function syncLessonProgress(
    payload: RecordLessonCompletionInput,
    sessionKey: string,
  ): Promise<void> {
    if (isGuest || typeof fetch !== 'function') {
      return;
    }

    abortProgressSync();
    const controller = new AbortController();
    syncAbortController = controller;
    pendingSyncPayload = payload;
    progressSyncStatus = 'saving';

    try {
      const response = await fetch(resolve('/learn/progress'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (controller.signal.aborted || syncTargetKey !== sessionKey) {
        return;
      }

      progressSyncStatus = response.ok ? 'saved' : 'error';
    } catch {
      if (controller.signal.aborted || syncTargetKey !== sessionKey) {
        return;
      }

      progressSyncStatus = 'error';
    } finally {
      if (syncAbortController === controller) {
        syncAbortController = null;
      }
    }
  }

  function handleRetryProgressSync() {
    const targetKey = syncTargetKey;
    if (targetKey === null || pendingSyncPayload === null) {
      return;
    }
    void syncLessonProgress(pendingSyncPayload, targetKey);
  }

  // Abort any in-flight progress save only when the session chrome unmounts.
  $effect(() => {
    return () => {
      abortProgressSync();
    };
  });

  // Fire completion VFX once per finished session without retriggering on unrelated prop updates.
  $effect(() => {
    const sessionKey = completionSessionKey;
    if (sessionKey === null) {
      return;
    }

    untrack(() => {
      if (lastCompletedSessionKey !== sessionKey) {
        lastCompletedSessionKey = sessionKey;
        completionVfxKey += 1;
      }
    });
  });

  // Sync authenticated completion once per finished session, resetting/aborting only when
  // leaving completion, switching to guest mode, or entering a new finished session.
  $effect(() => {
    const targetKey = syncTargetKey;

    if (targetKey === null) {
      untrack(() => {
        resetProgressSync();
      });
      return;
    }

    untrack(() => {
      const activeCompletion = completion;
      if (activeCompletion === null) {
        resetProgressSync();
        return;
      }

      if (lastSyncedSessionKey !== targetKey) {
        lastSyncedSessionKey = targetKey;
        const payload: RecordLessonCompletionInput = {
          lessonId,
          completionTier: activeCompletion.tier,
          practiceMode: activeCompletion.practiceMode,
        };
        void syncLessonProgress(payload, targetKey);
      }
    });
  });
</script>

{#snippet renderUnifiedPrompt(prompt: PracticeUnifiedPromptState)}
  <div class="unified-prompt-left">
    {#if prompt.isExample}
      <span class="unified-example-pill" data-example-pill="true">
        {prompt.exampleBadgeLabel ?? 'Example'}
      </span>
    {/if}
    <h2
      id={prompt.headingId}
      class="unified-prompt-heading"
      class:unified-prompt-heading--example={prompt.isExample}
      tabindex="-1"
      aria-live={prompt.isExample ? 'polite' : undefined}
    >
      {prompt.text}
    </h2>
  </div>
  <div class="unified-prompt-actions">
    {#if prompt.actionLabel && prompt.onAction}
      <Button
        variant="outline"
        size="md"
        id={prompt.actionId}
        class="unified-prompt-action-btn {prompt.actionHidden
          ? 'unified-prompt-action-btn--hidden'
          : ''}"
        aria-label={prompt.actionAriaLabel}
        aria-hidden={prompt.actionHidden ? 'true' : undefined}
        tabindex={prompt.actionHidden ? -1 : undefined}
        onclick={prompt.actionHidden ? undefined : prompt.onAction}
      >
        {#if prompt.actionIcon === 'book'}
          <BookOpen size={15} strokeWidth={2.1} aria-hidden="true" />
        {/if}
        <span>{prompt.actionLabel}</span>
      </Button>
    {/if}
    {#if promptExtraAction}
      {@render promptExtraAction()}
    {/if}
  </div>
{/snippet}

<div class="practice-session-chrome {className}" data-stage-variant={stageVariant}>
  <h1 class="sr-only">{title}</h1>

  <LessonHeader
    {title}
    {mobileTitle}
    {meta}
    current={progressCurrent}
    total={progressTotal}
    {steadyMode}
    exitHref={safeExitPath}
    {overviewHref}
    animateSheen={progressAnimateSheen}
    {highlightControlKey}
    {onToggleSteady}
    rightControls={headerRight}
  />

  <div class="lesson-shell">
    {#if isComplete && completion}
      <main class="complete-screen" aria-labelledby="complete-heading">
        <div class="complete-badge" class:complete-badge--tricky={isTrickyCompletion}>
          {#if isTrickyCompletion}
            <svg
              class="complete-sprout"
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z"
                stroke="currentColor"
                stroke-width="2.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <circle cx="18" cy="7" r="2.5" fill="currentColor" />
            </svg>
          {:else}
            <span class="complete-check-icon" aria-hidden="true">
              <Check size={30} strokeWidth={2.6} />
            </span>
          {/if}

          {#if completionVfxKind === 'stars'}
            <CelebrationVfx
              kind="stars"
              spreadMode="random-precomputed"
              poolIndex={completion.starPoolIndex ?? 0}
              triggerKey={completionVfxKey}
            />
          {:else if completionVfxKind === 'ring'}
            <CelebrationVfx kind="ring" triggerKey={completionVfxKey} />
          {/if}
        </div>

        {#if completion.kicker}
          <span class="complete-kicker">{completion.kicker}</span>
        {/if}

        <h2 id="complete-heading" class="complete-title">{completion.title}</h2>
        <p class="complete-body">{completion.body}</p>

        <div
          class="complete-actions"
          class:complete-actions--with-next={showNextLessonPrimary || showNextLessonSecondary}
        >
          {#if showNextLessonPrimary && resolvedNextLessonHref}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              href={resolvedNextLessonHref}
              class="complete-actions__primary complete-actions__next"
              aria-label={nextLessonTitle ? `Next Lesson: ${nextLessonTitle}` : undefined}
            >
              Next Lesson
            </Button>
            <Button variant="outline" size="md" fullWidth onclick={completion.onPrimaryAction}>
              {completion.primaryLabel}
            </Button>
            <Button variant="outline" size="md" fullWidth href={completionExitHref}>
              {completionExitLabel}
            </Button>
          {:else if showNextLessonSecondary && resolvedNextLessonHref}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              class="complete-actions__primary"
              onclick={completion.onPrimaryAction}
            >
              {completion.primaryLabel}
            </Button>
            <Button
              variant="outline"
              size="md"
              fullWidth
              href={resolvedNextLessonHref}
              aria-label={nextLessonTitle ? `Next Lesson: ${nextLessonTitle}` : undefined}
            >
              Next Lesson
            </Button>
            <Button variant="outline" size="md" fullWidth href={completionExitHref}>
              {completionExitLabel}
            </Button>
          {:else}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              class="complete-actions__primary"
              onclick={completion.onPrimaryAction}
            >
              {completion.primaryLabel}
            </Button>
            {#if completion.secondaryActionLabel && completion.onSecondaryAction}
              <Button variant="outline" size="md" fullWidth onclick={completion.onSecondaryAction}>
                {completion.secondaryActionLabel}
              </Button>
              <Button variant="outline" size="md" fullWidth href={completionExitHref}>
                {completionExitLabel}
              </Button>
            {:else}
              <Button
                variant="outline"
                size="md"
                fullWidth
                class="complete-actions__solo-secondary"
                href={completionExitHref}
              >
                {completionExitLabel}
              </Button>
            {/if}
          {/if}
        </div>

        {#if isGuest && completion.showGuestSave !== false}
          <GuestSaveStrip
            {lessonId}
            completionTier={completion.tier}
            practiceMode={completion.practiceMode}
            sessionNumber={completion.sessionNumber}
          />
        {:else if !isGuest && progressSyncStatus !== 'idle'}
          <div class="complete-sync" role="status" aria-live="polite">
            {#if progressSyncStatus === 'saving'}
              <span class="complete-sync__text">Saving progress...</span>
            {:else if progressSyncStatus === 'saved'}
              <span class="complete-sync__icon" aria-hidden="true">
                <Check size={14} strokeWidth={2.25} />
              </span>
              <span class="complete-sync__text complete-sync__text--saved">
                {#if activeChildName}
                  Saved to {activeChildName}'s profile. Your parent or guardian can see your
                  progress.
                {:else}
                  Progress saved to your account.
                {/if}
              </span>
            {:else if progressSyncStatus === 'error'}
              <span class="complete-sync__text">Could not save progress right now.</span>
              <button type="button" class="complete-sync__retry" onclick={handleRetryProgressSync}>
                Retry save
              </button>
            {/if}
          </div>
        {/if}
      </main>
    {:else if footerDock}
      <main
        class="lesson-main lesson-main--docked"
        class:lesson-main--spacious={stageVariant === 'spacious'}
        aria-label={title}
      >
        <div class="docked-stage-column">
          {#if unifiedPrompt}
            <div class="prompt-bar prompt-bar--docked" data-unified-prompt="true">
              {@render renderUnifiedPrompt(unifiedPrompt)}
            </div>
          {:else if promptBar}
            <div class="prompt-bar prompt-bar--docked">
              {@render promptBar()}
            </div>
          {/if}

          {#if stage}
            <div class="stage-slot stage-slot--docked">
              {@render stage()}
            </div>
          {/if}
        </div>

        <div class="footer-dock-slot">
          {@render footerDock()}
        </div>
      </main>
    {:else}
      <main
        class="lesson-main"
        class:lesson-main--spacious={stageVariant === 'spacious'}
        aria-label={title}
      >
        {#if unifiedPrompt}
          <div class="prompt-bar" data-unified-prompt="true">
            {@render renderUnifiedPrompt(unifiedPrompt)}
          </div>
        {:else if promptBar}
          <div class="prompt-bar">
            {@render promptBar()}
          </div>
        {/if}

        {#if stage}
          <div class="stage-slot">
            {@render stage()}
          </div>
        {/if}

        <div class="answer-slot" class:answer-slot--feedback={isFeedback}>
          <div class="keypad-slot">
            {#if answerZone}
              {@render answerZone()}
            {/if}
          </div>

          {#if isFeedback && feedback}
            <div class="landscape-feedback">
              <LessonFeedbackCard
                variant="inline"
                visible={true}
                tone={feedback.tone}
                title={feedback.title}
                subtitle={feedback.subtitle}
                nextLabel={feedback.nextLabel ?? 'Next'}
                isRetry={feedback.isRetry ?? false}
                onNext={feedback.onNext}
              />
            </div>
          {/if}
        </div>
      </main>

      <LessonFeedbackCard
        variant="sheet"
        visible={isFeedback}
        tone={feedback?.tone ?? 'success'}
        title={feedback?.title ?? ''}
        subtitle={feedback?.subtitle}
        nextLabel={feedback?.nextLabel ?? 'Next'}
        isRetry={feedback?.isRetry ?? false}
        onNext={feedback?.onNext}
      />
    {/if}
  </div>

  {#if overlay}
    {@render overlay()}
  {/if}
</div>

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

  .practice-session-chrome {
    min-height: 100svh;
    width: 100%;
    display: flex;
    flex-direction: column;
    background-color: var(--color-bg);
    color: var(--color-text);
  }

  .lesson-shell {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .lesson-main {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    padding: 18px 20px 14px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .lesson-main--spacious {
    max-width: 760px;
    padding: 14px 24px 20px;
    gap: 14px;
  }

  .lesson-main--docked {
    max-width: none;
    padding: 0;
    gap: 0;
    justify-content: flex-start;
  }

  .docked-stage-column {
    flex: 1 1 auto;
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
    padding: 14px 24px 20px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 14px;
    min-height: 0;
  }

  .prompt-bar--docked {
    height: auto;
    min-height: 44px;
    margin-bottom: 0;
    justify-content: space-between;
  }

  .unified-prompt-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
    flex: 1 1 auto;
  }

  .unified-example-pill {
    display: inline-flex;
    align-items: center;
    min-height: 28px;
    padding: 3px 11px;
    border-radius: var(--radius-full);
    background-color: var(--av-sage-bg);
    border: 1px solid var(--av-sage-bd);
    color: var(--av-sage-fg);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .unified-prompt-heading {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    line-height: 1.24;
    letter-spacing: -0.015em;
    color: var(--color-text);
    text-align: left;
    min-width: 0;
    margin: 0;
  }

  .unified-prompt-heading:focus {
    outline: none;
  }

  .unified-prompt-heading:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 4px;
    border-radius: 6px;
  }

  .unified-prompt-heading--example {
    font-size: 19px;
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .unified-prompt-actions {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .unified-prompt-actions :global(.unified-prompt-action-btn) {
    min-height: 44px;
    min-width: 44px;
    height: 44px;
    padding: 0 14px 2px;
    font-size: 14px;
    font-weight: 600;
  }

  .unified-prompt-actions :global(.unified-prompt-action-btn--hidden) {
    visibility: hidden;
    pointer-events: none;
  }

  .stage-slot--docked {
    margin-bottom: 0;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }

  .footer-dock-slot {
    width: 100%;
    flex-shrink: 0;
    margin-top: auto;
  }

  .practice-session-chrome[data-stage-variant='spacious'] :global(.lesson-header__meta),
  .practice-session-chrome[data-stage-variant='spacious'] :global(.overview-link),
  .practice-session-chrome[data-stage-variant='spacious'] :global(.progress-count),
  .practice-session-chrome[data-stage-variant='spacious'] .complete-sync,
  .practice-session-chrome[data-stage-variant='spacious'] .complete-sync__retry,
  .practice-session-chrome[data-stage-variant='spacious'] :global(.guest-strip__status),
  .practice-session-chrome[data-stage-variant='spacious'] :global(.guest-strip__checkbox),
  .practice-session-chrome[data-stage-variant='spacious'] :global(.guest-strip__error),
  .practice-session-chrome[data-stage-variant='spacious'] :global(.guest-strip__note) {
    font-size: 14px;
  }

  .practice-session-chrome[data-stage-variant='spacious'] :global(.guest-strip__row .btn) {
    min-height: 44px;
    font-size: 14px;
  }

  .complete-kicker {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    padding: 4px 12px;
    border-radius: var(--radius-full);
  }

  .prompt-bar {
    width: 100%;
    height: 44px;
    margin-bottom: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-shrink: 0;
  }

  .lesson-main--spacious .prompt-bar {
    height: auto;
    min-height: 44px;
    margin-bottom: 0;
  }

  .stage-slot {
    width: 100%;
    flex-shrink: 0;
    margin-bottom: 36px;
  }

  .lesson-main--spacious .stage-slot {
    margin-bottom: 0;
  }

  .answer-slot {
    width: 100%;
    flex-shrink: 0;
  }

  .keypad-slot {
    width: 100%;
  }

  .landscape-feedback {
    display: none;
  }

  .complete-screen {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 28px 20px;
    gap: 16px;
    max-width: 480px;
    width: 100%;
    margin: 0 auto;
  }

  .complete-badge {
    width: 64px;
    height: 64px;
    border-radius: var(--radius-full);
    background-color: var(--color-btn-selected-bg);
    border: 1.5px solid var(--color-btn-selected-border);
    color: var(--color-success-icon);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }

  .complete-badge--tricky {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-dot);
  }

  .complete-check-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .complete-check-icon :global(svg path) {
    stroke-dasharray: 28;
    stroke-dashoffset: 28;
    animation: draw-complete-check 320ms cubic-bezier(0.22, 1, 0.36, 1) 80ms forwards;
  }

  @keyframes draw-complete-check {
    to {
      stroke-dashoffset: 0;
    }
  }

  .complete-sprout {
    display: block;
  }

  .complete-title {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .complete-body {
    font-size: 15px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 42ch;
  }

  .complete-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
    max-width: 360px;
    margin-top: 6px;
  }

  .complete-actions :global(.complete-actions__primary) {
    grid-column: 1 / -1;
    min-height: 52px;
    height: 52px;
  }

  .complete-actions :global(.complete-actions__solo-secondary) {
    grid-column: 1 / -1;
  }

  .complete-sync {
    min-height: 22px;
    margin-top: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
  }

  .complete-sync__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-success-icon);
    flex-shrink: 0;
  }

  .complete-sync__text--saved {
    color: var(--color-text-secondary);
  }

  .complete-sync__retry {
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
    transition: opacity var(--transition-fast);
  }

  .complete-sync__retry:hover {
    opacity: 0.85;
  }

  .complete-sync__retry:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  @media (max-width: 640px) {
    .lesson-main {
      max-width: 100%;
      padding: 14px 16px 12px;
    }

    .lesson-main--spacious {
      padding: 10px 14px 12px;
      gap: 10px;
    }

    .lesson-main--docked {
      padding: 0;
      gap: 0;
    }

    .docked-stage-column {
      padding: 8px 14px 10px;
      gap: 8px;
      justify-content: flex-start;
    }

    .prompt-bar--docked {
      min-height: 44px;
    }

    .unified-prompt-left {
      gap: 7px;
      flex-wrap: wrap;
    }

    .unified-prompt-heading {
      font-size: 18px;
      line-height: 1.2;
    }

    .unified-prompt-heading--example {
      font-size: 15.5px;
      line-height: 1.24;
    }

    .unified-prompt-actions :global(.unified-prompt-action-btn) {
      padding: 0 11px 2px;
      font-size: 13.5px;
    }

    .stage-slot--docked {
      flex: 1 1 auto;
    }

    .prompt-bar {
      height: 44px;
      margin-bottom: 8px;
      gap: 6px;
    }

    .lesson-main--spacious .prompt-bar {
      height: auto;
      min-height: 44px;
      margin-bottom: 0;
    }

    .stage-slot {
      margin-bottom: 32px;
    }

    .lesson-main--spacious .stage-slot {
      margin-bottom: 0;
    }

    .complete-title {
      font-size: 26px;
    }
  }

  @media (max-width: 400px) {
    .complete-actions {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .lesson-main {
      max-width: 790px;
      padding: 6px 18px 10px;
      display: grid;
      grid-template-rows: 44px 240px;
      grid-template-columns: 1.15fr 0.85fr;
      align-content: center;
      align-items: center;
      column-gap: 22px;
      row-gap: 8px;
    }

    .lesson-main--spacious:not(.lesson-main--docked) {
      max-width: 844px;
      padding: 6px 16px 8px;
      grid-template-rows: auto minmax(0, 1fr);
      grid-template-columns: minmax(0, 1.32fr) minmax(0, 0.68fr);
      column-gap: 16px;
      row-gap: 8px;
    }

    .practice-session-chrome[data-stage-variant='spacious'] :global(.lesson-header__top) {
      min-height: 46px;
      padding: 1px 16px;
    }

    .practice-session-chrome[data-stage-variant='spacious'] :global(.lesson-header__meta) {
      display: none;
    }

    .practice-session-chrome[data-stage-variant='spacious'] :global(.lesson-header__progress) {
      padding: 0 16px 5px;
    }

    .prompt-bar {
      grid-column: 1 / -1;
      height: 44px;
      margin-bottom: 0;
    }

    .stage-slot {
      margin-bottom: 0;
      min-width: 0;
    }

    .lesson-main--spacious:not(.lesson-main--docked) .stage-slot {
      height: 100%;
      min-height: 0;
      display: flex;
      align-items: center;
    }

    .answer-slot {
      height: 100%;
      min-width: 0;
      display: flex;
      align-items: center;
    }

    .answer-slot--feedback .keypad-slot {
      display: none;
    }

    .answer-slot--feedback .landscape-feedback {
      display: block;
      width: 100%;
    }

    .lesson-main--docked {
      flex: 1 1 auto;
      min-height: 0;
      max-width: 100%;
      padding: 6px 14px 8px;
      display: grid;
      grid-template-columns: minmax(420px, 1.32fr) minmax(240px, 0.68fr);
      grid-template-rows: 44px minmax(0, 1fr) 134px;
      grid-template-areas:
        'prompt controls'
        'visual controls'
        'visual dock';
      align-content: stretch;
      align-items: stretch;
      column-gap: 14px;
      row-gap: 6px;
      overflow: hidden;
    }

    .lesson-main--docked .docked-stage-column,
    .lesson-main--docked .stage-slot--docked {
      display: contents;
    }

    .lesson-main--docked .prompt-bar--docked {
      grid-area: prompt;
      min-height: 44px;
      height: 44px;
      justify-content: space-between;
      padding: 0 4px;
    }

    .lesson-main--docked .unified-prompt-heading {
      font-size: 16.5px;
      line-height: 1.18;
    }

    .lesson-main--docked .unified-prompt-heading--example {
      font-size: 15px;
      line-height: 1.18;
    }

    .lesson-main--docked .unified-prompt-actions :global(.unified-prompt-action-btn) {
      min-height: 44px;
      height: 44px;
      padding: 0 12px 2px;
      font-size: 13.5px;
    }

    .lesson-main--docked .footer-dock-slot {
      grid-area: dock;
      height: 134px;
      margin: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .complete-sync__retry {
      transition: none;
    }

    .complete-check-icon :global(svg path) {
      animation: none;
      stroke-dasharray: none;
      stroke-dashoffset: 0;
    }
  }
</style>
