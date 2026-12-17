<script lang="ts">
  import { resolve } from '$app/paths';

  export interface BreadcrumbItem {
    readonly label: string;
    readonly href?: string;
  }

  type Props = {
    items: readonly BreadcrumbItem[];
    ariaLabel?: string;
    class?: string;
  };

  let { items, ariaLabel = 'Breadcrumb', class: className = '' }: Props = $props();

  function isSafeInternalPath(href: string): boolean {
    return href.startsWith('/') && !href.startsWith('//');
  }
</script>

<nav class={className ? `crumbs ${className}` : 'crumbs'} aria-label={ariaLabel}>
  {#each items as item, index (`${item.href ?? ''}:${item.label}`)}
    {@const isLast = index === items.length - 1}
    {#if index > 0}
      <span aria-hidden="true">/</span>
    {/if}
    {#if !isLast && item.href && isSafeInternalPath(item.href)}
      <a href={resolve(item.href as '/')}>{item.label}</a>
    {:else}
      <span class="crumbs__current" aria-current={isLast ? 'page' : undefined}>{item.label}</span>
    {/if}
  {/each}
</nav>

<style>
  .crumbs {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-muted);
    flex-wrap: wrap;
  }

  .crumbs a {
    color: var(--color-text-secondary);
    text-decoration: none;
    transition: color 140ms ease;
  }

  .crumbs a:hover {
    color: var(--color-text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .crumbs a:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .crumbs__current {
    color: var(--color-text);
    font-weight: 600;
  }

  @media (prefers-reduced-motion: reduce) {
    .crumbs a {
      transition: none;
    }
  }
</style>
