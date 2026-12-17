<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    themeClass: string;
    aspectRatio: string;
    showGuides: boolean;
    children: Snippet;
    guides?: Snippet;
  };

  let { themeClass, aspectRatio, showGuides, children, guides }: Props = $props();
</script>

<div class="asset-canvas {themeClass}" style:aspect-ratio={aspectRatio}>
  {@render children()}

  {#if guides}
    <div class="sz-layer" class:sz-layer--visible={showGuides} aria-hidden="true">
      {@render guides()}
    </div>
  {/if}
</div>

<style>
  .asset-canvas {
    width: 100%;
    position: relative;
    overflow: hidden;
    container-type: inline-size;
    border-radius: 10px;
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    color: var(--color-text);
    box-shadow: var(--shadow-sm);
  }

  .sz-layer {
    position: absolute;
    inset: 0;
    pointer-events: none;
    display: none;
    z-index: 10;
  }

  .sz-layer--visible {
    display: block;
  }

  .sz-layer :global(.sz-box) {
    position: absolute;
    border: 1.5px dashed #38c2ff;
    background-color: rgba(56, 194, 255, 0.08);
  }

  .sz-layer :global(.sz-danger) {
    position: absolute;
    background-color: rgba(220, 38, 38, 0.16);
    border: 1.5px dashed #ef4444;
  }

  .sz-layer :global(.sz-safe) {
    position: absolute;
    border: 2px dashed #56b828;
    background-color: rgba(126, 207, 88, 0.07);
  }

  .sz-layer :global(.sz-tag) {
    position: absolute;
    font-family: var(--font-mono);
    font-size: clamp(7px, 1.5cqw, 9.5px);
    font-weight: 700;
    padding: 2px 5px;
    border-radius: 4px;
    background-color: rgba(15, 17, 21, 0.86);
    color: #f4f4f6;
    white-space: nowrap;
    line-height: 1.2;
  }

  .sz-layer :global(.sz-tag--tr) {
    top: 4px;
    right: 4px;
  }

  .sz-layer :global(.sz-tag--tl) {
    top: 4px;
    left: 4px;
  }

  .sz-layer :global(.sz-tag--br) {
    bottom: 4px;
    right: 4px;
  }
</style>
