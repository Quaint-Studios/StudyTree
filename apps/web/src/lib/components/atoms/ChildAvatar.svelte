<script lang="ts">
  import { Cloud, Flower2, Leaf, Sprout, Star, Sun } from '@lucide/svelte';
  import type { ChildAvatarColor, ChildAvatarIcon } from '#lib/domain/family/index.ts';

  type Props = {
    icon: ChildAvatarIcon;
    color: ChildAvatarColor;
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  };

  let { icon, color, size = 'md', class: className = '' }: Props = $props();

  const iconSize = $derived(size === 'sm' ? 16 : size === 'lg' ? 24 : 20);
</script>

<span class="child-avatar child-avatar--{size} {className}" data-color={color} aria-hidden="true">
  {#if icon === 'sprout'}
    <Sprout size={iconSize} strokeWidth={1.9} />
  {:else if icon === 'sun'}
    <Sun size={iconSize} strokeWidth={1.9} />
  {:else if icon === 'cloud'}
    <Cloud size={iconSize} strokeWidth={1.9} />
  {:else if icon === 'star'}
    <Star size={iconSize} strokeWidth={1.9} />
  {:else if icon === 'leaf'}
    <Leaf size={iconSize} strokeWidth={1.9} />
  {:else}
    <Flower2 size={iconSize} strokeWidth={1.9} />
  {/if}
</span>

<style>
  .child-avatar {
    --local-av-bg: var(--av-sage-bg, #eaf6e3);
    --local-av-bd: var(--av-sage-bd, #bfe2ae);
    --local-av-fg: var(--av-sage-fg, #275c11);
    width: 44px;
    height: 44px;
    border-radius: 13px;
    border: 1.5px solid var(--local-av-bd);
    background-color: var(--local-av-bg);
    color: var(--local-av-fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .child-avatar--sm {
    width: 30px;
    height: 30px;
    border-radius: 9px;
  }

  .child-avatar--lg {
    width: 52px;
    height: 52px;
    border-radius: 15px;
  }

  .child-avatar[data-color='sage'] {
    --local-av-bg: var(--av-sage-bg, #eaf6e3);
    --local-av-bd: var(--av-sage-bd, #bfe2ae);
    --local-av-fg: var(--av-sage-fg, #275c11);
  }

  .child-avatar[data-color='sky'] {
    --local-av-bg: var(--av-sky-bg, #e7f4fc);
    --local-av-bd: var(--av-sky-bd, #b5dcf5);
    --local-av-fg: var(--av-sky-fg, #114d78);
  }

  .child-avatar[data-color='amber'] {
    --local-av-bg: var(--av-amber-bg, #fef6df);
    --local-av-bd: var(--av-amber-bd, #f5d887);
    --local-av-fg: var(--av-amber-fg, #7c4a07);
  }

  .child-avatar[data-color='lavender'] {
    --local-av-bg: var(--av-lavender-bg, #f2ecfc);
    --local-av-bd: var(--av-lavender-bd, #d4c3f4);
    --local-av-fg: var(--av-lavender-fg, #4c2782);
  }

  .child-avatar[data-color='teal'] {
    --local-av-bg: var(--av-teal-bg, #e5f6f4);
    --local-av-bd: var(--av-teal-bd, #a9dfd8);
    --local-av-fg: var(--av-teal-fg, #115852);
  }

  .child-avatar[data-color='coral'] {
    --local-av-bg: var(--av-coral-bg, #fdeee9);
    --local-av-bd: var(--av-coral-bd, #f5c3b2);
    --local-av-fg: var(--av-coral-fg, #8c3018);
  }

  :global([data-theme='dark']) .child-avatar[data-color='sage'] {
    --local-av-bg: var(--av-sage-bg, #182913);
    --local-av-bd: var(--av-sage-bd, #2e5222);
    --local-av-fg: var(--av-sage-fg, #9ae478);
  }

  :global([data-theme='dark']) .child-avatar[data-color='sky'] {
    --local-av-bg: var(--av-sky-bg, #122534);
    --local-av-bd: var(--av-sky-bd, #244b69);
    --local-av-fg: var(--av-sky-fg, #88ccf8);
  }

  :global([data-theme='dark']) .child-avatar[data-color='amber'] {
    --local-av-bg: var(--av-amber-bg, #2b210f);
    --local-av-bd: var(--av-amber-bd, #5a4319);
    --local-av-fg: var(--av-amber-fg, #f8cc68);
  }

  :global([data-theme='dark']) .child-avatar[data-color='lavender'] {
    --local-av-bg: var(--av-lavender-bg, #221933);
    --local-av-bd: var(--av-lavender-bd, #46326b);
    --local-av-fg: var(--av-lavender-fg, #cab2f9);
  }

  :global([data-theme='dark']) .child-avatar[data-color='teal'] {
    --local-av-bg: var(--av-teal-bg, #112927);
    --local-av-bd: var(--av-teal-bd, #22544f);
    --local-av-fg: var(--av-teal-fg, #7de2d7);
  }

  :global([data-theme='dark']) .child-avatar[data-color='coral'] {
    --local-av-bg: var(--av-coral-bg, #2f1a14);
    --local-av-bd: var(--av-coral-bd, #623326);
    --local-av-fg: var(--av-coral-fg, #f8ab93);
  }
</style>
