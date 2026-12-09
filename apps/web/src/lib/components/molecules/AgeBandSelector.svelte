<script lang="ts">
  import { Check, CircleExclamationPoint } from '@lucide/svelte';
  import type { AgeBand } from '#lib/domain/auth/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';

  type Props = {
    value?: AgeBand | '';
    guardianConfirmed?: boolean;
    error?: string;
    confirmError?: string;
    class?: string;
  };

  let {
    value = $bindable<AgeBand | ''>(''),
    guardianConfirmed = $bindable(false),
    error,
    confirmError,
    class: className = '',
  }: Props = $props();

  const bands: readonly { value: AgeBand; label: string }[] = [
    { value: 'under_13', label: 'Under 13' },
    { value: '13_to_17', label: '13 to 17' },
    { value: '18_plus', label: '18 or older' },
  ];
</script>

<div class="age-band {className}">
  <span class="age-band__label" id="age-band-label">Age group</span>
  <input type="hidden" name="ageBand" {value} />

  <div class="age-band__grid" role="radiogroup" aria-labelledby="age-band-label">
    {#each bands as band (band.value)}
      {@const selected = value === band.value}
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        class="age-band__card {selected ? 'age-band__card--selected' : ''}"
        onclick={() => {
          value = band.value;
          if (band.value !== 'under_13') {
            guardianConfirmed = false;
          }
        }}
      >
        {#if selected}
          <Check size={14} strokeWidth={2.2} aria-hidden="true" />
        {/if}
        <span>{band.label}</span>
      </button>
    {/each}
  </div>

  {#if error}
    <p class="age-band__error" role="alert">
      <CircleExclamationPoint size={14} strokeWidth={2} aria-hidden="true" />
      <span>{error}</span>
    </p>
  {/if}

  {#if value === 'under_13'}
    <div class="age-band__minor">
      <AlertBanner
        tone="info"
        message="For learners under 13, a parent or guardian must confirm account creation. StudyTree collects minimal data and never shows ads."
      />

      {#if guardianConfirmed}
        <input type="hidden" name="guardianConfirmed" value="on" />
      {/if}

      <button
        type="button"
        role="checkbox"
        aria-checked={guardianConfirmed}
        class="age-band__confirm {guardianConfirmed
          ? 'age-band__confirm--checked'
          : ''} {confirmError ? 'age-band__confirm--error' : ''}"
        onclick={() => {
          guardianConfirmed = !guardianConfirmed;
        }}
      >
        <span
          class="age-band__chk {guardianConfirmed ? 'age-band__chk--checked' : ''}"
          aria-hidden="true"
        >
          {#if guardianConfirmed}
            <Check size={13} strokeWidth={2.4} />
          {/if}
        </span>
        <span class="age-band__confirm-txt">
          I am a parent or guardian confirming this account for a learner under 13.
        </span>
      </button>

      {#if confirmError}
        <p class="age-band__error" role="alert">
          <CircleExclamationPoint size={14} strokeWidth={2} aria-hidden="true" />
          <span>{confirmError}</span>
        </p>
      {/if}
    </div>
  {/if}
</div>

<style>
  .age-band {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .age-band__label {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
  }

  .age-band__grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }

  .age-band__card {
    min-height: 44px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--color-border);
    background-color: var(--color-surface);
    color: var(--color-text);
    font-size: 13.5px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    transition:
      background-color var(--transition-fast),
      border-color var(--transition-fast),
      box-shadow var(--transition-fast);
  }

  .age-band__card:hover {
    background-color: var(--color-surface-hover);
  }

  .age-band__card:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .age-band__card--selected {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-border);
    color: var(--color-brand-subtle-fg);
    box-shadow:
      0 2px 0 0 var(--color-brand-soft-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .age-band__minor {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .age-band__confirm {
    width: 100%;
    display: flex;
    align-items: flex-start;
    gap: 11px;
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--color-border);
    background-color: var(--color-bg);
    text-align: left;
    transition:
      border-color var(--transition-fast),
      background-color var(--transition-fast);
  }

  .age-band__confirm:hover {
    border-color: var(--color-brand-border);
  }

  .age-band__confirm:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .age-band__confirm--checked {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-border);
  }

  .age-band__confirm--error {
    border-color: var(--color-error-border);
    background-color: var(--color-error-subtle);
  }

  .age-band__chk {
    width: 20px;
    height: 20px;
    border-radius: var(--radius-xs);
    border: 1.5px solid var(--color-border);
    background-color: var(--color-surface);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--color-brand-fg);
    margin-top: 1px;
  }

  .age-band__chk--checked {
    background-color: var(--color-brand);
    border-color: var(--color-brand-border);
  }

  .age-band__confirm-txt {
    font-size: 13px;
    line-height: 1.48;
    font-weight: 500;
    color: var(--color-text);
  }

  .age-band__error {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--color-error-fg);
  }

  @media (max-width: 520px) {
    .age-band__grid {
      grid-template-columns: 1fr;
      gap: 8px;
    }
  }
</style>
