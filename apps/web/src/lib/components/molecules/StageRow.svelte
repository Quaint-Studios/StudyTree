<script lang="ts">
  import { resolve } from '$app/paths';
  import { DEVELOPMENTAL_STAGES, type DevelopmentalStage } from '#lib/domain/curriculum/catalog.ts';

  type Props = {
    stages?: readonly DevelopmentalStage[];
    class?: string;
  };

  let { stages = DEVELOPMENTAL_STAGES, class: className = '' }: Props = $props();
</script>

<div class="stage-card {className}">
  <ol class="stage-ol">
    {#each stages as stage (stage.stageNumber)}
      <li class="stage-item">
        <a
          href={resolve(`/learn/math?stage=${stage.stageNumber}` as '/')}
          class="stage-link"
          aria-label={`Explore ${stage.fullLabel} in Mathematics`}
        >
          <div class="stage-node-wrap">
            <span class="stage-node" aria-hidden="true">{stage.num}</span>
          </div>
          <div class="stage-copy">
            <span class="stage-kicker">{stage.stageLabel}</span>
            <h3 class="stage-name">{stage.name}</h3>
            <p class="stage-desc">{stage.description}</p>
          </div>
        </a>
      </li>
    {/each}
  </ol>
</div>

<style>
  .stage-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .stage-ol {
    list-style: none;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    grid-auto-rows: 1fr;
  }

  .stage-item {
    position: relative;
    display: flex;
  }

  .stage-link {
    width: 100%;
    height: 100%;
    padding: 24px 22px 26px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--space-sm);
    text-decoration: none;
    color: inherit;
    transition: background-color 140ms ease;
  }

  .stage-link:hover {
    background-color: var(--color-surface-hover);
  }

  .stage-link:hover .stage-name {
    color: var(--color-brand-subtle-fg);
  }

  .stage-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
    background-color: var(--color-surface-hover);
  }

  .stage-item:nth-child(n + 4) {
    border-top: 1px solid var(--color-border-subtle);
  }

  .stage-node-wrap {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 36px;
  }

  /* Horizontal progression rails connecting desktop stages 01-03 and 04-06. */
  .stage-node-wrap::before,
  .stage-node-wrap::after {
    content: '';
    position: absolute;
    top: 50%;
    height: 2px;
    background: var(--color-brand-subtle-border);
    transform: translateY(-50%);
    z-index: 0;
  }

  .stage-node-wrap::before {
    left: -22px;
    right: calc(50% + 18px);
  }

  .stage-node-wrap::after {
    left: calc(50% + 18px);
    right: -22px;
  }

  .stage-item:nth-child(1) .stage-node-wrap::before,
  .stage-item:nth-child(4) .stage-node-wrap::before {
    display: none;
  }

  .stage-item:nth-child(3) .stage-node-wrap::after {
    background: linear-gradient(90deg, var(--color-brand-subtle-border), transparent);
  }

  .stage-item:nth-child(6) .stage-node-wrap::after {
    display: none;
  }

  .stage-node {
    position: relative;
    z-index: 1;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-subtle);
    border: 1.5px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }

  .stage-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: center;
  }

  .stage-kicker {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--color-brand-subtle-fg);
  }

  .stage-name {
    font-family: var(--font-display);
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text);
  }

  .stage-desc {
    margin-top: 4px;
    font-size: 0.84375rem;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 30ch;
  }

  /* Equal-height vertical circular rail on narrow viewports. */
  @media (max-width: 780px) {
    .stage-ol {
      grid-template-columns: 1fr;
      grid-auto-rows: 1fr;
    }

    .stage-item {
      border-top: 1px solid var(--color-border-subtle);
    }

    .stage-link {
      flex-direction: row;
      align-items: center;
      text-align: left;
      padding: 18px;
      gap: 14px;
    }

    .stage-item:first-child {
      border-top: none;
    }

    .stage-node-wrap {
      width: 34px;
      height: 100%;
      align-self: stretch;
      flex-shrink: 0;
    }

    .stage-node-wrap::before,
    .stage-node-wrap::after {
      left: 50%;
      right: auto;
      width: 2px;
      height: auto;
      transform: translateX(-50%);
      background: var(--color-brand-subtle-border);
    }

    .stage-node-wrap::before {
      top: -18px;
      bottom: calc(50% + 18px);
    }

    .stage-node-wrap::after {
      top: calc(50% + 18px);
      bottom: -18px;
    }

    .stage-item:nth-child(4) .stage-node-wrap::before {
      display: block;
    }

    .stage-item:nth-child(3) .stage-node-wrap::after {
      background: var(--color-brand-subtle-border);
    }

    .stage-item:first-child .stage-node-wrap::before {
      display: none;
    }

    .stage-item:last-child .stage-node-wrap::after {
      display: none;
    }

    .stage-copy {
      align-items: flex-start;
      gap: 2px;
    }

    .stage-desc {
      max-width: none;
      font-size: 0.8125rem;
      margin-top: 2px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .stage-link {
      transition: none;
    }
  }
</style>
