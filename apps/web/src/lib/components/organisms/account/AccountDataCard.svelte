<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { Download } from '@lucide/svelte';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';

  type Props = {
    deleteError?: string;
  };

  let { deleteError }: Props = $props();

  let deleteExpanded = $state(untrack(() => Boolean(deleteError)));
  let deletePassword = $state('');
  let deletingAccount = $state(false);
  let dismissDeleteError = $state(false);

  const visibleDeleteError = $derived(dismissDeleteError ? undefined : deleteError);
</script>

<SectionCard
  headingId="data-account-heading"
  title="Your data & account"
  description="Download a copy of your account records or permanently delete your account."
>
  <div class="account-action-row">
    <div class="account-action-row__body">
      <h3 class="account-action-row__title">Download your data</h3>
      <p class="account-action-row__desc">
        Download a JSON copy of your account profile and preferences, roles, sessions, saved lesson
        progress, family settings and child profiles (if enabled), feedback threads and messages (if
        any), and audit history.
      </p>
    </div>
    <Button
      href={resolve('/account/export')}
      download="studytree-account-export.json"
      variant="outline"
      size="md"
      data-sveltekit-reload
    >
      <Download size={16} strokeWidth={1.85} aria-hidden="true" />
      <span>Download JSON</span>
    </Button>
  </div>

  <div class="section-card__divider" aria-hidden="true"></div>

  <div class="danger-section">
    <div class="account-action-row">
      <div class="account-action-row__body">
        <h3 class="account-action-row__title">Delete your account</h3>
        <p class="account-action-row__desc">
          Permanently remove your account and associated records from StudyTree.
        </p>
      </div>
      {#if !deleteExpanded}
        <Button
          type="button"
          variant="danger-outline"
          size="md"
          aria-expanded="false"
          aria-controls="delete-account-panel"
          onclick={() => {
            deleteExpanded = true;
            dismissDeleteError = true;
          }}
        >
          Delete account
        </Button>
      {/if}
    </div>

    {#if deleteExpanded}
      <form
        id="delete-account-panel"
        method="POST"
        action="?/deleteAccount"
        class="delete-form"
        use:enhance={() => {
          dismissDeleteError = false;
          deletingAccount = true;
          return async ({ result, update }) => {
            await update({ reset: false });
            deletingAccount = false;
            deletePassword = '';
            if (result.type === 'failure') {
              deleteExpanded = true;
            }
          };
        }}
      >
        <p class="delete-form__warning">
          Deleting your account permanently removes your sign-in details, sessions, feedback
          threads, and isolated account database (including saved lesson progress and any child
          profiles), and scrubs your email and display name from audit logs.
        </p>

        {#if visibleDeleteError}
          <AlertBanner tone="error" compact message={visibleDeleteError} />
        {/if}

        <TextField
          id="delete-account-password"
          name="password"
          type="password"
          label="Current password"
          bind:value={deletePassword}
          placeholder="Enter your current password"
          invalid={Boolean(visibleDeleteError)}
          autocomplete="current-password"
          maxlength={128}
          disabled={deletingAccount}
          required
        />

        <div class="delete-form__actions">
          <Button type="submit" variant="danger-outline" size="md" disabled={deletingAccount}>
            {deletingAccount ? 'Deleting account...' : 'Permanently Delete Account'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            disabled={deletingAccount}
            onclick={() => {
              deleteExpanded = false;
              deletePassword = '';
              dismissDeleteError = true;
            }}
          >
            Cancel
          </Button>
        </div>
      </form>
    {/if}
  </div>
</SectionCard>

<style>
  .account-action-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .account-action-row__body {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1 1 280px;
  }

  .account-action-row__title {
    font-family: var(--font-sans);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--color-text);
  }

  .account-action-row__desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .danger-section {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .delete-form {
    padding: 16px;
    border-radius: var(--radius-md);
    background-color: var(--color-bg);
    border: 1px solid var(--color-error-border);
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .delete-form__warning {
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .delete-form__actions {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 2px;
  }

  @media (max-width: 640px) {
    .account-action-row :global(.btn),
    .delete-form__actions :global(.btn) {
      width: 100%;
    }
  }
</style>
