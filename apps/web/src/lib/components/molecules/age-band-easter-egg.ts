/**
 * Pure click-streak state machine for the `18 or older` <-> `Senior` easter egg.
 */

export const SENIOR_EASTER_EGG_WINDOW_MS = 1400;

export type EasterEggVfxKind = 'ring' | 'burst' | 'stars';

export interface SeniorEasterEggState {
  readonly isSenior: boolean;
  readonly rapidClicks: number;
  readonly lastClickMs: number;
  readonly starPoolIndex: number;
}

export interface SeniorEasterEggResult {
  readonly state: SeniorEasterEggState;
  readonly vfx: EasterEggVfxKind | null;
  readonly pop: boolean;
  readonly poolIndex: number;
}

export function createSeniorEasterEggState(): SeniorEasterEggState {
  return {
    isSenior: false,
    rapidClicks: 0,
    lastClickMs: 0,
    starPoolIndex: 0,
  };
}

export function resetSeniorStreak(state: SeniorEasterEggState): SeniorEasterEggState {
  if (state.rapidClicks === 0) return state;
  return { ...state, rapidClicks: 0 };
}

export function stepSeniorEasterEgg(
  state: SeniorEasterEggState,
  nowMs: number,
): SeniorEasterEggResult {
  const withinWindow =
    state.lastClickMs > 0 && nowMs - state.lastClickMs <= SENIOR_EASTER_EGG_WINDOW_MS;
  const nextClicks = (withinWindow ? state.rapidClicks : 0) + 1;

  if (nextClicks === 5 || nextClicks === 7) {
    return {
      state: { ...state, rapidClicks: nextClicks, lastClickMs: nowMs },
      vfx: 'ring',
      pop: false,
      poolIndex: state.starPoolIndex,
    };
  }

  if (nextClicks >= 10) {
    const nextIsSenior = !state.isSenior;
    const vfx: EasterEggVfxKind = nextIsSenior ? 'burst' : 'stars';
    const poolIndex = state.starPoolIndex;
    return {
      state: {
        isSenior: nextIsSenior,
        rapidClicks: 0,
        lastClickMs: nowMs,
        starPoolIndex: vfx === 'stars' ? state.starPoolIndex + 1 : state.starPoolIndex,
      },
      vfx,
      pop: true,
      poolIndex,
    };
  }

  return {
    state: { ...state, rapidClicks: nextClicks, lastClickMs: nowMs },
    vfx: null,
    pop: false,
    poolIndex: state.starPoolIndex,
  };
}
