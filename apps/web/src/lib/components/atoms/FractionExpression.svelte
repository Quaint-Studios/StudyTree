<script lang="ts">
  import { formatFractionSpokenLabel } from '#lib/domain/exercises/fractions/lesson-spec.ts';

  type Props = {
    exprKey: string;
    renderedMathMap: Readonly<Record<string, string>>;
    spokenLabel?: string;
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  };

  let {
    exprKey,
    renderedMathMap,
    spokenLabel,
    size = 'md',
    class: className = '',
  }: Props = $props();

  const renderedHtml = $derived.by(() => {
    if (
      renderedMathMap &&
      Object.hasOwn(renderedMathMap, exprKey) &&
      typeof renderedMathMap[exprKey] === 'string' &&
      renderedMathMap[exprKey].length > 0
    ) {
      return renderedMathMap[exprKey];
    }
    return null;
  });

  const resolvedSpokenLabel = $derived.by(() => {
    if (spokenLabel !== undefined && spokenLabel.trim().length > 0) {
      return spokenLabel;
    }
    try {
      return formatFractionSpokenLabel(exprKey);
    } catch {
      return exprKey;
    }
  });

  const isStackedFraction = $derived(renderedHtml !== null && exprKey.includes('/'));
</script>

<span
  class="fraction-expr fraction-expr--{size} {isStackedFraction
    ? 'fraction-expr--stacked'
    : ''} {className}"
  aria-label={resolvedSpokenLabel}
>
  {#if renderedHtml !== null}
    <!-- Pre-rendered server-escaped math HTML produced during route loading. -->
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html renderedHtml}
  {:else}
    <span class="fraction-expr__fallback" aria-hidden="true">{exprKey}</span>
  {/if}
</span>

<style>
  .fraction-expr {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 1.1;
    color: inherit;
    font-weight: 700;
    vertical-align: middle;
  }

  .fraction-expr--sm {
    font-size: 14px;
  }

  .fraction-expr--md {
    font-size: 18px;
  }

  .fraction-expr--lg {
    font-size: 24px;
  }

  /* Scale stacked fraction wrappers so numerator and denominator digits stay legible. */
  .fraction-expr--sm.fraction-expr--stacked {
    font-size: 20px;
  }

  .fraction-expr--md.fraction-expr--stacked {
    font-size: 23px;
  }

  .fraction-expr--lg.fraction-expr--stacked {
    font-size: 28px;
  }

  .fraction-expr__fallback {
    font-family: var(--font-display);
    font-weight: 700;
    line-height: 1.1;
    white-space: nowrap;
  }
</style>
