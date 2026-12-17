<script lang="ts">
  import PressCopyButton from '#lib/components/organisms/press/PressCopyButton.svelte';
  import PressSection from '#lib/components/organisms/press/PressSection.svelte';
  import type { AnalyticsEventPropsMap } from '#lib/domain/analytics/index.ts';
  import {
    PRESS_BOILERPLATE_LONG,
    PRESS_BOILERPLATE_LONG_PARAGRAPHS,
    PRESS_BOILERPLATE_SHORT,
    PRESS_ENTITY_STATEMENT,
    PRESS_FACTS,
    PRESS_FUNDING_STATEMENT,
  } from '#lib/domain/press/press-kit-data.ts';

  type Props = {
    copiedKey: string | null;
    onCopy: (
      key: string,
      text: string,
      announcement: string,
      analyticsItem: AnalyticsEventPropsMap['Press Copy Action']['item'],
    ) => void;
  };

  let { copiedKey, onCopy }: Props = $props();

  function countWords(text: string): number {
    const trimmed = text.trim();
    return trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
  }

  const SHORT_BOILERPLATE_WORD_COUNT = countWords(PRESS_BOILERPLATE_SHORT);
  const LONG_BOILERPLATE_WORD_COUNT = countWords(PRESS_BOILERPLATE_LONG);
</script>

<PressSection id="sec-descriptions" title="Project descriptions">
  <div class="bp-grid">
    <article class="bp-card">
      <div class="bp-card__top">
        <h3 class="bp-card__label">Short description ({SHORT_BOILERPLATE_WORD_COUNT} words)</h3>
        <PressCopyButton
          copied={copiedKey === 'bp-short'}
          label="Copy"
          idleVariant="outline"
          onclick={() =>
            onCopy(
              'bp-short',
              PRESS_BOILERPLATE_SHORT,
              'Copied short description to clipboard.',
              'boilerplate_short',
            )}
        />
      </div>
      <div class="bp-card__body">
        <p>{PRESS_BOILERPLATE_SHORT}</p>
      </div>
    </article>

    <article class="bp-card">
      <div class="bp-card__top">
        <h3 class="bp-card__label">Full boilerplate ({LONG_BOILERPLATE_WORD_COUNT} words)</h3>
        <PressCopyButton
          copied={copiedKey === 'bp-long'}
          label="Copy"
          idleVariant="outline"
          onclick={() =>
            onCopy(
              'bp-long',
              PRESS_BOILERPLATE_LONG,
              'Copied full boilerplate to clipboard.',
              'boilerplate_long',
            )}
        />
      </div>
      <div class="bp-card__body">
        {#each PRESS_BOILERPLATE_LONG_PARAGRAPHS as paragraph (paragraph)}
          <p>{paragraph}</p>
        {/each}
      </div>
    </article>
  </div>
</PressSection>

<PressSection id="sec-facts" title="Fact sheet">
  {#snippet headerRight()}
    <div class="pill-cluster">
      <span class="pill pill--brand">Code: GNU AGPLv3</span>
      <span class="pill pill--info">Curriculum: CC BY-SA 4.0</span>
      <span class="pill">Mark: Quaint Studios LLC</span>
    </div>
  {/snippet}

  <dl class="fact-grid">
    {#each PRESS_FACTS as fact (fact.id)}
      <div class="fact-item">
        <dt class="fact-item__k">{fact.label}</dt>
        <dd class="fact-item__v">
          {#if fact.href}
            <!-- eslint-disable svelte/no-navigation-without-resolve -->
            <a class="inline-link" href={fact.href} target="_blank" rel="noopener">
              {fact.value}
            </a>
            <!-- eslint-enable svelte/no-navigation-without-resolve -->
          {:else}
            {fact.value}
          {/if}
        </dd>
      </div>
    {/each}
  </dl>

  <div class="statement-grid">
    <article class="statement-card">
      <h3 class="statement-card__title">Entity &amp; governance</h3>
      <p class="statement-card__text">{PRESS_ENTITY_STATEMENT}</p>
    </article>

    <article class="statement-card">
      <h3 class="statement-card__title">Funding &amp; sustainability</h3>
      <p class="statement-card__text">{PRESS_FUNDING_STATEMENT}</p>
    </article>
  </div>
</PressSection>

<style>
  .bp-grid {
    display: grid;
    grid-template-columns: 1fr 1.35fr;
    gap: 16px;
    align-items: start;
  }

  .bp-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .bp-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .bp-card__label,
  .statement-card__title {
    font-family: var(--font-display);
    font-size: 0.9375rem;
    font-weight: 700;
    color: var(--color-text);
  }

  .bp-card__body {
    font-size: 0.875rem;
    line-height: 1.65;
    color: var(--color-text-secondary);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .fact-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    border: 1px solid var(--color-border);
    border-radius: 14px;
    background-color: var(--color-surface);
    overflow: hidden;
  }

  .fact-item {
    padding: 14px 16px;
    border-bottom: 1px solid var(--color-border-subtle);
    border-right: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .fact-item__k {
    font-size: 12px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .fact-item__v {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text);
  }

  .statement-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }

  .statement-card {
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .statement-card__text {
    font-size: 0.875rem;
    line-height: 1.6;
    color: var(--color-text-secondary);
  }

  @media (max-width: 768px) {
    .bp-grid,
    .statement-grid,
    .fact-grid {
      grid-template-columns: 1fr;
    }

    .fact-item {
      border-right: none;
    }
  }
</style>
