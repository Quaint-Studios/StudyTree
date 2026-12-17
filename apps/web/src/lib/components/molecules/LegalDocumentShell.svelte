<script lang="ts">
  import type { Snippet } from 'svelte';

  export interface LegalTocItem {
    readonly id: string;
    readonly label: string;
  }

  type Props = {
    headingId: string;
    title: string;
    effectiveDate: string;
    lastUpdated: string;
    tocItems: readonly LegalTocItem[];
    intro: Snippet;
    children: Snippet;
  };

  let { headingId, title, effectiveDate, lastUpdated, tocItems, intro, children }: Props = $props();
</script>

<article class="legal-doc" aria-labelledby={headingId}>
  <header class="legal-header">
    <h1 id={headingId} class="legal-title">{title}</h1>
    <div class="legal-dates">
      <span>Effective date: {effectiveDate}</span>
      <span class="legal-dates__sep" aria-hidden="true">|</span>
      <span>Last updated: {lastUpdated}</span>
    </div>
    {@render intro()}
  </header>

  <nav class="legal-toc" aria-label="Table of contents">
    <h2 class="legal-toc__title">Contents</h2>
    <ol class="legal-toc__list">
      {#each tocItems as item (item.id)}
        <li>
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
          <a href={`#${item.id}`} class="legal-toc__link">{item.label}</a>
        </li>
      {/each}
    </ol>
  </nav>

  {@render children()}
</article>

<style>
  .legal-doc {
    width: 100%;
    max-width: 780px;
    margin: 0 auto;
    padding: var(--space-md) 0 var(--space-2xl);
    display: flex;
    flex-direction: column;
    gap: var(--space-xl);
    color: var(--color-text);
  }

  .legal-header {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    padding-bottom: var(--space-lg);
    border-bottom: 1px solid var(--color-border);
  }

  .legal-title {
    font-family: var(--font-display);
    font-size: clamp(2rem, 4vw, 2.625rem);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.03em;
    color: var(--color-text);
  }

  .legal-dates {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2xs) var(--space-sm);
    font-size: var(--font-size-sm);
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .legal-dates__sep {
    color: var(--color-border);
  }

  .legal-doc :global(.legal-intro) {
    font-size: var(--font-size-lg);
    line-height: 1.65;
    color: var(--color-text-secondary);
  }

  .legal-toc {
    padding: var(--space-lg);
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .legal-toc__title {
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--color-text);
  }

  .legal-toc__list {
    list-style: none;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-2xs) var(--space-lg);
  }

  .legal-toc__link {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    font-size: var(--font-size-sm);
    line-height: 1.45;
    color: var(--color-text-secondary);
    text-decoration: underline;
    text-decoration-color: transparent;
    text-underline-offset: 3px;
    transition:
      color var(--transition-fast),
      text-decoration-color var(--transition-fast);
  }

  .legal-toc__link:hover {
    color: var(--color-text);
    text-decoration-color: var(--color-brand);
  }

  .legal-toc__link:focus-visible,
  .legal-doc :global(.legal-link:focus-visible) {
    outline: 2px solid var(--color-brand);
    outline-offset: 3px;
    border-radius: var(--radius-xs);
  }

  .legal-doc :global(.legal-section) {
    scroll-margin-top: 88px;
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
  }

  .legal-doc :global(.legal-section h2) {
    font-family: var(--font-display);
    font-size: clamp(1.375rem, 2.6vw, 1.625rem);
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.02em;
    color: var(--color-text);
    padding-top: var(--space-xs);
    border-top: 1px solid var(--color-border-subtle);
  }

  .legal-doc :global(.legal-section h3) {
    font-family: var(--font-display);
    font-size: var(--font-size-xl);
    font-weight: 600;
    line-height: 1.3;
    letter-spacing: -0.015em;
    color: var(--color-text);
    margin-top: var(--space-xs);
  }

  .legal-doc :global(.legal-section p),
  .legal-doc :global(.legal-section li) {
    font-size: var(--font-size-base);
    line-height: 1.68;
    color: var(--color-text-secondary);
  }

  .legal-doc :global(.legal-section strong) {
    color: var(--color-text);
    font-weight: 600;
  }

  .legal-doc :global(.legal-section ul),
  .legal-doc :global(.legal-section ol) {
    padding-left: var(--space-lg);
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .legal-doc :global(.legal-section code) {
    font-family: var(--font-mono);
    font-size: 0.875em;
    padding: 0.1em 0.35em;
    border-radius: var(--radius-xs);
    background-color: var(--color-surface-subtle);
    color: var(--color-text);
    overflow-wrap: anywhere;
  }

  .legal-doc :global(.legal-link) {
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-decoration-color: var(--color-brand-subtle-border);
    text-underline-offset: 3px;
    transition:
      color var(--transition-fast),
      text-decoration-color var(--transition-fast);
  }

  .legal-doc :global(.legal-link:hover) {
    color: var(--color-text);
    text-decoration-color: var(--color-brand);
  }

  .legal-doc :global(.legal-callout) {
    padding: var(--space-md) var(--space-lg);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    border-left: 3px solid var(--color-brand-border);
    border-radius: var(--radius-md);
  }

  .legal-doc :global(.legal-callout p) {
    color: var(--color-text);
    line-height: 1.65;
  }

  .legal-doc :global(.legal-conspicuous) {
    padding: var(--space-lg);
    background-color: var(--color-warning-subtle);
    border: 1px solid var(--color-warning-border);
    border-left: 3px solid var(--color-warning-dot);
    border-radius: var(--radius-md);
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .legal-doc :global(.legal-conspicuous h3) {
    margin-top: 0;
    color: var(--color-text);
  }

  .legal-doc :global(.legal-conspicuous h3:not(:first-child)) {
    margin-top: var(--space-xs);
  }

  .legal-doc :global(.legal-conspicuous p) {
    color: var(--color-text);
  }

  .legal-doc :global(.legal-conspicuous strong) {
    font-weight: 700;
  }

  .legal-doc :global(.table-scroll) {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
  }

  .legal-doc :global(.legal-table) {
    width: 100%;
    min-width: 640px;
    border-collapse: collapse;
    font-size: var(--font-size-sm);
    line-height: 1.55;
  }

  .legal-doc :global(.legal-table--summary) {
    min-width: 540px;
  }

  .legal-doc :global(.legal-table th),
  .legal-doc :global(.legal-table td) {
    text-align: left;
    vertical-align: top;
    padding: var(--space-sm) var(--space-md);
    border-bottom: 1px solid var(--color-border-subtle);
    color: var(--color-text-secondary);
  }

  .legal-doc :global(.legal-table thead th) {
    font-weight: 700;
    color: var(--color-text);
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border);
  }

  .legal-doc :global(.legal-table tbody th) {
    font-weight: 600;
    color: var(--color-text);
    width: 28%;
  }

  .legal-doc :global(.legal-table tbody tr:last-child th),
  .legal-doc :global(.legal-table tbody tr:last-child td) {
    border-bottom: none;
  }

  @media (max-width: 640px) {
    .legal-doc {
      padding: var(--space-xs) 0 var(--space-xl);
      gap: var(--space-lg);
    }

    .legal-toc {
      padding: var(--space-md);
    }

    .legal-toc__list {
      grid-template-columns: 1fr;
      gap: var(--space-2xs);
    }

    .legal-toc__link {
      min-height: 40px;
    }

    .legal-doc :global(.legal-intro) {
      font-size: var(--font-size-base);
    }

    .legal-doc :global(.legal-section p),
    .legal-doc :global(.legal-section li) {
      font-size: 0.9375rem;
    }

    .legal-doc :global(.legal-conspicuous) {
      padding: var(--space-md);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .legal-toc__link,
    .legal-doc :global(.legal-link) {
      transition: none;
    }
  }

  @media print {
    .legal-doc {
      max-width: none;
      padding: 0;
      gap: 1rem;
      color: black;
    }

    .legal-toc {
      display: none;
    }

    .legal-header,
    .legal-doc :global(.legal-section h2),
    .legal-doc :global(.legal-callout),
    .legal-doc :global(.legal-conspicuous),
    .legal-doc :global(.table-scroll),
    .legal-doc :global(.legal-table th),
    .legal-doc :global(.legal-table td) {
      border-color: gray;
      background-color: white;
      color: black;
    }

    .legal-doc :global(.legal-section p),
    .legal-doc :global(.legal-section li),
    .legal-doc :global(.legal-intro),
    .legal-dates,
    .legal-doc :global(.legal-link),
    .legal-doc :global(.legal-section code) {
      color: black;
      background-color: transparent;
    }

    .legal-title,
    .legal-doc :global(.legal-section h2),
    .legal-doc :global(.legal-section h3) {
      break-after: avoid;
      page-break-after: avoid;
    }

    .legal-doc :global(.table-scroll) {
      overflow: visible;
      border-radius: 0;
    }

    .legal-doc :global(.legal-table),
    .legal-doc :global(.legal-table--summary) {
      min-width: 0;
      font-size: 9pt;
    }

    .legal-doc :global(.legal-table tr),
    .legal-doc :global(.legal-callout),
    .legal-doc :global(.legal-conspicuous) {
      break-inside: avoid;
      page-break-inside: avoid;
    }
  }
</style>
