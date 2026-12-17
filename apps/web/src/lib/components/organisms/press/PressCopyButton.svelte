<script lang="ts">
  import { Check, Copy } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';

  type Props = {
    copied: boolean;
    label: string;
    idleVariant?: 'selected' | 'outline';
    onclick: () => void;
  };

  let { copied, label, idleVariant = 'selected', onclick }: Props = $props();
</script>

<Button variant={copied ? 'selected' : idleVariant} size="xs" {onclick}>
  {#if copied}
    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
    <span>Copied!</span>
  {:else}
    <Copy size={13} strokeWidth={2} aria-hidden="true" />
    <span>{label}</span>
  {/if}
</Button>
