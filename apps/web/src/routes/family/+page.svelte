<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { goto, refreshAll } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { Cloud, Download, Flower2, Leaf, Plus, Sprout, Star, Sun } from '@lucide/svelte';
  import { getFeaturedLesson } from '#lib/domain/curriculum/catalog.ts';
  import {
    CHILD_AVATAR_COLORS,
    CHILD_AVATAR_ICONS,
    MAX_CHILD_NICKNAME_LENGTH,
    type ChildAvatarColor,
    type ChildAvatarIcon,
    type ChildExitLockMode,
  } from '#lib/domain/family/index.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ChildAvatar from '#lib/components/atoms/ChildAvatar.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import ExitLockModal from '#lib/components/molecules/ExitLockModal.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  type FamilyChild = PageData['children'][number];

  const ICON_LABELS: Readonly<Record<ChildAvatarIcon, string>> = {
    sprout: 'Sprout',
    sun: 'Sun',
    cloud: 'Cloud',
    star: 'Star',
    leaf: 'Leaf',
    flower: 'Flower',
  };

  const COLOR_LABELS: Readonly<Record<ChildAvatarColor, string>> = {
    sage: 'Sage',
    sky: 'Sky',
    amber: 'Amber',
    lavender: 'Lavender',
    teal: 'Teal',
    coral: 'Coral',
  };

  const COLOR_SWATCHES: Readonly<Record<ChildAvatarColor, string>> = {
    sage: '#7ecf58',
    sky: '#38bdf8',
    amber: '#f59e0b',
    lavender: '#a78bfa',
    teal: '#2dd4bf',
    coral: '#fb7185',
  };

  let { data, form }: Props = $props();

  let consentAgreed = $state(false);
  let showAddChildForm = $state(false);
  let newNickname = $state('');
  let newAvatarIcon = $state<ChildAvatarIcon>('sprout');
  let newAvatarColor = $state<ChildAvatarColor>('sage');

  let selectedLockMode = $state<ChildExitLockMode>(
    untrack(() => data.familySettings.childExitLock),
  );
  let allowSiblingSwitch = $state<boolean>(untrack(() => data.familySettings.allowSiblingSwitch));

  let busyAction = $state<string | null>(null);
  let switchingChildId = $state<string | null>(null);
  let switchError = $state<string | null>(null);

  let previewModalOpen = $state(false);
  let pendingDeleteChild = $state<FamilyChild | null>(null);
  let revokeModalOpen = $state(false);
  let revokePassword = $state('');

  $effect(() => {
    selectedLockMode = data.familySettings.childExitLock;
    allowSiblingSwitch = data.familySettings.allowSiblingSwitch;
  });

  function getActionError(action: string): string | null {
    if (!form || form.action !== action) return null;
    return 'error' in form && typeof form.error === 'string' ? form.error : null;
  }

  function getActionMessage(action: string): string | null {
    if (!form || form.action !== action) return null;
    return 'message' in form && typeof form.message === 'string' ? form.message : null;
  }

  const SUBITIZING_LESSON_ID = getFeaturedLesson('math')?.id ?? 'math-s1-01-subitizing';

  function getSubitizingBadgeLabel(
    progressById: Record<string, LessonProgressSummary>,
  ): 'Completed' | 'Practiced' | null {
    const entry = Object.hasOwn(progressById, SUBITIZING_LESSON_ID)
      ? progressById[SUBITIZING_LESSON_ID]
      : undefined;
    if (!entry) return null;
    return entry.status === 'mastered' ? 'Completed' : 'Practiced';
  }

  const atChildLimit = $derived(data.children.length >= data.maxChildren);

  const requestConsentError = $derived(getActionError('requestConsent'));
  const resendConsentError = $derived(getActionError('resendConsent'));
  const cancelConsentError = $derived(getActionError('cancelConsent'));
  const createChildError = $derived(getActionError('createChild'));
  const deleteChildError = $derived(getActionError('deleteChild'));
  const updateSettingsError = $derived(getActionError('updateSettings'));
  const revokeConsentError = $derived(getActionError('revokeConsent'));

  const requestConsentMessage = $derived(getActionMessage('requestConsent'));
  const resendConsentMessage = $derived(getActionMessage('resendConsent'));
  const cancelConsentMessage = $derived(getActionMessage('cancelConsent'));
  const createChildMessage = $derived(getActionMessage('createChild'));
  const deleteChildMessage = $derived(getActionMessage('deleteChild'));
  const updateSettingsMessage = $derived(getActionMessage('updateSettings'));
  const revokeConsentMessage = $derived(getActionMessage('revokeConsent'));

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    if (pendingDeleteChild && busyAction !== 'deleteChild') {
      event.preventDefault();
      pendingDeleteChild = null;
    } else if (revokeModalOpen && busyAction !== 'revokeConsent') {
      event.preventDefault();
      revokeModalOpen = false;
      revokePassword = '';
    }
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

<svelte:window onkeydown={handleWindowKeydown} />

<SeoHead
  title="Family & Child Profiles | StudyTree"
  description="Manage under-13 child learning profiles, parental consent, and child-mode controls."
  path="/family"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

{#snippet avatarGlyph(icon: ChildAvatarIcon)}
  {#if icon === 'sprout'}
    <Sprout size={18} strokeWidth={1.9} aria-hidden="true" />
  {:else if icon === 'sun'}
    <Sun size={18} strokeWidth={1.9} aria-hidden="true" />
  {:else if icon === 'cloud'}
    <Cloud size={18} strokeWidth={1.9} aria-hidden="true" />
  {:else if icon === 'star'}
    <Star size={18} strokeWidth={1.9} aria-hidden="true" />
  {:else if icon === 'leaf'}
    <Leaf size={18} strokeWidth={1.9} aria-hidden="true" />
  {:else}
    <Flower2 size={18} strokeWidth={1.9} aria-hidden="true" />
  {/if}
{/snippet}

<section class="family-page">
  <header class="ws-head">
    <h1 class="ws-title">Family &amp; Child Profiles</h1>
    <p class="ws-sub">
      Manage under-13 learning profiles inside your private account with zero ads, zero analytics,
      and instant deletion controls.
    </p>
  </header>

  {#if !data.emailVerified}
    <section class="family-card" aria-labelledby="verify-email-heading">
      <div class="card-head-row">
        <div class="card-head">
          <h2 id="verify-email-heading" class="card-title">Verify your adult email first</h2>
          <p class="card-desc">
            Federal children's privacy rules require a verified parent or guardian email before
            creating under-13 profiles.
          </p>
        </div>
        <Badge tone="warning" size="sm" label="Email not verified" />
      </div>

      <AlertBanner tone="warning">
        <span>
          Please verify <strong>{data.parentEmail}</strong> from your Account Settings page, then return
          here to review the parental notice.
        </span>
        {#snippet action()}
          <Button variant="outline" size="sm" href={resolve('/account')}>Account Settings</Button>
        {/snippet}
      </AlertBanner>
    </section>
  {:else if data.consent.status === 'none'}
    {#if revokeConsentMessage}
      <AlertBanner tone="success" compact message={revokeConsentMessage} />
    {:else if cancelConsentMessage}
      <AlertBanner tone="info" compact message={cancelConsentMessage} />
    {/if}

    <section class="family-card" aria-labelledby="direct-notice-heading">
      <div class="card-head-row">
        <div class="card-head">
          <h2 id="direct-notice-heading" class="card-title">
            Parental Consent Notice (Under-13 Learning Profiles)
          </h2>
          <p class="card-desc">
            One-time household consent covering up to {data.maxChildren} child sub-profiles under your
            verified adult account.
          </p>
        </div>
        <Badge tone="info" size="sm" label="COPPA Direct Notice" />
      </div>

      <ul class="notice-list">
        <li>
          <strong>What we store:</strong> Only the non-email nickname you choose, a preset botanical icon
          and color, and calm lesson completion status inside your private, isolated StudyTree database.
        </li>
        <li>
          <strong>What we never collect or share:</strong> No child email addresses, photos, ads, behavioral
          tracking, third-party data sharing, or analytics while a child profile is active.
        </li>
        <li>
          <strong>How Email-Plus verification works:</strong> We email a verification link to
          <strong>{data.parentEmail}</strong> (valid for 72 hours; unconfirmed requests are deleted automatically
          within 96 hours). After you confirm, we send a follow-up notice 12 to 36 hours later summarizing
          how to review, export, or delete child profiles at any time.
        </li>
        <li>
          <strong>Your rights, Privacy Policy &amp; contact:</strong> Read our full
          <a class="inline-link" href={resolve('/privacy')}>Privacy Policy</a> for complete
          children's privacy and retention details. You can review, export, or delete any child
          profile or revoke family consent anytime on <code>/family</code>, by emailing
          <a class="inline-link" href="mailto:privacy@studytree.org">privacy@studytree.org</a>, or
          by leaving a message at <code>+1 (813) 773-3339</code> (Quaint Studios LLC, 5004 E Fowler Ave,
          Ste C #349, Tampa, FL 33617, United States).
        </li>
      </ul>

      {#if requestConsentError}
        <AlertBanner tone="error" compact message={requestConsentError} />
      {/if}

      <form
        method="POST"
        action="?/requestConsent"
        class="consent-form"
        use:enhance={() => {
          busyAction = 'requestConsent';
          return async ({ update }) => {
            await update({ reset: false });
            busyAction = null;
          };
        }}
      >
        <label class="check-row">
          <input
            type="checkbox"
            name="agreed"
            value="on"
            bind:checked={consentAgreed}
            disabled={busyAction === 'requestConsent'}
          />
          <span>
            I am the parent or legal guardian, I have read this notice, and I request a parental
            consent confirmation email to enable under-13 learning profiles on my account.
          </span>
        </label>

        <div class="form-actions">
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={!consentAgreed || busyAction === 'requestConsent'}
          >
            {busyAction === 'requestConsent'
              ? 'Sending confirmation email...'
              : 'Send consent confirmation email'}
          </Button>
          {#if !consentAgreed}
            <span class="form-hint">Check the box above to enable sending</span>
          {/if}
        </div>
      </form>
    </section>
  {:else if data.consent.status === 'pending'}
    <section class="family-card" aria-labelledby="pending-consent-heading">
      <div class="card-head-row">
        <div class="card-head">
          <h2 id="pending-consent-heading" class="card-title">
            Check your email to confirm parental consent
          </h2>
          <p class="card-desc">
            We sent a confirmation link to <strong>{data.parentEmail}</strong>.
          </p>
        </div>
        <Badge tone="warning" size="sm" label="Pending confirmation" />
      </div>

      <AlertBanner
        tone="info"
        message="Open the verification link in your email to activate child profiles. Verification links expire after 72 hours, and unconfirmed requests are deleted automatically within 96 hours."
      />

      {#if resendConsentError}
        <AlertBanner tone="error" compact message={resendConsentError} />
      {:else if cancelConsentError}
        <AlertBanner tone="error" compact message={cancelConsentError} />
      {:else if resendConsentMessage}
        <AlertBanner tone="success" compact message={resendConsentMessage} />
      {:else if requestConsentMessage}
        <AlertBanner tone="success" compact message={requestConsentMessage} />
      {/if}

      <div class="pending-actions">
        <form
          method="POST"
          action="?/resendConsent"
          use:enhance={() => {
            busyAction = 'resendConsent';
            return async ({ update }) => {
              await update({ reset: false });
              busyAction = null;
            };
          }}
        >
          <Button type="submit" variant="outline" size="sm" disabled={busyAction !== null}>
            {busyAction === 'resendConsent' ? 'Sending...' : 'Resend email'}
          </Button>
        </form>

        <form
          method="POST"
          action="?/cancelConsent"
          use:enhance={() => {
            busyAction = 'cancelConsent';
            return async ({ update }) => {
              await update({ reset: false });
              busyAction = null;
            };
          }}
        >
          <Button type="submit" variant="danger-outline" size="sm" disabled={busyAction !== null}>
            {busyAction === 'cancelConsent' ? 'Canceling...' : 'Cancel request'}
          </Button>
        </form>
      </div>
    </section>
  {:else}
    {#if data.consentConfirmedBanner}
      <AlertBanner
        tone="success"
        title="Parental consent confirmed"
        message="You can now add child learning profiles and choose your child-mode exit lock below."
      />
    {/if}

    <div class="status-banner" role="status">
      <div class="status-banner__copy">
        <strong class="status-banner__title">Family parental consent is active</strong>
        <span class="status-banner__meta">
          Confirmed for {data.parentEmail} |
          {data.consent.followUpSentAt
            ? 'Follow-up confirmation email sent'
            : 'Follow-up confirmation email scheduled'}
          | Analytics strictly disabled for all child profiles.
        </span>
      </div>
      <Badge
        tone="brand-soft"
        size="sm"
        label="{data.children.length} of {data.maxChildren} profiles"
      />
    </div>

    <section class="family-card" aria-labelledby="child-profiles-heading">
      <div class="card-head-row">
        <div class="card-head">
          <h2 id="child-profiles-heading" class="card-title">Child learning profiles</h2>
          <p class="card-desc">
            Each child gets their own calm progress tracker inside your private database. Zero
            emails, photos, or numeric scores.
          </p>
          <p class="multi-device-note">
            Each device can stay signed into a different child profile at the same time.
          </p>
        </div>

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
      </div>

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
        <form
          method="POST"
          action="?/createChild"
          class="add-child-panel"
          use:enhance={() => {
            busyAction = 'createChild';
            return async ({ result, update }) => {
              await update({ reset: false });
              busyAction = null;
              if (result.type === 'success') {
                newNickname = '';
                showAddChildForm = false;
              }
            };
          }}
        >
          <input type="hidden" name="avatarIcon" value={newAvatarIcon} />
          <input type="hidden" name="avatarColor" value={newAvatarColor} />

          <div class="add-child-top">
            <ChildAvatar icon={newAvatarIcon} color={newAvatarColor} size="lg" />
            <div class="add-child-name">
              <TextField
                id="new-child-nickname"
                name="nickname"
                label="Child nickname (no last name or email needed)"
                bind:value={newNickname}
                placeholder="e.g. Sam"
                maxlength={MAX_CHILD_NICKNAME_LENGTH}
                disabled={busyAction === 'createChild'}
                required
              />
            </div>
          </div>

          <div class="picker-group">
            <span class="picker-label">Botanical icon (easy for pre-readers to spot)</span>
            <div class="picker-row" role="group" aria-label="Choose botanical icon">
              {#each CHILD_AVATAR_ICONS as icon (icon)}
                <button
                  type="button"
                  class="picker-btn"
                  class:picker-btn--active={newAvatarIcon === icon}
                  aria-label={ICON_LABELS[icon]}
                  aria-pressed={newAvatarIcon === icon}
                  onclick={() => {
                    newAvatarIcon = icon;
                  }}
                >
                  {@render avatarGlyph(icon)}
                </button>
              {/each}
            </div>
          </div>

          <div class="picker-group">
            <span class="picker-label">Calm badge color</span>
            <div class="picker-row" role="group" aria-label="Choose calm badge color">
              {#each CHILD_AVATAR_COLORS as color (color)}
                <button
                  type="button"
                  class="swatch-btn"
                  class:swatch-btn--active={newAvatarColor === color}
                  style="background-color: {COLOR_SWATCHES[color]};"
                  aria-label={COLOR_LABELS[color]}
                  aria-pressed={newAvatarColor === color}
                  onclick={() => {
                    newAvatarColor = color;
                  }}
                ></button>
              {/each}
            </div>
          </div>

          <div class="form-actions">
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={busyAction === 'createChild'}
            >
              {busyAction === 'createChild' ? 'Creating profile...' : 'Create child profile'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busyAction === 'createChild'}
              onclick={() => {
                showAddChildForm = false;
              }}
            >
              Cancel
            </Button>
            <span class="form-hint">A receipt email will be sent to {data.parentEmail}.</span>
          </div>
        </form>
      {/if}

      {#if data.children.length === 0}
        <p class="empty-children">
          No child profiles yet. Select Add child profile above to create one.
        </p>
      {:else}
        <div class="child-grid">
          {#each data.children as child (child.id)}
            {@const subitizingBadge = getSubitizingBadgeLabel(child.lessonProgressById)}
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
                <span class="child-progress-row__label">Stage 1 | Subitizing</span>
                {#if subitizingBadge}
                  <Badge tone="brand-soft" size="sm" label={subitizingBadge} />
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
                    pendingDeleteChild = child;
                  }}
                >
                  Delete profile
                </Button>
              </div>
            </article>
          {/each}
        </div>
      {/if}
    </section>

    <section class="family-card" aria-labelledby="exit-lock-heading">
      <div class="card-head-row">
        <div class="card-head">
          <h2 id="exit-lock-heading" class="card-title">Child mode exit lock</h2>
          <p class="card-desc">
            Choose how to switch back from a child profile to your parent profile or open
            <code>/family</code> and <code>/account</code>.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onclick={() => {
            previewModalOpen = true;
          }}
        >
          Preview behavior
        </Button>
      </div>

      {#if updateSettingsError}
        <AlertBanner tone="error" compact message={updateSettingsError} />
      {:else if updateSettingsMessage}
        <AlertBanner tone="success" compact message={updateSettingsMessage} />
      {/if}

      <form
        method="POST"
        action="?/updateSettings"
        class="settings-form"
        use:enhance={() => {
          busyAction = 'updateSettings';
          return async ({ update }) => {
            await update({ reset: false });
            busyAction = null;
          };
        }}
      >
        <input type="hidden" name="childExitLock" value={selectedLockMode} />

        <div class="lock-grid" role="radiogroup" aria-label="Child mode exit lock">
          <button
            type="button"
            role="radio"
            aria-checked={selectedLockMode === 'password'}
            class="lock-option"
            class:lock-option--active={selectedLockMode === 'password'}
            onclick={() => {
              selectedLockMode = 'password';
            }}
          >
            <div class="lock-option__head">
              <span>Account password</span>
              <Badge tone="brand-soft" size="sm" label="Default" />
            </div>
            <span class="lock-option__desc">
              Require your parent account password to exit child mode or open settings. Strongest
              lock on shared devices.
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={selectedLockMode === 'math_check'}
            class="lock-option"
            class:lock-option--active={selectedLockMode === 'math_check'}
            onclick={() => {
              selectedLockMode = 'math_check';
            }}
          >
            <div class="lock-option__head">
              <span>Quick parent check</span>
            </div>
            <span class="lock-option__desc">
              Solve a quick adult math prompt (like 7 x 4) to switch back. Zero extra PINs to
              remember.
            </span>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={selectedLockMode === 'none'}
            class="lock-option"
            class:lock-option--active={selectedLockMode === 'none'}
            onclick={() => {
              selectedLockMode = 'none';
            }}
          >
            <div class="lock-option__head">
              <span>One-click switch</span>
            </div>
            <span class="lock-option__desc">
              Switch profiles from the top bar with no exit prompt. Best when learning side by side.
            </span>
          </button>
        </div>

        {#if selectedLockMode !== 'none'}
          <label class="check-row">
            <input
              type="checkbox"
              name="allowSiblingSwitch"
              value="on"
              bind:checked={allowSiblingSwitch}
              disabled={busyAction === 'updateSettings'}
            />
            <span class="check-row__copy">
              <strong class="check-row__title">
                Allow switching between child profiles without parent check
              </strong>
              <span class="check-row__desc">
                Off by default: the device stays locked to the active child until you pass the exit
                lock. Turn on for shared tablets so siblings can tap their own icon while your
                parent profile, /family, and /account remain locked.
              </span>
            </span>
          </label>
        {:else}
          <input type="hidden" name="allowSiblingSwitch" value="off" />
        {/if}

        <div class="form-actions">
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={busyAction === 'updateSettings'}
          >
            {busyAction === 'updateSettings' ? 'Saving settings...' : 'Save settings'}
          </Button>
        </div>
      </form>
    </section>

    <section class="family-card family-card--danger" aria-labelledby="revoke-consent-heading">
      <div class="card-head-row">
        <div class="card-head">
          <h2 id="revoke-consent-heading" class="card-title">Revoke parental consent</h2>
          <p class="card-desc">
            Immediately revoke household COPPA consent and permanently delete all child profiles and
            their saved lesson progress. Your adult account stays active.
          </p>
        </div>

        <Button
          type="button"
          variant="danger-outline"
          size="sm"
          onclick={() => {
            revokePassword = '';
            revokeModalOpen = true;
          }}
        >
          Revoke consent &amp; delete all child profiles
        </Button>
      </div>
    </section>
  {/if}
</section>

<ExitLockModal
  open={previewModalOpen}
  lockMode={selectedLockMode}
  preview={true}
  onClose={() => {
    previewModalOpen = false;
  }}
/>

{#if pendingDeleteChild}
  {@const targetChild = pendingDeleteChild}
  <div class="modal-layer">
    <div
      class="modal-backdrop"
      aria-hidden="true"
      onclick={() => {
        if (busyAction !== 'deleteChild') {
          pendingDeleteChild = null;
        }
      }}
    ></div>
    <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="delete-child-title">
      <div class="modal-child-head">
        <ChildAvatar icon={targetChild.avatarIcon} color={targetChild.avatarColor} size="md" />
        <div>
          <h2 id="delete-child-title" class="modal-title">
            Delete {targetChild.nickname}'s profile?
          </h2>
          <span class="modal-sub">Under-13 profile | Permanent action</span>
        </div>
      </div>

      <p class="modal-desc">
        This will permanently delete {targetChild.nickname}'s profile and all of their saved lesson
        progress. Any device signed into {targetChild.nickname}'s profile will exit child mode
        automatically. This cannot be undone.
      </p>

      <div class="export-first-row">
        <span>Want a copy of their progress first?</span>
        <Button
          href={resolve('/family/export/[childId]', { childId: targetChild.id })}
          download="studytree-child-export.json"
          variant="outline"
          size="xs"
          data-sveltekit-reload
        >
          <Download size={13} strokeWidth={1.9} aria-hidden="true" />
          <span>Export JSON</span>
        </Button>
      </div>

      <form
        method="POST"
        action="?/deleteChild"
        class="modal-foot"
        use:enhance={() => {
          busyAction = 'deleteChild';
          return async ({ result, update }) => {
            await update({ reset: false });
            busyAction = null;
            if (result.type === 'success') {
              pendingDeleteChild = null;
            }
          };
        }}
      >
        <input type="hidden" name="childId" value={targetChild.id} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busyAction === 'deleteChild'}
          onclick={() => {
            pendingDeleteChild = null;
          }}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="danger-outline"
          size="sm"
          disabled={busyAction === 'deleteChild'}
        >
          {busyAction === 'deleteChild'
            ? 'Deleting...'
            : `Delete ${targetChild.nickname}'s profile`}
        </Button>
      </form>
    </div>
  </div>
{/if}

{#if revokeModalOpen}
  <div class="modal-layer">
    <div
      class="modal-backdrop"
      aria-hidden="true"
      onclick={() => {
        if (busyAction !== 'revokeConsent') {
          revokeModalOpen = false;
          revokePassword = '';
        }
      }}
    ></div>
    <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="revoke-modal-title">
      <h2 id="revoke-modal-title" class="modal-title">Revoke parental consent?</h2>
      <p class="modal-desc">
        This will immediately revoke your household COPPA consent and permanently delete all child
        profiles and their saved lesson progress. Your adult account will remain intact.
      </p>

      {#if revokeConsentError}
        <AlertBanner tone="error" compact message={revokeConsentError} />
      {/if}

      <form
        method="POST"
        action="?/revokeConsent"
        class="revoke-form"
        use:enhance={() => {
          busyAction = 'revokeConsent';
          return async ({ result, update }) => {
            await update({ reset: false });
            busyAction = null;
            revokePassword = '';
            if (result.type === 'success') {
              revokeModalOpen = false;
            }
          };
        }}
      >
        <TextField
          id="revoke-consent-password"
          name="password"
          type="password"
          label="Confirm with your parent password"
          bind:value={revokePassword}
          placeholder="Enter your password"
          autocomplete="current-password"
          maxlength={128}
          invalid={Boolean(revokeConsentError)}
          disabled={busyAction === 'revokeConsent'}
          required
        />

        <div class="modal-foot">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busyAction === 'revokeConsent'}
            onclick={() => {
              revokeModalOpen = false;
              revokePassword = '';
            }}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="danger-outline"
            size="sm"
            disabled={busyAction === 'revokeConsent'}
          >
            {busyAction === 'revokeConsent' ? 'Revoking...' : 'Revoke & Delete All'}
          </Button>
        </div>
      </form>
    </div>
  </div>
{/if}

<style>
  .family-page {
    width: 100%;
    max-width: 820px;
    margin: 0 auto;
    padding: 4px 0 32px;
    display: flex;
    flex-direction: column;
    gap: 24px;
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
    max-width: 62ch;
  }

  .family-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 24px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .family-card--danger {
    border-color: var(--color-error-border);
  }

  .card-head-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .card-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1 1 320px;
    min-width: 0;
  }

  .card-title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .card-desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .card-desc code,
  .notice-list code {
    font-family: var(--font-mono);
    font-size: 0.9em;
  }

  .multi-device-note {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-muted);
    margin-top: 2px;
  }

  .inline-link {
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .inline-link:hover {
    opacity: 0.85;
  }

  .inline-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  .notice-list {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .notice-list strong {
    color: var(--color-text);
  }

  .consent-form,
  .settings-form,
  .revoke-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .check-row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text);
    cursor: pointer;
  }

  .check-row input {
    margin-top: 3px;
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    accent-color: var(--color-brand-border);
  }

  .check-row__copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .check-row__title {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .check-row__desc {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .form-actions,
  .pending-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .form-hint {
    font-size: 12.5px;
    color: var(--color-text-muted);
  }

  .status-banner {
    border-radius: var(--radius-md);
    padding: 14px 16px;
    border: 1px solid var(--color-brand-subtle-border);
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .status-banner__copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .status-banner__title {
    font-size: 14px;
    font-weight: 700;
  }

  .status-banner__meta {
    font-size: 12.5px;
    line-height: 1.45;
  }

  .add-child-panel {
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .add-child-top {
    display: flex;
    align-items: flex-end;
    gap: 14px;
    flex-wrap: wrap;
  }

  .add-child-name {
    flex: 1 1 240px;
    min-width: 0;
  }

  .picker-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .picker-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text-secondary);
  }

  .picker-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .picker-btn {
    width: 42px;
    height: 42px;
    border-radius: var(--radius-sm);
    border: 1.5px solid var(--color-border);
    background-color: var(--color-surface);
    color: var(--color-text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition:
      border-color var(--transition-fast),
      background-color var(--transition-fast);
  }

  .picker-btn:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .picker-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .picker-btn--active {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
    box-shadow: 0 0 0 2px var(--color-brand-subtle-border);
  }

  .swatch-btn {
    width: 32px;
    height: 32px;
    border-radius: var(--radius-full);
    border: 2px solid transparent;
  }

  .swatch-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .swatch-btn--active {
    outline: 2px solid var(--color-text);
    outline-offset: 2px;
  }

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

  .lock-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }

  .lock-option {
    text-align: left;
    background-color: var(--color-bg);
    border: 1.5px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: var(--color-text);
    transition:
      border-color var(--transition-fast),
      background-color var(--transition-fast);
  }

  .lock-option:hover {
    background-color: var(--color-surface-hover);
  }

  .lock-option:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .lock-option--active {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand-subtle);
  }

  .lock-option__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    color: var(--color-text);
  }

  .lock-option__desc {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .modal-layer {
    position: fixed;
    inset: 0;
    z-index: var(--z-drawer);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }

  .modal-backdrop {
    position: fixed;
    inset: 0;
    background-color: rgba(15, 14, 12, 0.56);
  }

  .modal-box {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 440px;
    max-height: calc(100svh - 40px);
    overflow-y: auto;
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 22px;
    box-shadow: var(--shadow-lg);
    display: flex;
    flex-direction: column;
    gap: 14px;
    text-align: left;
  }

  .modal-child-head {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .modal-title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .modal-sub {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .modal-desc {
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .export-first-row {
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--color-text-secondary);
  }

  .modal-foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 2px;
  }

  @media (max-width: 780px) {
    .child-grid,
    .lock-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-width: 640px) {
    .ws-title {
      font-size: 26px;
    }

    .family-card {
      padding: 18px;
      gap: 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .picker-btn,
    .lock-option {
      transition: none;
    }
  }
</style>
