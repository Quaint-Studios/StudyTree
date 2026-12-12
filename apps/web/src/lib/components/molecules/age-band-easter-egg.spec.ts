import { describe, expect, it } from 'vitest';
import {
  createSeniorEasterEggState,
  resetSeniorStreak,
  SENIOR_EASTER_EGG_WINDOW_MS,
  stepSeniorEasterEgg,
} from '#lib/components/molecules/age-band-easter-egg.ts';

describe('age-band Senior easter egg streak machine', () => {
  it('triggers ring at 5 and 7, burst to Senior at 10, then ring/ring/stars back to 18 or older', () => {
    let state = createSeniorEasterEggState();
    let t = 1000;

    const firstCycleVfx: (string | null)[] = [];
    for (let i = 1; i <= 10; i += 1) {
      t += 120;
      const res = stepSeniorEasterEgg(state, t);
      state = res.state;
      firstCycleVfx.push(res.vfx);
      if (i === 10) {
        expect(res.pop).toBe(true);
      } else {
        expect(res.pop).toBe(false);
      }
    }

    expect(firstCycleVfx).toEqual([
      null,
      null,
      null,
      null,
      'ring',
      null,
      'ring',
      null,
      null,
      'burst',
    ]);
    expect(state.isSenior).toBe(true);
    expect(state.rapidClicks).toBe(0);

    const secondCycleVfx: (string | null)[] = [];
    for (let i = 1; i <= 10; i += 1) {
      t += 120;
      const res = stepSeniorEasterEgg(state, t);
      state = res.state;
      secondCycleVfx.push(res.vfx);
    }

    expect(secondCycleVfx).toEqual([
      null,
      null,
      null,
      null,
      'ring',
      null,
      'ring',
      null,
      null,
      'stars',
    ]);
    expect(state.isSenior).toBe(false);
    expect(state.starPoolIndex).toBe(1);
  });

  it('resets streak cleanly after timeout or switching bands without reverting Senior mode', () => {
    let state = createSeniorEasterEggState();
    let t = 500;
    for (let i = 0; i < 4; i += 1) {
      t += 100;
      state = stepSeniorEasterEgg(state, t).state;
    }
    expect(state.rapidClicks).toBe(4);

    // Pausing longer than the rapid-click window restarts the count at 1
    const afterPause = stepSeniorEasterEgg(state, t + SENIOR_EASTER_EGG_WINDOW_MS + 1);
    expect(afterPause.state.rapidClicks).toBe(1);
    expect(afterPause.vfx).toBeNull();

    const reset = resetSeniorStreak({ ...afterPause.state, isSenior: true });
    expect(reset.rapidClicks).toBe(0);
    expect(reset.isSenior).toBe(true);
  });
});
