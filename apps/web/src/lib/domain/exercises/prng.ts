/**
 * Pure deterministic pseudo-random number generator utilities (Mulberry32).
 *
 * Uses uint32 arithmetic exclusively so generated layouts and VFX spreads are
 * reproducible across Node, browsers, Cloudflare Workers, and future native clients.
 */

export type Rng = () => number;

const DEFAULT_FALLBACK_SEED = 0x51a7_3e11;

export function normalizeSeed(seed: number): number {
  if (!Number.isFinite(seed)) {
    return DEFAULT_FALLBACK_SEED;
  }
  const intSeed = Math.trunc(seed) >>> 0;
  return intSeed === 0 ? DEFAULT_FALLBACK_SEED : intSeed;
}

export function createSeededRng(seed: number): Rng {
  let state = normalizeSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function deriveRoundSeed(baseSeed: number, roundIndex: number, salt = 0): number {
  const safeBase = normalizeSeed(baseSeed);
  const safeRound = Number.isFinite(roundIndex) ? Math.trunc(roundIndex) >>> 0 : 0;
  const safeSalt = Number.isFinite(salt) ? Math.trunc(salt) >>> 0 : 0;

  let mixed = (safeBase ^ Math.imul(safeRound + 1, 0x9e3779b1)) >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 0x85ebca6b) >>> 0;
  mixed = (mixed ^ Math.imul(safeSalt + 1, 0xc2b2ae35)) >>> 0;
  mixed = (mixed ^ (mixed >>> 13)) >>> 0;
  return mixed === 0 ? DEFAULT_FALLBACK_SEED : mixed;
}

export function randomInRange(rng: Rng, min: number, max: number): number {
  if (max <= min) return min;
  return min + rng() * (max - min);
}
