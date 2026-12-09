<script lang="ts">
  import { getAvatarTone, getInitials, type AvatarTone } from './avatar.ts';

  type Props = {
    name?: string;
    email?: string;
    initials?: string;
    tone?: AvatarTone;
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  };

  let {
    name = '',
    email = '',
    initials,
    tone,
    size = 'md',
    class: className = '',
  }: Props = $props();

  const resolvedInitials = $derived(initials ?? getInitials(name, email));
  const resolvedTone = $derived(tone ?? getAvatarTone(email || name || resolvedInitials));
</script>

<span class="avatar avatar--{size} avatar--{resolvedTone} {className}" aria-hidden="true">
  {resolvedInitials}
</span>

<style>
  .avatar {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-weight: 600;
    letter-spacing: 0.02em;
    border: 1px solid transparent;
    flex-shrink: 0;
    user-select: none;
  }

  .avatar--sm {
    width: 32px;
    height: 32px;
    border-radius: var(--radius-sm);
    font-size: 12px;
  }

  .avatar--md {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-sm);
    font-size: 14px;
  }

  .avatar--lg {
    width: 56px;
    height: 56px;
    border-radius: var(--radius-md);
    font-size: 20px;
  }

  .avatar--brand {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .avatar--info {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .avatar--warning {
    background-color: var(--color-warning-subtle);
    border-color: var(--color-warning-border);
    color: var(--color-warning-fg);
  }

  .avatar--neutral {
    background-color: var(--color-neutral-subtle);
    border-color: var(--color-neutral-border);
    color: var(--color-neutral-fg);
  }
</style>
