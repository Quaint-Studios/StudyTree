<script lang="ts">
  import { enhance } from '$app/forms';
  import type { LearnLayout } from '#lib/domain/auth/index.ts';
  import { LEARN_LAYOUT_OPTIONS } from '#lib/domain/curriculum/catalog.ts';
  import { setThemePreference, themeState } from '#lib/client/theme.svelte.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import SegmentedControl from '#lib/components/atoms/SegmentedControl.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import ThemeSelector from '#lib/components/atoms/ThemeSelector.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import RoleOptionCard from '#lib/components/molecules/RoleOptionCard.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let learnLayout = $derived<LearnLayout>(
    (form?.learnLayout as LearnLayout | undefined) ?? data.learnLayout,
  );
  let parentChecked = $state(false);
  let instructorChecked = $state(false);
  let savingRoles = $state(false);

  $effect(() => {
    parentChecked = data.roles.includes('parent');
    instructorChecked = data.roles.includes('instructor');
  });

  const activeLayoutOption = $derived(
    LEARN_LAYOUT_OPTIONS.find((opt) => opt.value === learnLayout) ?? LEARN_LAYOUT_OPTIONS[0],
  );
</script>

<SeoHead
  title="Account Settings | StudyTree"
  description="Manage your StudyTree display theme, learning layout preferences, and account roles."
  path="/account"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="account-page">
  <header class="ws-head">
    <h1 class="ws-title">Account Settings</h1>
    <p class="ws-sub">Manage your appearance, preferences, and active StudyTree roles.</p>
  </header>

  <section class="settings-card" aria-label="Profile identity">
    <div class="profile-row">
      <Avatar name={data.account.name} email={data.account.email} size="lg" />
      <div class="profile-meta">
        <div class="profile-name">{data.account.name}</div>
        <div class="profile-email">{data.account.email}</div>
        <div class="profile-roles">
          {#each data.roles as role (role)}
            <Badge tone={ROLE_BADGE_TONES[role]} size="sm" label={ROLE_LABELS[role]} />
          {/each}
        </div>
      </div>
    </div>
  </section>

  <section class="settings-card" aria-labelledby="appearance-heading">
    <div class="card-head">
      <h2 class="card-title" id="appearance-heading">Appearance</h2>
      <p class="card-desc">
        Defaults to your browser or device setting until you choose Light or Dark.
      </p>
    </div>
    <div class="ts-wrap">
      <ThemeSelector value={themeState.preference} size="standard" onchange={setThemePreference} />
    </div>
  </section>

  <section class="settings-card" aria-labelledby="layout-heading">
    <div class="card-head">
      <h2 class="card-title" id="layout-heading">Learning layout</h2>
      <p class="card-desc">
        Choose how subjects and lesson tracks are arranged on your Learn page.
      </p>
    </div>

    <form
      method="POST"
      action="?/updateLayout"
      class="layout-form"
      use:enhance={() => {
        return async ({ update }) => {
          await update({ reset: false });
        };
      }}
    >
      <div class="ts-wrap">
        <SegmentedControl
          options={LEARN_LAYOUT_OPTIONS}
          bind:value={learnLayout}
          ariaLabel="Learning layout preference"
          size="standard"
          name="learnLayout"
          submitOnSelect
        />
      </div>
      <div class="layout-callout">
        <strong>{activeLayoutOption.label}:</strong>
        {activeLayoutOption.description}
      </div>
    </form>
  </section>

  <section class="settings-card" aria-labelledby="roles-heading">
    <div class="card-head">
      <h2 class="card-title" id="roles-heading">Your roles</h2>
      <p class="card-desc">
        Learner access is always enabled. Turn optional roles on or off anytime.
      </p>
    </div>

    {#if form?.roleError}
      <AlertBanner tone="error" compact message={form.roleError} />
    {:else if form?.rolesSaved && form?.roleMessage}
      <AlertBanner tone="success" compact message={form.roleMessage} />
    {/if}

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
          description="Organize lessons, review tracks, and guide learners in a classroom or study group."
          bind:checked={instructorChecked}
        />
      </div>

      {#if data.isAdmin}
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
  </section>
</section>

<style>
  .account-page {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: 4px 0 32px;
    display: flex;
    flex-direction: column;
    gap: 28px;
  }

  .ws-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .ws-title {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .ws-sub {
    font-size: 15.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 60ch;
  }

  .settings-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .profile-row {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .profile-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1 1 200px;
  }

  .profile-name {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-text);
  }

  .profile-email {
    font-size: 13.5px;
    color: var(--color-text-muted);
  }

  .profile-roles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
  }

  .card-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .card-title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text);
  }

  .card-desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .ts-wrap {
    max-width: 380px;
    width: 100%;
  }

  .layout-form {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .layout-callout {
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border-subtle);
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .layout-callout strong {
    color: var(--color-text);
  }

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
    .account-page {
      gap: 22px;
    }

    .ws-title {
      font-size: 26px;
    }

    .ws-sub {
      font-size: 14.5px;
    }

    .settings-card {
      padding: 18px;
      gap: 16px;
    }

    .ts-wrap {
      max-width: 100%;
    }

    .roles-actions :global(.btn) {
      width: 100%;
    }
  }
</style>
