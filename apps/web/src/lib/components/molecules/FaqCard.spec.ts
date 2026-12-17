import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { LANDING_FAQS, SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
import FaqCard, {
  resolveInitialOpenFaqIds,
  toggleOpenFaqIds,
} from '#lib/components/molecules/FaqCard.svelte';

describe('FaqCard single and multiple open modes', () => {
  it('opens one item at a time in single mode and closes the active item on second toggle', () => {
    const firstId = LANDING_FAQS[0].id;
    const secondId = LANDING_FAQS[1].id;

    let openIds = resolveInitialOpenFaqIds('single', firstId);
    expect(openIds).toEqual([firstId]);

    openIds = toggleOpenFaqIds(openIds, secondId, 'single');
    expect(openIds).toEqual([secondId]);

    openIds = toggleOpenFaqIds(openIds, secondId, 'single');
    expect(openIds).toEqual([]);
  });

  it('keeps multiple items open in multiple mode and toggles each item independently', () => {
    const [first, second] = SUBITIZING_OVERVIEW_CONTENT.faqs;

    let openIds = resolveInitialOpenFaqIds('multiple', first.id);
    expect(openIds).toEqual([first.id]);

    openIds = toggleOpenFaqIds(openIds, second.id, 'multiple');
    expect(openIds).toEqual([first.id, second.id]);

    openIds = toggleOpenFaqIds(openIds, first.id, 'multiple');
    expect(openIds).toEqual([second.id]);

    expect(resolveInitialOpenFaqIds('multiple', first.id, [])).toEqual([]);
    expect(resolveInitialOpenFaqIds('multiple', null, [first.id, second.id])).toEqual([
      first.id,
      second.id,
    ]);
  });

  it('renders card and embedded SSR variants with accurate initial ARIA expansion', () => {
    const landing = render(FaqCard, {
      props: { items: LANDING_FAQS },
    });
    expect(landing.body).not.toContain('faq-card--embedded');
    expect(landing.body).toContain('id="faq-btn-faq-free"');
    expect(landing.body).toContain('aria-expanded="true"');
    expect(landing.body).toContain(LANDING_FAQS[0].answer);
    expect(landing.body).not.toContain(LANDING_FAQS[1].answer);

    const [first, second] = SUBITIZING_OVERVIEW_CONTENT.faqs;
    const embeddedMulti = render(FaqCard, {
      props: {
        items: SUBITIZING_OVERVIEW_CONTENT.faqs,
        mode: 'multiple',
        variant: 'embedded',
        defaultOpenIds: [first.id, second.id],
      },
    });
    expect(embeddedMulti.body).toContain('faq-card--embedded');
    expect(embeddedMulti.body).toContain(first.answer);
    expect(embeddedMulti.body).toContain(second.answer);
  });
});
