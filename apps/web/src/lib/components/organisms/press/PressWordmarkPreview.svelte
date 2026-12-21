<script lang="ts">
  import PressTreeMarkSvg from '#lib/components/organisms/press/PressTreeMarkSvg.svelte';

  type Props = {
    theme: 'light' | 'dark';
    size?: 'md' | 'sm';
  };

  let { theme, size = 'md' }: Props = $props();

  const iconSize = $derived(size === 'sm' ? 28 : 36);
</script>

<span class="wordmark-preview" class:wordmark-preview--sm={size === 'sm'}>
  <PressTreeMarkSvg size={iconSize} color="#7ecf58" />
  <span class="wordmark-preview__text">
    <span class="wordmark-preview__study" class:wordmark-preview__study--dark={theme === 'dark'}>
      Study
    </span><span class="wordmark-preview__tree">Tree</span><span
      class="wordmark-preview__tm"
      class:wordmark-preview__tm--dark={theme === 'dark'}
    >
      &trade;
    </span>
  </span>
</span>

<style>
  .wordmark-preview {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-display);
    font-size: 26px;
    letter-spacing: -0.025em;
    line-height: 1;
  }

  .wordmark-preview--sm {
    font-size: 21px;
    gap: 7px;
  }

  .wordmark-preview__text {
    display: inline-flex;
    align-items: baseline;
  }

  .wordmark-preview__study {
    font-weight: 500;
    color: #1f1e1b;
  }

  .wordmark-preview__study--dark {
    color: #f5f4f0;
  }

  .wordmark-preview__tree {
    font-weight: 700;
    color: #7ecf58;
  }

  .wordmark-preview__tm {
    font-size: 0.44em;
    font-weight: 600;
    color: #757168;
    position: relative;
    top: -0.7em;
    margin-left: 2px;
  }

  .wordmark-preview__tm--dark {
    color: #918d84;
  }
</style>
