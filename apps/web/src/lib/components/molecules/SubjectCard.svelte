<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowRight, BookOpen, Brush, Compass, FlaskConical, Pi } from '@lucide/svelte';
  import type {
    CurriculumSubject,
    SubjectIconKey,
    SubjectStatus,
  } from '#lib/domain/curriculum/catalog.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';

  type Props = {
    title: string;
    description: string;
    icon: SubjectIconKey;
    status?: SubjectStatus;
    statusLabel?: string;
    stages?: string;
    previewCourses?: readonly string[];
    href?: CurriculumSubject['href'];
    ctaLabel?: string;
    class?: string;
  };

  let {
    title,
    description,
    icon,
    status = 'upcoming',
    statusLabel,
    stages,
    previewCourses = [],
    href = null,
    ctaLabel,
    class: className = '',
  }: Props = $props();

  const resolvedStatusLabel = $derived(
    statusLabel ?? (status === 'active' ? 'In Progress' : 'Soon'),
  );
  const resolvedCtaLabel = $derived(ctaLabel ?? `Learn ${title}`);
  const activeHref = $derived(resolve(href ?? '/learn'));
  const iconSize = $derived(status === 'active' ? 22 : 20);
</script>

{#if status === 'active'}
  <article class="subj-spotlight {className}">
    <div class="subj-spotlight__body">
      <div class="subj-spotlight__head">
        <span class="subj-icon" aria-hidden="true">
          {#if icon === 'pi'}
            <Pi size={iconSize} strokeWidth={1.75} />
          {:else if icon === 'flask'}
            <FlaskConical size={iconSize} strokeWidth={1.75} />
          {:else if icon === 'book-open'}
            <BookOpen size={iconSize} strokeWidth={1.75} />
          {:else if icon === 'compass'}
            <Compass size={iconSize} strokeWidth={1.75} />
          {:else}
            <Brush size={iconSize} strokeWidth={1.75} />
          {/if}
        </span>
        <h3 class="subj-spotlight__title">{title}</h3>
        <Badge tone="brand-solid" size="sm" label={resolvedStatusLabel} />
      </div>

      <p class="subj-desc">{description}</p>

      {#if previewCourses.length > 0}
        <div class="subj-pills">
          {#each previewCourses as course (course)}
            <span class="topic-pill">{course}</span>
          {/each}
        </div>
      {/if}

      {#if stages}
        <div class="subj-stage">{stages}</div>
      {/if}
    </div>

    <div class="subj-spotlight__cta">
      <Button variant="primary" size="md" href={activeHref}>
        <span>{resolvedCtaLabel}</span>
        <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
      </Button>
    </div>
  </article>
{:else}
  <article class="subj-card {className}">
    <div class="subj-card__top">
      <div class="subj-card__head">
        <span class="subj-icon subj-icon--quiet" aria-hidden="true">
          {#if icon === 'pi'}
            <Pi size={iconSize} strokeWidth={1.75} />
          {:else if icon === 'flask'}
            <FlaskConical size={iconSize} strokeWidth={1.75} />
          {:else if icon === 'book-open'}
            <BookOpen size={iconSize} strokeWidth={1.75} />
          {:else if icon === 'compass'}
            <Compass size={iconSize} strokeWidth={1.75} />
          {:else}
            <Brush size={iconSize} strokeWidth={1.75} />
          {/if}
        </span>
        <h3 class="subj-card__title">{title}</h3>
      </div>
      <Badge tone="neutral" size="sm" label={resolvedStatusLabel} />
    </div>

    <p class="subj-card__desc">{description}</p>

    {#if previewCourses.length > 0 || stages}
      <div class="subj-card__foot">
        {#if previewCourses.length > 0}
          <div class="subj-pills">
            {#each previewCourses as course (course)}
              <span class="topic-pill">{course}</span>
            {/each}
          </div>
        {/if}

        {#if stages}
          <div class="subj-stage">{stages}</div>
        {/if}
      </div>
    {/if}
  </article>
{/if}

<style>
  .subj-spotlight {
    background-color: var(--color-surface);
    border: 1px solid var(--color-brand-focus-border);
    border-radius: var(--radius-lg);
    padding: 28px;
    box-shadow: var(--shadow-sm);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-lg);
  }

  .subj-spotlight__body {
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    flex: 1 1 auto;
    min-width: 0;
  }

  .subj-spotlight__head {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    flex-wrap: wrap;
  }

  .subj-icon {
    width: 44px;
    height: 44px;
    border-radius: var(--radius-md);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .subj-icon--quiet {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    color: var(--color-text-muted);
  }

  .subj-spotlight__title {
    font-family: var(--font-display);
    font-size: var(--font-size-2xl);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .subj-desc {
    font-size: 0.90625rem;
    line-height: 1.6;
    color: var(--color-text-secondary);
    max-width: 60ch;
  }

  .subj-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .topic-pill {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 0 9px;
    border-radius: var(--radius-xs);
    font-size: var(--font-size-xs);
    font-weight: 500;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    color: var(--color-text-secondary);
  }

  .subj-stage {
    font-size: 0.78125rem;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .subj-spotlight__cta {
    flex-shrink: 0;
  }

  .subj-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: var(--space-lg);
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
    height: 100%;
  }

  .subj-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
  }

  .subj-card__head {
    display: flex;
    align-items: center;
    gap: var(--space-sm);
    min-width: 0;
  }

  .subj-card__title {
    font-family: var(--font-display);
    font-size: 1.1875rem;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text);
  }

  .subj-card__desc {
    font-size: var(--font-size-sm);
    line-height: 1.58;
    color: var(--color-text-secondary);
  }

  .subj-card__foot {
    margin-top: auto;
    padding-top: var(--space-sm);
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
  }

  @media (max-width: 720px) {
    .subj-spotlight {
      flex-direction: column;
      align-items: stretch;
      padding: 20px;
      gap: 18px;
    }

    .subj-spotlight__cta :global(.btn) {
      width: 100%;
    }
  }

  @media (max-width: 640px) {
    .subj-card {
      padding: 20px;
    }
  }
</style>
