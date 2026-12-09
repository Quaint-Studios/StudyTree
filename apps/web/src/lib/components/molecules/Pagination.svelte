<script lang="ts">
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import Select, { type SelectOption } from '#lib/components/atoms/Select.svelte';

  type Props = {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
    pageSizes?: readonly number[];
    enableKeyboardShortcuts?: boolean;
    pauseKeyboardShortcuts?: boolean;
    onpagechange: (nextPage: number) => void;
    onpagesizechange: (nextSize: number) => void;
  };

  let {
    page,
    pageSize,
    totalItems,
    totalPages,
    pageSizes = [10, 25, 50, 100],
    enableKeyboardShortcuts = false,
    pauseKeyboardShortcuts = false,
    onpagechange,
    onpagesizechange,
  }: Props = $props();

  let pageInput = $derived(String(page));

  const from = $derived(totalItems === 0 ? 0 : (page - 1) * pageSize + 1);
  const to = $derived(Math.min(page * pageSize, totalItems));
  const sizeOptions: readonly SelectOption[] = $derived(
    pageSizes.map((size) => ({ value: String(size), label: `${size} / page` })),
  );

  function jumpTo(target: number) {
    const clamped = Math.max(1, Math.min(totalPages, target));
    if (clamped !== page) {
      onpagechange(clamped);
    } else {
      pageInput = String(page);
    }
  }

  function handleJumpSubmit(event: SubmitEvent) {
    event.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (Number.isFinite(parsed)) {
      jumpTo(parsed);
    } else {
      pageInput = String(page);
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (!enableKeyboardShortcuts || pauseKeyboardShortcuts) return;
    const target = event.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable) {
        return;
      }
      if (target.closest('[data-open="true"]')) {
        return;
      }
    }

    if (event.key === '[' || (event.shiftKey && event.key === 'ArrowLeft')) {
      if (page > 1) {
        event.preventDefault();
        jumpTo(page - 1);
      }
    } else if (event.key === ']' || (event.shiftKey && event.key === 'ArrowRight')) {
      if (page < totalPages) {
        event.preventDefault();
        jumpTo(page + 1);
      }
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="pager">
  <div class="pager__left">
    <span class="pager__info">
      Showing {from.toLocaleString()}-{to.toLocaleString()} of {totalItems.toLocaleString()}
    </span>

    <Select
      value={String(pageSize)}
      options={sizeOptions}
      size="sm"
      placement="top"
      ariaLabel="Rows per page"
      onchange={(val) => {
        const parsed = Number.parseInt(val, 10);
        if (Number.isFinite(parsed)) {
          onpagesizechange(parsed);
        }
      }}
    />

    {#if enableKeyboardShortcuts}
      <span class="pager__kbd-hint">
        <span class="kbd">[</span><span class="kbd">]</span>
        or
        <span class="kbd">Shift</span>+<span class="kbd">&larr;</span><span class="kbd">
          &rarr;
        </span>
      </span>
    {/if}
  </div>

  <div class="pager__nav">
    <Button
      variant="outline"
      size="xs"
      class="pager__nav-btn"
      disabled={page <= 1}
      title="Previous page ([ or Shift+Left)"
      aria-label="Previous page"
      onclick={() => jumpTo(page - 1)}
    >
      <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
      <span class="pager__btn-lbl">Prev</span>
    </Button>

    <form class="pager__jump" onsubmit={handleJumpSubmit}>
      <span>Page</span>
      <input
        type="text"
        inputmode="numeric"
        class="pager__input"
        bind:value={pageInput}
        aria-label="Go to page number"
      />
      <span>of {totalPages.toLocaleString()}</span>
    </form>

    <Button
      variant="outline"
      size="xs"
      class="pager__nav-btn"
      disabled={page >= totalPages}
      title="Next page (] or Shift+Right)"
      aria-label="Next page"
      onclick={() => jumpTo(page + 1)}
    >
      <span class="pager__btn-lbl">Next</span>
      <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
    </Button>
  </div>
</div>

<style>
  .pager {
    position: sticky;
    bottom: 0;
    z-index: var(--z-sticky-bar);
    padding: 12px 20px;
    border-top: 1px solid var(--color-border);
    background-color: var(--color-pager-bg);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    box-shadow: var(--color-pager-shadow);
    border-radius: 0 0 var(--radius-lg) var(--radius-lg);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .pager__left {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .pager__info {
    font-size: 12.5px;
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  .pager__kbd-hint {
    font-size: 11.5px;
    color: var(--color-text-muted);
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 19px;
    height: 19px;
    padding: 0 5px;
    border-radius: 5px;
    font-family: var(--font-mono);
    font-size: 10.5px;
    font-weight: 600;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text-secondary);
  }

  .pager__nav {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: nowrap;
  }

  .pager__jump {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--color-text-secondary);
    padding: 0 4px;
  }

  .pager__input {
    width: 56px;
    height: 32px;
    padding: 0 6px;
    border-radius: 8px;
    text-align: center;
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text);
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    background-color: var(--color-input-bg);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-input-recess);
  }

  .pager__input:focus {
    outline: none;
    border-color: var(--color-brand-border);
    box-shadow:
      var(--color-input-recess),
      0 0 0 3px var(--color-focus-ring);
  }

  @media (max-width: 899px) {
    .pager {
      margin: 0 calc(var(--space-lg) * -1);
      padding: 12px var(--space-lg) calc(12px + env(safe-area-inset-bottom, 0px));
      border-radius: 0;
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }

    .pager__left {
      justify-content: space-between;
    }

    .pager__kbd-hint {
      display: none;
    }

    .pager__nav {
      justify-content: space-between;
      gap: 8px;
    }
  }

  @media (max-width: 640px) {
    .pager {
      margin: 0 calc(var(--space-md) * -1);
      padding: 12px var(--space-md) calc(12px + env(safe-area-inset-bottom, 0px));
    }
  }

  @media (max-width: 480px) {
    .pager__btn-lbl {
      display: none;
    }

    .pager :global(.pager__nav-btn) {
      width: 36px;
      height: 36px;
      padding: 0;
    }

    .pager__input {
      width: 52px;
      font-size: 16px;
    }
  }
</style>
