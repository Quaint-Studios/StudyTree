<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import type { Role } from '#lib/domain/auth/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import RoleOptionCard from '#lib/components/molecules/RoleOptionCard.svelte';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';

  type Props = {
    roles: readonly Role[];
    isAdult: boolean;
    isAdmin: boolean;
    roleError?: string;
    rolesSaved?: boolean;
    roleMessage?: string;
  };

  let { roles, isAdult, isAdmin, roleError, rolesSaved = false, roleMessage }: Props = $props();

  let parentChecked = $state(untrack(() => roles.includes('parent')));
  let instructorChecked = $state(untrack(() => roles.includes('instructor')));
  let savingRoles = $state(false);

  $effect(() => {
    parentChecked = roles.includes('parent');
    instructorChecked = roles.includes('instructor');
  });
</script>

<SectionCard
  headingId="roles-heading"
  title="Your roles"
  description={isAdult
    ? 'Learner access is always enabled. Turn optional roles on or off anytime.'
    : 'Learner access is always enabled on your account.'}
>
  {#if roleError}
    <AlertBanner tone="error" compact message={roleError} />
  {:else if rolesSaved && roleMessage}
    <AlertBanner tone="success" compact message={roleMessage} />
  {/if}

  {#if isAdult}
    <form
      method="POST"
      action="?/updateRoles"
      class="roles-form"
      use:enhance={() => {
        savingRoles = true;
        return async ({ update }) => {
          await update({ reset: false });
          savingRoles = false;
        };
      }}
    >
      <div class="roles-list">
        <RoleOptionCard
          role="learner"
          title="Learner"
          description="Access structured courses, practice exercises, and saved progress."
          locked
        />
        <RoleOptionCard
          role="parent"
          title="Parent"
          description="Support a younger learner and follow along with their progress."
          bind:checked={parentChecked}
        />
        <RoleOptionCard
          role="instructor"
          title="Instructor"
          description="Opt in early for upcoming educator tools for classrooms and study groups (in development)."
          bind:checked={instructorChecked}
        />
      </div>

      {#if isAdmin}
        <p class="elevated-note">
          Reviewer, Moderator, and Admin roles are assigned by an administrator.
        </p>
      {/if}

      <div class="roles-actions">
        <Button type="submit" variant="primary" size="md" disabled={savingRoles}>
          Save Role Settings
        </Button>
      </div>
    </form>
  {:else}
    <div class="roles-list">
      <RoleOptionCard
        role="learner"
        title="Learner"
        description="Access structured courses, practice exercises, and saved progress."
        locked
      />
    </div>

    <p class="section-card__callout">
      Parent and Instructor roles are available only for adult accounts (18 and older).
    </p>

    {#if isAdmin}
      <p class="elevated-note">
        Reviewer, Moderator, and Admin roles are assigned by an administrator.
      </p>
    {/if}
  {/if}
</SectionCard>

<style>
  .roles-form {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .roles-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .elevated-note {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
  }

  .roles-actions {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 12px;
    padding-top: 4px;
  }

  @media (max-width: 640px) {
    .roles-actions :global(.btn) {
      width: 100%;
    }
  }
</style>
