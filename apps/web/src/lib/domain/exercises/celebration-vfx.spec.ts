import { describe, expect, it } from 'vitest';
import {
  createSeededRng,
  deriveRoundSeed,
  getEvenBurstPips,
  getSparkleStars,
  normalizeSeed,
  PRECOMPUTED_STAR_POOL_SIZE,
  randomInRange,
} from '#lib/domain/exercises/index.ts';

const VALID_STAR_COLORS = new Set(['#7ecf58', '#38c2ff', '#ffc436']);

describe('exercises PRNG', () => {
  it('produces identical deterministic sequences for the same seed', () => {
    const a = createSeededRng(42);
    const b = createSeededRng(42);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());

    expect(seqA).toEqual(seqB);
    expect(seqA.every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it('normalizes edge-case, overflow, fractional, and non-finite seeds cleanly', () => {
    for (const edge of [
      0,
      -0,
      2 ** 32,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      -999,
      1.9,
    ]) {
      const normalized = normalizeSeed(edge);
      expect(Number.isInteger(normalized)).toBe(true);
      expect(normalized).toBeGreaterThan(0);
      expect(normalized).toBeLessThanOrEqual(0xffff_ffff);
    }

    expect(deriveRoundSeed(42, 0)).not.toBe(deriveRoundSeed(42, 1));
    expect(deriveRoundSeed(42, 0, 1)).not.toBe(deriveRoundSeed(42, 0, 2));
    expect(deriveRoundSeed(42, Number.NaN, Number.POSITIVE_INFINITY)).toBeGreaterThan(0);
    expect(deriveRoundSeed(42, -3, -7)).toBeGreaterThan(0);
  });

  it('clamps randomInRange cleanly when max <= min and stays in [min, max) otherwise', () => {
    const rng = createSeededRng(123);
    expect(randomInRange(rng, 10, 10)).toBe(10);
    expect(randomInRange(rng, 10, 5)).toBe(10);

    for (let i = 0; i < 50; i += 1) {
      const value = randomInRange(rng, -5, 15);
      expect(value).toBeGreaterThanOrEqual(-5);
      expect(value).toBeLessThan(15);
    }
  });
});

describe('CelebrationVfx particle specifications', () => {
  it('keeps Botanical Burst strictly symmetric, palette-valid, and immutable', () => {
    const pips = getEvenBurstPips();
    expect(pips).toHaveLength(8);
    expect(Object.isFrozen(pips)).toBe(true);
    expect(pips.every((pip) => Object.isFrozen(pip))).toBe(true);
    expect(pips.every((pip) => VALID_STAR_COLORS.has(pip.color))).toBe(true);

    const sumX = pips.reduce((acc, pip) => acc + pip.txPx, 0);
    expect(sumX).toBe(0);

    for (let i = 0; i < pips.length; i += 2) {
      expect(pips[i].txPx).toBe(-pips[i + 1].txPx);
      expect(pips[i].tyPx).toBe(pips[i + 1].tyPx);
      expect(pips[i].rotDeg).toBe(-pips[i + 1].rotDeg);
    }
  });

  it('supports symmetric even, 6-pool random-precomputed, and random-live Sparkle Stars', () => {
    const evenStars = getSparkleStars('even');
    expect(evenStars).toHaveLength(6);
    expect(Object.isFrozen(evenStars)).toBe(true);
    expect(evenStars.reduce((acc, s) => acc + s.txPx, 0)).toBe(0);

    const pool = Array.from({ length: PRECOMPUTED_STAR_POOL_SIZE }, (_, idx) =>
      getSparkleStars('random-precomputed', { poolIndex: idx }),
    );
    expect(pool).toHaveLength(6);

    for (const pattern of pool) {
      expect(pattern).toHaveLength(7);
      expect(Object.isFrozen(pattern)).toBe(true);
      let leftCount = 0;
      let rightCount = 0;

      for (const star of pattern) {
        expect(Object.isFrozen(star)).toBe(true);
        expect(Number.isFinite(star.txPx)).toBe(true);
        expect(Number.isFinite(star.tyPx)).toBe(true);
        expect(VALID_STAR_COLORS.has(star.color)).toBe(true);
        expect(star.scale).toBeGreaterThanOrEqual(0.68);
        expect(star.scale).toBeLessThanOrEqual(1.25);
        expect(star.delayMs).toBeGreaterThanOrEqual(0);
        expect(star.delayMs).toBeLessThanOrEqual(75);
        expect(star.durationMs).toBeGreaterThanOrEqual(580);
        expect(star.durationMs).toBeLessThanOrEqual(760);
        expect(Math.abs(star.rotDeg)).toBeGreaterThanOrEqual(55);
        expect(Math.abs(star.rotDeg)).toBeLessThanOrEqual(145);

        // Radial distance relative to vertical anchor offset (0, -8) stays inside [34, 64] px.
        const radius = Math.hypot(star.txPx, star.tyPx + 8);
        expect(radius).toBeGreaterThanOrEqual(34);
        expect(radius).toBeLessThanOrEqual(64);

        if (star.txPx < 0) leftCount += 1;
        if (star.txPx > 0) rightCount += 1;
      }

      // Stratified sectors prevent all stars from clumping onto one side.
      expect(leftCount).toBeGreaterThanOrEqual(2);
      expect(rightCount).toBeGreaterThanOrEqual(2);
    }

    // All 6 precomputed patterns must be pairwise distinct.
    for (let i = 0; i < pool.length; i += 1) {
      for (let j = i + 1; j < pool.length; j += 1) {
        expect(pool[i]).not.toEqual(pool[j]);
      }
    }

    // Default, negative, overflow, fractional, and non-finite pool indices wrap deterministically.
    expect(getSparkleStars('random-precomputed')).toEqual(pool[0]);
    expect(getSparkleStars('random-precomputed', { poolIndex: 6 })).toEqual(pool[0]);
    expect(getSparkleStars('random-precomputed', { poolIndex: -1 })).toEqual(pool[5]);
    expect(getSparkleStars('random-precomputed', { poolIndex: -13 })).toEqual(pool[5]);
    expect(getSparkleStars('random-precomputed', { poolIndex: 1.9 })).toEqual(pool[1]);
    expect(getSparkleStars('random-precomputed', { poolIndex: -1.9 })).toEqual(pool[5]);
    expect(getSparkleStars('random-precomputed', { poolIndex: Number.NaN })).toEqual(pool[0]);
    expect(getSparkleStars('random-precomputed', { poolIndex: Number.POSITIVE_INFINITY })).toEqual(
      pool[0],
    );
    expect(getSparkleStars('random-precomputed', { poolIndex: Number.NEGATIVE_INFINITY })).toEqual(
      pool[0],
    );

    // Live random uses stratified sectors and varies across sequential calls.
    const liveRng = createSeededRng(999);
    const liveA = getSparkleStars('random-live', { rng: liveRng });
    const liveB = getSparkleStars('random-live', { rng: liveRng });
    expect(liveA).toHaveLength(7);
    expect(liveB).toHaveLength(7);
    expect(Object.isFrozen(liveA)).toBe(true);
    expect(liveA).not.toEqual(liveB);
  });
});
