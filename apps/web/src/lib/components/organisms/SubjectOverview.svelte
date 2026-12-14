<script lang="ts">
  import { getActiveSubjects, getUpcomingSubjects } from '#lib/domain/curriculum/catalog.ts';
  import SubjectCard from '#lib/components/molecules/SubjectCard.svelte';

  type Props = {
    class?: string;
  };

  let { class: className = '' }: Props = $props();

  const activeSubjects = getActiveSubjects();
  const upcomingSubjects = getUpcomingSubjects();
</script>

<section id="subjects" class="subjects-section {className}" aria-labelledby="subjects-heading">
  <div class="subjects-section__header">
    <h2 id="subjects-heading" class="subjects-section__title">Curriculum Subjects</h2>
    <p class="subjects-section__subtitle">
      Explore structured learning tracks built from peer-reviewed educational research and open
      curriculum standards.
    </p>
  </div>

  <div class="subjects-stack">
    {#each activeSubjects as subject (subject.id)}
      <SubjectCard
        title={subject.title}
        description={subject.description}
        icon={subject.icon}
        status={subject.status}
        statusLabel={subject.statusLabel}
        stages={subject.stages}
        previewCourses={subject.previewCourses}
        href={subject.href}
      />
    {/each}

    <div class="subjects-grid">
      {#each upcomingSubjects as subject (subject.id)}
        <SubjectCard
          title={subject.title}
          description={subject.description}
          icon={subject.icon}
          status={subject.status}
          statusLabel={subject.statusLabel}
          stages={subject.stages}
          previewCourses={subject.previewCourses}
          href={subject.href}
        />
      {/each}
    </div>
  </div>
</section>

<style>
  .subjects-section {
    width: 100%;
    max-width: 1040px;
    display: flex;
    flex-direction: column;
    gap: 28px;
    scroll-margin-top: 88px;
  }

  .subjects-section__header {
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
    max-width: 640px;
  }

  .subjects-section__title {
    font-family: var(--font-display);
    font-size: var(--font-size-h2);
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
    text-wrap: balance;
  }

  .subjects-section__subtitle {
    font-size: var(--font-size-base);
    line-height: 1.6;
    color: var(--color-text-secondary);
    max-width: 58ch;
  }

  .subjects-stack {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .subjects-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }

  @media (max-width: 720px) {
    .subjects-grid {
      grid-template-columns: 1fr;
      gap: 14px;
    }
  }

  @media (max-width: 640px) {
    .subjects-section {
      gap: 20px;
      scroll-margin-top: 76px;
    }

    .subjects-section__title {
      font-size: 1.625rem;
    }

    .subjects-section__subtitle {
      font-size: 0.9375rem;
    }

    .subjects-stack {
      gap: 14px;
    }
  }
</style>
