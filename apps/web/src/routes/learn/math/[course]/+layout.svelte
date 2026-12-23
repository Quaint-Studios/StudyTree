<script lang="ts">
  import type { Snippet } from 'svelte';
  import 'katex/dist/katex.min.css';

  let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<style>
  :global(.katex) {
    color: inherit;
    font-size: 1.08em;
    line-height: 1.2;
  }

  :global(.katex-display) {
    margin: 0.9em 0;
    overflow-x: auto;
    overflow-y: hidden;
  }
</style>
