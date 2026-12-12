/**
 * Pure TS6 CelebrationVfx particle specification generator.
 *
 * - Botanical Burst (`burst`): Always symmetric (`even`) for per-question correct answers.
 * - Sparkle Stars (`stars`): Supports three explicit spread modes:
 *   - `even`: 6 symmetric 4-point stars.
 *   - `random-precomputed`: 6 deterministic stratified-sector organic patterns
 *     (default for Stage 1 Subitizing Strong completion badges).
 *   - `random-live`: fresh stratified-sector organic jitter per trigger (opt-in
 *     for future lessons and celebratory UI moments).
 */

import { createSeededRng, type Rng } from '#lib/domain/exercises/prng.ts';

export type CelebrationVfxKind = 'burst' | 'stars';
export type StarSpreadMode = 'even' | 'random-precomputed' | 'random-live';

export interface BurstPipSpec {
  readonly txPx: number;
  readonly tyPx: number;
  readonly rotDeg: number;
  readonly color: string;
}

export interface SparkleStarSpec {
  readonly txPx: number;
  readonly tyPx: number;
  readonly rotDeg: number;
  readonly scale: number;
  readonly delayMs: number;
  readonly durationMs: number;
  readonly color: string;
}

export const PRECOMPUTED_STAR_POOL_SIZE = 6;

const STAR_PALETTE = Object.freeze(['#7ecf58', '#38c2ff', '#ffc436'] as const);

const EVEN_BURST_PIPS: readonly BurstPipSpec[] = Object.freeze([
  Object.freeze({ txPx: -46, tyPx: -34, rotDeg: 140, color: '#7ecf58' }),
  Object.freeze({ txPx: 46, tyPx: -34, rotDeg: -140, color: '#38c2ff' }),
  Object.freeze({ txPx: -18, tyPx: -48, rotDeg: 90, color: '#ffc436' }),
  Object.freeze({ txPx: 18, tyPx: -48, rotDeg: -90, color: '#7ecf58' }),
  Object.freeze({ txPx: -54, tyPx: 2, rotDeg: 110, color: '#38c2ff' }),
  Object.freeze({ txPx: 54, tyPx: 2, rotDeg: -110, color: '#ffc436' }),
  Object.freeze({ txPx: -34, tyPx: 34, rotDeg: 160, color: '#7ecf58' }),
  Object.freeze({ txPx: 34, tyPx: 34, rotDeg: -160, color: '#38c2ff' }),
]);

const EVEN_SPARKLE_STARS: readonly SparkleStarSpec[] = Object.freeze([
  Object.freeze({
    txPx: -42,
    tyPx: -36,
    rotDeg: 95,
    scale: 1.05,
    delayMs: 0,
    durationMs: 680,
    color: '#7ecf58',
  }),
  Object.freeze({
    txPx: 42,
    tyPx: -34,
    rotDeg: -95,
    scale: 1.05,
    delayMs: 35,
    durationMs: 680,
    color: '#38c2ff',
  }),
  Object.freeze({
    txPx: -50,
    tyPx: 6,
    rotDeg: 85,
    scale: 0.95,
    delayMs: 60,
    durationMs: 680,
    color: '#ffc436',
  }),
  Object.freeze({
    txPx: 50,
    tyPx: 8,
    rotDeg: -85,
    scale: 0.95,
    delayMs: 45,
    durationMs: 680,
    color: '#7ecf58',
  }),
  Object.freeze({
    txPx: -24,
    tyPx: -48,
    rotDeg: 105,
    scale: 1.0,
    delayMs: 20,
    durationMs: 680,
    color: '#ffc436',
  }),
  Object.freeze({
    txPx: 24,
    tyPx: -46,
    rotDeg: -105,
    scale: 1.0,
    delayMs: 70,
    durationMs: 680,
    color: '#38c2ff',
  }),
]);

/**
 * Generates 7 sparkle stars across stratified angular sectors so organic spreads
 * never clump on one side while still varying angle, radius, scale, spin, and timing.
 */
export function generateStratifiedStars(rng: Rng): readonly SparkleStarSpec[] {
  const count = 7;
  const baseOffset = -Math.PI + rng() * 0.45;
  const sector = (Math.PI * 1.55) / count;

  const stars: SparkleStarSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = baseOffset + sector * (i + 0.12 + rng() * 0.76);
    const dist = 36 + rng() * 26;
    const txPx = Math.round(Math.cos(angle) * dist);
    const tyPx = Math.round(Math.sin(angle) * dist - 8);
    const rotDeg = Math.round((rng() > 0.5 ? 1 : -1) * (55 + rng() * 90));
    const scale = Number((0.68 + rng() * 0.54).toFixed(2));
    const delayMs = Math.round(rng() * 75);
    const durationMs = Math.round(580 + rng() * 170);
    const color = STAR_PALETTE[(i + Math.floor(rng() * STAR_PALETTE.length)) % STAR_PALETTE.length];
    stars.push(Object.freeze({ txPx, tyPx, rotDeg, scale, delayMs, durationMs, color }));
  }
  return Object.freeze(stars);
}

const PRECOMPUTED_STAR_POOL: readonly (readonly SparkleStarSpec[])[] = Object.freeze(
  Array.from({ length: PRECOMPUTED_STAR_POOL_SIZE }, (_, idx) =>
    generateStratifiedStars(createSeededRng(224737 + idx * 6271)),
  ),
);

/**
 * Botanical Burst is always horizontally symmetric (`even`).
 */
export function getEvenBurstPips(): readonly BurstPipSpec[] {
  return EVEN_BURST_PIPS;
}

export function getSparkleStars(
  mode: StarSpreadMode,
  options?: { readonly poolIndex?: number; readonly rng?: Rng },
): readonly SparkleStarSpec[] {
  if (mode === 'even') {
    return EVEN_SPARKLE_STARS;
  }
  if (mode === 'random-live') {
    return generateStratifiedStars(options?.rng ?? Math.random);
  }
  const rawIdx = options?.poolIndex ?? 0;
  const safeIdx = Number.isFinite(rawIdx)
    ? ((Math.trunc(rawIdx) % PRECOMPUTED_STAR_POOL_SIZE) + PRECOMPUTED_STAR_POOL_SIZE) %
      PRECOMPUTED_STAR_POOL_SIZE
    : 0;
  return PRECOMPUTED_STAR_POOL[safeIdx];
}
