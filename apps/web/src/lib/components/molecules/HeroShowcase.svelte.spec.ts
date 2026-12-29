import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { analytics } from '#lib/client/analytics.ts';
import HeroShowcase from '#lib/components/molecules/HeroShowcase.svelte';

function preventAnchorNavigation(event: MouseEvent) {
  if ((event.target as Element | null)?.closest('a[href]')) {
    event.preventDefault();
  }
}

describe('HeroShowcase molecule', () => {
  afterEach(() => {
    document.removeEventListener('click', preventAnchorNavigation);
    vi.restoreAllMocks();
  });

  it('renders all 3 subject cards with zero Ready chip and Soon strictly on upcoming cards', async () => {
    await page.viewport(1280, 800);
    render(HeroShowcase);

    await expect
      .element(page.getByRole('heading', { name: 'Try an interactive lesson' }))
      .toBeVisible();
    await expect
      .element(page.getByText('Start with Mathematics or preview what is coming next.'))
      .toBeVisible();

    const mathCard = page.getByRole('button', { name: /Mathematics/ });
    await expect.element(mathCard).toBeVisible();
    await expect
      .element(mathCard.getByText('Visual number sense, subitizing, and clear prerequisites.'))
      .toBeVisible();
    await expect.element(mathCard.getByText('Try Preview')).toBeVisible();
    await expect.element(mathCard.getByText('Soon')).not.toBeInTheDocument();

    await expect.element(page.getByText('Science')).toBeVisible();
    await expect.element(page.getByText('Reading & Literacy')).toBeVisible();
    await expect.element(page.getByText('Ready', { exact: true })).not.toBeInTheDocument();

    const upcomingCards = document.querySelectorAll('.course-card--soon');
    expect(upcomingCards).toHaveLength(2);
    for (const card of upcomingCards) {
      expect(card.getAttribute('aria-disabled')).toBe('true');
      const cornerPill = card.querySelector('.art-corner-pill');
      expect(cornerPill?.textContent?.trim()).toBe('Soon');
    }
  });

  it('auto-flashes on Try Preview and Try Again, tracks completion on correct answer, and tracks only Hero CTA Click on View Course', async () => {
    const trackSpy = vi.spyOn(analytics, 'track').mockReturnValue(true);
    document.addEventListener('click', preventAnchorNavigation);

    await page.viewport(1280, 800);
    render(HeroShowcase);

    await page.getByRole('button', { name: /Mathematics/ }).click();

    expect(trackSpy).toHaveBeenCalledWith('Hero Preview Started', { subject: 'math' });

    const backBtn = page.getByRole('button', { name: 'Back' });
    await expect.element(backBtn).toBeVisible();

    const viewCourseLink = page.getByRole('link', { name: 'View Course' }).first();
    await expect.element(viewCourseLink).toBeVisible();
    await expect.element(viewCourseLink).toHaveAttribute('href', '/learn/math/subitizing');

    await expect
      .element(page.getByRole('button', { name: 'Show Counters' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByText('Ready to see how many?')).not.toBeInTheDocument();

    const keyFive = page.getByRole('button', { name: 'Choose 5' });
    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    await expect.element(keyFive).toBeEnabled();

    await keyFive.click();

    await expect.element(page.getByText('Yes, 5! 3 and 2 make 5.')).toBeVisible();
    expect(trackSpy).toHaveBeenCalledWith('Hero Preview Completed', { subject: 'math' });

    const tryAgainBtn = page.getByRole('button', { name: 'Try Again' });
    await expect.element(tryAgainBtn).toBeVisible();

    await tryAgainBtn.click();
    await expect
      .element(page.getByRole('button', { name: 'Show Counters' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    await expect.element(keyFive).toBeEnabled();

    trackSpy.mockClear();
    await viewCourseLink.click();
    expect(trackSpy).toHaveBeenCalledTimes(1);
    expect(trackSpy).toHaveBeenCalledWith('Hero CTA Click', { target: 'open_full_lesson' });
    expect(trackSpy).not.toHaveBeenCalledWith('Lesson Launched', expect.anything());

    await backBtn.click();
    await expect
      .element(page.getByRole('heading', { name: 'Try an interactive lesson' }))
      .toBeVisible();
  });

  it('tracks Hero Preview Completed and shows gentle non-punitive feedback on a miss', async () => {
    const trackSpy = vi.spyOn(analytics, 'track').mockReturnValue(true);
    document.addEventListener('click', preventAnchorNavigation);

    await page.viewport(1280, 800);
    render(HeroShowcase);

    await page.getByRole('button', { name: /Mathematics/ }).click();
    await expect
      .element(page.getByRole('button', { name: 'Show Counters' }))
      .not.toBeInTheDocument();

    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    const keyThree = page.getByRole('button', { name: 'Choose 3' });
    await expect.element(keyThree).toBeEnabled();

    await keyThree.click();

    await expect.element(page.getByText('There were 5. 3 and 2 make 5.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    expect(trackSpy).toHaveBeenCalledWith('Hero Preview Completed', { subject: 'math' });

    trackSpy.mockClear();
    const footerViewCourseLink = page.getByRole('link', { name: 'View Course' }).nth(1);
    await footerViewCourseLink.click();
    expect(trackSpy).toHaveBeenCalledTimes(1);
    expect(trackSpy).toHaveBeenCalledWith('Hero CTA Click', { target: 'open_full_lesson' });
    expect(trackSpy).not.toHaveBeenCalledWith('Lesson Launched', expect.anything());
  });

  it('enters steady ask phase immediately without flashing when prefers-reduced-motion is enabled', async () => {
    const originalMatchMedia = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
      if (query === '(prefers-reduced-motion: reduce)') {
        return {
          matches: true,
          media: query,
          onchange: null,
          addListener: () => {},
          removeListener: () => {},
          addEventListener: () => {},
          removeEventListener: () => {},
          dispatchEvent: () => false,
        } as MediaQueryList;
      }
      return originalMatchMedia(query);
    });

    await page.viewport(1280, 800);
    render(HeroShowcase);

    await page.getByRole('button', { name: /Mathematics/ }).click();

    await expect
      .element(page.getByRole('button', { name: 'Show Counters' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Peek Again' })).not.toBeInTheDocument();
    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    await expect
      .element(page.getByRole('img', { name: 'Five-frame showing 3 green and 2 blue tokens' }))
      .toBeVisible();

    const keyFive = page.getByRole('button', { name: 'Choose 5' });
    await expect.element(keyFive).toBeEnabled();
    await keyFive.click();
    await expect.element(page.getByText('Yes, 5! 3 and 2 make 5.')).toBeVisible();

    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    await expect.element(keyFive).toBeEnabled();
  });
});
