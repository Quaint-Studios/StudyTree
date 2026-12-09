<script lang="ts">
  import { enhance } from '$app/forms';
  import type { LearnLayout } from '#lib/domain/auth/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import ThemeSelector, { type ThemePreference } from '#lib/components/atoms/ThemeSelector.svelte';
  import RoleOptionCard from '#lib/components/molecules/RoleOptionCard.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let theme = $state<ThemePreference>('system');
  let learnLayout = $state<LearnLayout>('default');
  let parentChecked = $state(false);
  let instructorChecked = $state(false);
  let savingRoles = $state(false);

  $effect(() => {
    learnLayout = (form?.learnLayout as LearnLayout | undefined) ?? data.learnLayout;
    parentChecked = data.roles.includes('parent');
    instructorChecked = data.roles.includes('instructor');
  });

  const layoutOptions: readonly { value: LearnLayout; label: string; desc: string }[] = [
    {
      value: 'default',
      label: 'Default',
      desc: 'Keeps your current lesson and track at the top, with upcoming subjects tucked below.',
    },
    {
      value: 'compact',
      label: 'Compact',
      desc: 'Switches between subjects from a single compact tab bar with one track in view.',
    },
    {
      value: 'browse',
      label: 'Browse',
      desc: 'Shows all subjects together in a browsable hub above your active lesson track.',
    },
  ];

  const activeLayoutOption = $derived(
    layoutOptions.find((opt) => opt.value === learnLayout) ?? layoutOptions[0],
  );

  function applyTheme(next: ThemePreference) {
    theme = next;
    if (typeof document === 'undefined') return;
    if (next === 'system') {
      document.documentElement.removeAttribute('data-theme');
      try {
        localStorage.removeItem('st_theme');
      } catch {
        // Ignore storage errors in restricted browsing contexts.
      }
      document.cookie = 'st_theme=; path=/; max-age=0; samesite=lax';
    } else {
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem('st_theme', next);
      } catch {
        // Ignore storage errors in restricted browsing contexts.
      }
      document.cookie = `st_theme=${next}; path=/; max-age=31536000; samesite=lax`;
    }
  }
</script>

<svelte:head>
  <title>Account Settings - StudyTree</title>
</svelte:head>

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
      <ThemeSelector value={theme} size="standard" onchange={applyTheme} />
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
        <div class="layout-track" role="radiogroup" aria-label="Learning layout preference">
          {#each layoutOptions as opt (opt.value)}
            {@const active = learnLayout === opt.value}
            <button
              type="submit"
              name="learnLayout"
              value={opt.value}
              role="radio"
              aria-checked={active}
              class="layout-opt {active ? 'layout-opt--active' : ''}"
              onclick={() => {
                learnLayout = opt.value;
              }}
            >
              {opt.label}
            </button>
          {/each}
        </div>
      </div>
      <div class="layout-callout">
        <strong>{activeLayoutOption.label}:</strong>
        {activeLayoutOption.desc}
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

  .layout-track {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px;
    padding: 3px;
    height: 42px;
    width: 100%;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .layout-opt {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0 12px;
    border-radius: 7px;
    border: 1px solid transparent;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary);
  }

  .layout-opt:hover {
    color: var(--color-text);
  }

  .layout-opt--active {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    font-weight: 600;
    border-color: var(--color-btn-outline-border);
    box-shadow:
      0 1.5px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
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
