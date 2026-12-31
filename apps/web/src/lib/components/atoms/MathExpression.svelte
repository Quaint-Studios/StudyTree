<script lang="ts">
  import { formatAlgebraSpokenLabel } from '#lib/domain/math/spoken-expression.ts';

  type Props = {
    exprKey: string;
    renderedMathMap: Readonly<Record<string, string>>;
    spokenLabel?: string;
    size?: 'sm' | 'md' | 'lg';
    class?: string;
  };

  const FORBIDDEN_EXPR_KEYS: ReadonlySet<string> = new Set([
    '__proto__',
    'constructor',
    'prototype',
  ]);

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
      typeof renderedMathMap === 'object' &&
      typeof exprKey === 'string' &&
      exprKey.length > 0 &&
      !FORBIDDEN_EXPR_KEYS.has(exprKey) &&
      Object.hasOwn(renderedMathMap, exprKey)
    ) {
      const candidate = renderedMathMap[exprKey];
      if (typeof candidate === 'string' && candidate.length > 0) {
        return candidate;
      }
    }
    return null;
  });

  const resolvedSpokenLabel = $derived.by(() => {
    if (spokenLabel !== undefined && spokenLabel.trim().length > 0) {
      return spokenLabel.trim();
    }
    try {
      const formatted = formatAlgebraSpokenLabel(exprKey);
      return formatted.length > 0 ? formatted : exprKey;
    } catch {
      return exprKey;
    }
  });

  const wrapperClass = $derived(
    ['math-expr', `math-expr--${size}`, className.trim()].filter(Boolean).join(' '),
  );
</script>

<span class={wrapperClass} role="math" aria-label={resolvedSpokenLabel}>
  {#if renderedHtml !== null}
    <!-- Pre-rendered server-escaped math HTML produced during route loading. -->
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html renderedHtml}
  {:else}
    <span class="math-expr__fallback" aria-hidden="true">{exprKey}</span>
  {/if}
</span>

<style>
  .math-expr {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    line-height: 1.15;
    color: inherit;
    font-weight: 700;
    vertical-align: middle;
  }

  .math-expr--sm {
    font-size: 14px;
  }

  .math-expr--md {
    font-size: 18px;
  }

  .math-expr--lg {
    font-size: 22px;
  }

  .math-expr__fallback {
    font-family: var(--font-display);
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;
  }
</style>
