<script lang="ts">
  import { goto, refreshAll } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { Download, Plus } from '@lucide/svelte';
  import {
    getCourseProgressRollup,
    READY_MATH_LESSONS,
  } from '#lib/domain/curriculum/ready-lessons.ts';
  import type { ChildProfileSummary } from '#lib/domain/family/index.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ChildAvatar from '#lib/components/atoms/ChildAvatar.svelte';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';
  import ChildCreateForm from '#lib/components/organisms/family/ChildCreateForm.svelte';

  export type FamilyChildItem = ChildProfileSummary & {
    readonly lessonProgressById: Record<string, LessonProgressSummary>;
  };

  type Props = {
    childrenList: readonly FamilyChildItem[];
    maxChildren: number;
    parentEmail: string;
    busyAction: string | null;
    onBusyChange: (action: string | null) => void;
    onDeleteChild: (child: FamilyChildItem) => void;
    createChildError: string | null;
    deleteChildError: string | null;
    createChildMessage: string | null;
    deleteChildMessage: string | null;
    readyLessonIds?: readonly string[];
  };

  let {
    childrenList,
    maxChildren,
    parentEmail,
    busyAction,
    onBusyChange,
    onDeleteChild,
    createChildError,
    deleteChildError,
    createChildMessage,
    deleteChildMessage,
    readyLessonIds,
  }: Props = $props();

  let showAddChildForm = $state(false);
  let switchingChildId = $state<string | null>(null);
  let switchError = $state<string | null>(null);

  const DEFAULT_READY_LESSON_IDS: readonly string[] = READY_MATH_LESSONS.map((lesson) => lesson.id);

  const atChildLimit = $derived(childrenList.length >= maxChildren);
  const trackedLessonIds = $derived(readyLessonIds ?? DEFAULT_READY_LESSON_IDS);
  const progressRowLabel = $derived(
    trackedLessonIds.length === 1 ? 'Stage 1 | Subitizing' : 'Mathematics progress',
  );

  function getChildProgressBadgeLabel(
    progressById: Record<string, LessonProgressSummary>,
  ): string | null {
    const rollup = getCourseProgressRollup(trackedLessonIds, progressById);
    if (rollup.completedCount === 0) {
      return null;
    }
    if (rollup.totalReadyCount > 1) {
      return `${rollup.completedCount} of ${rollup.totalReadyCount} lessons completed`;
    }
    return rollup.status === 'mastered' ? 'Completed' : 'Practiced';
  }

  async function handlePracticeAsChild(childId: string) {
    if (switchingChildId !== null) return;
    switchingChildId = childId;
    switchError = null;

    try {
      const response = await fetch(resolve('/family/switch'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'child', childId }),
      });

      if (!response.ok) {
        let message = 'Could not switch to that child profile right now.';
        try {
          const payload = (await response.json()) as { error?: unknown };
          if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
            message = payload.error;
          }
        } catch {
          // Keep fallback error when payload is unavailable.
        }
        switchError = message;
        return;
      }

      await goto(resolve('/learn'));
      await refreshAll();
    } catch {
      switchError = 'Could not switch to that child profile right now. Please try again.';
    } finally {
      switchingChildId = null;
    }
  }
</script>

<SectionCard
  elevated
  headingId="child-profiles-heading"
  title="Child learning profiles"
  description="Each child gets their own calm progress tracker inside your private database. Zero emails, photos, or numeric scores."
  headerNote="Each device can stay signed into a different child profile at the same time."
>
  {#snippet headerAction()}
    <Button
      type="button"
      variant="primary"
      size="sm"
      disabled={atChildLimit}
      aria-expanded={showAddChildForm}
      onclick={() => {
        showAddChildForm = !showAddChildForm;
      }}
    >
      <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
      <span>Add child profile</span>
    </Button>
  {/snippet}

  {#if createChildError}
    <AlertBanner tone="error" compact message={createChildError} />
  {:else if deleteChildError}
    <AlertBanner tone="error" compact message={deleteChildError} />
  {:else if switchError}
    <AlertBanner tone="error" compact message={switchError} />
  {:else if createChildMessage}
    <AlertBanner tone="success" compact message={createChildMessage} />
  {:else if deleteChildMessage}
    <AlertBanner tone="success" compact message={deleteChildMessage} />
  {/if}

  {#if showAddChildForm}
    <ChildCreateForm
      {parentEmail}
      {busyAction}
      {onBusyChange}
      onClose={() => {
        showAddChildForm = false;
      }}
    />
  {/if}

  {#if childrenList.length === 0}
    <p class="empty-children">
      No child profiles yet. Select Add child profile above to create one.
    </p>
  {:else}
    <div class="child-grid">
      {#each childrenList as child (child.id)}
        {@const progressBadge = getChildProgressBadgeLabel(child.lessonProgressById)}
        <article class="child-card">
          <div class="child-card__top">
            <div class="child-card__id">
              <ChildAvatar icon={child.avatarIcon} color={child.avatarColor} size="md" />
              <div class="child-card__meta-wrap">
                <h3 class="child-card__name">{child.nickname}</h3>
                <div class="child-card__meta">Under 13 | Analytics off</div>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              size="xs"
              disabled={switchingChildId !== null}
              onclick={() => void handlePracticeAsChild(child.id)}
            >
              {switchingChildId === child.id ? 'Switching...' : `Practice as ${child.nickname}`}
            </Button>
          </div>

          <div class="child-progress-row">
            <span class="child-progress-row__label">{progressRowLabel}</span>
            {#if progressBadge}
              <Badge tone="brand-soft" size="sm" label={progressBadge} />
            {:else}
              <Badge tone="neutral" size="sm" label="Not started yet" />
            {/if}
          </div>

          <div class="child-card__actions">
            <Button
              href={resolve('/family/export/[childId]', { childId: child.id })}
              download="studytree-child-export.json"
              variant="outline"
              size="xs"
              data-sveltekit-reload
            >
              <Download size={13} strokeWidth={1.9} aria-hidden="true" />
              <span>Export JSON</span>
            </Button>

            <Button
              type="button"
              variant="danger-outline"
              size="xs"
              onclick={() => {
                onDeleteChild(child);
              }}
            >
              Delete profile
            </Button>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</SectionCard>

<style>
  .empty-children {
    font-size: 13.5px;
    color: var(--color-text-muted);
  }

  .child-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  .child-card {
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-width: 0;
  }

  .child-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .child-card__id {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    flex: 1 1 140px;
  }

  .child-card__meta-wrap {
    min-width: 0;
  }

  .child-card__name {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .child-card__meta {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .child-progress-row {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border-subtle);
    border-radius: var(--radius-sm);
    padding: 10px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
  }

  .child-progress-row__label {
    font-weight: 500;
    color: var(--color-text-secondary);
  }

  .child-card__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 8px;
    border-top: 1px solid var(--color-border-subtle);
  }

  @media (max-width: 780px) {
    .child-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
</style>
