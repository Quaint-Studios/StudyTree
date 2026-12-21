import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { LANDING_FAQS, SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
import FaqCard, {
  getFaqItemsSignature,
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

  it('derives a stable items signature that changes only when item IDs or order change', () => {
    const copy = LANDING_FAQS.map((item) => ({ ...item }));
    expect(getFaqItemsSignature(copy)).toBe(getFaqItemsSignature(LANDING_FAQS));
    expect(getFaqItemsSignature(SUBITIZING_OVERVIEW_CONTENT.faqs)).not.toBe(
      getFaqItemsSignature(LANDING_FAQS),
    );
    expect(getFaqItemsSignature([...LANDING_FAQS].reverse())).not.toBe(
      getFaqItemsSignature(LANDING_FAQS),
    );
  });

  it('renders card and embedded SSR variants with scoped unique IDs and matching ARIA controls', () => {
    const landing = render(FaqCard, {
      props: { items: LANDING_FAQS },
      idPrefix: 'faq-a',
    });
    expect(landing.body).not.toContain('faq-card--embedded');
    expect(landing.body).toContain('aria-expanded="true"');
    expect(landing.body).toContain(LANDING_FAQS[0].answer);
    expect(landing.body).not.toContain(LANDING_FAQS[1].answer);

    const firstBtnMatch = landing.body.match(/id="([^"]+-btn-faq-free)"/);
    const firstControlsMatch = landing.body.match(/aria-controls="([^"]+-panel-faq-free)"/);
    expect(firstBtnMatch).not.toBeNull();
    expect(firstControlsMatch).not.toBeNull();
    expect(landing.body).toMatch(
      new RegExp(
        `id="${firstControlsMatch![1]}" class="faq-panel[^"]*" role="region" aria-labelledby="${firstBtnMatch![1]}"`,
      ),
    );

    const secondInstance = render(FaqCard, {
      props: { items: LANDING_FAQS },
      idPrefix: 'faq-b',
    });
    const secondBtnMatch = secondInstance.body.match(/id="([^"]+-btn-faq-free)"/);
    const secondControlsMatch = secondInstance.body.match(/aria-controls="([^"]+-panel-faq-free)"/);
    expect(secondBtnMatch).not.toBeNull();
    expect(secondControlsMatch).not.toBeNull();
    expect(secondBtnMatch![1]).not.toBe(firstBtnMatch![1]);
    expect(secondControlsMatch![1]).not.toBe(firstControlsMatch![1]);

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
