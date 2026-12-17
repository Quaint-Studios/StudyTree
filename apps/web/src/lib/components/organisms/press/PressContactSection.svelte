<script lang="ts">
  import PressSection from '#lib/components/organisms/press/PressSection.svelte';
  import { PRESS_CONTACT } from '#lib/domain/press/press-kit-data.ts';

  const PRESS_MAILTO = `mailto:${PRESS_CONTACT.pressEmail}`;
  const FOUNDER_MAILTO = `mailto:${PRESS_CONTACT.founderEmail}`;
</script>

<PressSection id="sec-contact" title={PRESS_CONTACT.heading}>
  <div class="contact-card">
    <p class="contact-card__primary">
      General press and media inquiries:
      <a class="inline-link" href={PRESS_MAILTO}>{PRESS_CONTACT.pressEmail}</a>. Direct founder
      inquiries: {PRESS_CONTACT.founderName}
      (<a class="inline-link" href={FOUNDER_MAILTO}>{PRESS_CONTACT.founderEmail}</a>).
    </p>
    <p class="contact-card__note">{PRESS_CONTACT.permissionNote}</p>
  </div>
</PressSection>

<style>
  .contact-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 14px;
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .contact-card__primary {
    font-size: 0.96875rem;
    line-height: 1.6;
    color: var(--color-text);
  }

  .contact-card__note {
    font-size: 0.84375rem;
    line-height: 1.55;
    color: var(--color-text-secondary);
    padding-top: 10px;
    border-top: 1px solid var(--color-border-subtle);
  }
</style>
