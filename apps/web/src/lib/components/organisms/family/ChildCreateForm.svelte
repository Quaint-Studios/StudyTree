<script lang="ts">
  import { enhance } from '$app/forms';
  import { Cloud, Flower2, Leaf, Sprout, Star, Sun } from '@lucide/svelte';
  import {
    CHILD_AVATAR_COLORS,
    CHILD_AVATAR_ICONS,
    MAX_CHILD_NICKNAME_LENGTH,
    type ChildAvatarColor,
    type ChildAvatarIcon,
  } from '#lib/domain/family/index.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import ChildAvatar from '#lib/components/atoms/ChildAvatar.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';

  type Props = {
    parentEmail: string;
    busyAction: string | null;
    onBusyChange: (action: string | null) => void;
    onClose: () => void;
  };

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

  let { parentEmail, busyAction, onBusyChange, onClose }: Props = $props();

  let newNickname = $state('');
  let newAvatarIcon = $state<ChildAvatarIcon>('sprout');
  let newAvatarColor = $state<ChildAvatarColor>('sage');
</script>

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

<form
  method="POST"
  action="?/createChild"
  class="add-child-panel"
  use:enhance={() => {
    onBusyChange('createChild');
    return async ({ result, update }) => {
      await update({ reset: false });
      onBusyChange(null);
      if (result.type === 'success') {
        newNickname = '';
        onClose();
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

  <div class="section-card__actions">
    <Button type="submit" variant="primary" size="sm" disabled={busyAction === 'createChild'}>
      {busyAction === 'createChild' ? 'Creating profile...' : 'Create child profile'}
    </Button>
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={busyAction === 'createChild'}
      onclick={onClose}
    >
      Cancel
    </Button>
    <span class="section-card__hint">A receipt email will be sent to {parentEmail}.</span>
  </div>
</form>

<style>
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

  @media (prefers-reduced-motion: reduce) {
    .picker-btn {
      transition: none;
    }
  }
</style>
