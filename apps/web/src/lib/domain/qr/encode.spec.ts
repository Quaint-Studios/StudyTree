import { describe, expect, it } from 'vitest';
import { buildQrPathData, encodeQrVersion2M } from './encode.ts';

function gfMul(a: number, b: number, exp: Uint8Array, log: Uint8Array): number {
  if (a === 0 || b === 0) return 0;
  return exp[log[a]! + log[b]!]!;
}

function decodeQrVersion2M(modules: readonly (readonly boolean[])[]): {
  readonly fmtCopiesEqual: boolean;
  readonly bchRemainder: number;
  readonly eccBits: number;
  readonly allSyndromesZero: boolean;
  readonly decoded: string;
} {
  const size = modules.length;
  const tlCoords: readonly [number, number][] = [
    [8, 0],
    [8, 1],
    [8, 2],
    [8, 3],
    [8, 4],
    [8, 5],
    [8, 7],
    [8, 8],
    [7, 8],
    [5, 8],
    [4, 8],
    [3, 8],
    [2, 8],
    [1, 8],
    [0, 8],
  ];
  const brCoords: readonly [number, number][] = [
    [size - 1, 8],
    [size - 2, 8],
    [size - 3, 8],
    [size - 4, 8],
    [size - 5, 8],
    [size - 6, 8],
    [size - 7, 8],
    [8, size - 8],
    [8, size - 7],
    [8, size - 6],
    [8, size - 5],
    [8, size - 4],
    [8, size - 3],
    [8, size - 2],
    [8, size - 1],
  ];

  let fmt1 = 0;
  for (const [r, c] of tlCoords) {
    fmt1 = (fmt1 << 1) | (modules[r]![c] ? 1 : 0);
  }
  let fmt2 = 0;
  for (const [r, c] of brCoords) {
    fmt2 = (fmt2 << 1) | (modules[r]![c] ? 1 : 0);
  }

  const unmaskedFmt = fmt1 ^ 0x5412;
  const eccBits = (unmaskedFmt >>> 13) & 3;
  const mask = (unmaskedFmt >>> 10) & 7;

  let bch = unmaskedFmt;
  for (let i = 14; i >= 10; i -= 1) {
    if ((bch >>> i) & 1) {
      bch ^= 0x537 << (i - 10);
    }
  }

  const isFunc: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const mark = (r: number, c: number) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      isFunc[r]![c] = true;
    }
  };
  for (const [r0, c0] of [
    [0, 0],
    [0, size - 7],
    [size - 7, 0],
  ] as const) {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        mark(r0 + dr, c0 + dc);
      }
    }
  }
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      mark(18 + dr, 18 + dc);
    }
  }
  for (let i = 8; i < size - 8; i += 1) {
    mark(6, i);
    mark(i, 6);
  }
  for (let i = 0; i <= 8; i += 1) {
    mark(8, i);
    mark(i, 8);
  }
  for (let i = size - 8; i < size; i += 1) {
    mark(8, i);
    mark(i, 8);
  }

  const maskBit = (r: number, c: number): boolean => {
    switch (mask) {
      case 0:
        return (r + c) % 2 === 0;
      case 1:
        return r % 2 === 0;
      case 2:
        return c % 3 === 0;
      case 3:
        return (r + c) % 3 === 0;
      case 4:
        return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5:
        return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6:
        return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      default:
        return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    }
  };

  const bits: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      const upward = ((right + 1) & 2) === 0;
      const r = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j += 1) {
        const c = right - j;
        if (!isFunc[r]![c]) {
          const val = modules[r]![c] !== maskBit(r, c);
          bits.push(val ? 1 : 0);
        }
      }
    }
  }

  const codewords: number[] = [];
  for (let i = 0; i < 44 * 8; i += 8) {
    let cw = 0;
    for (let b = 0; b < 8; b += 1) {
      cw = (cw << 1) | bits[i + b]!;
    }
    codewords.push(cw);
  }

  const exp = new Uint8Array(512);
  const log = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    exp[i] = exp[i - 255]!;
  }

  let allSyndromesZero = true;
  for (let i = 0; i < 16; i += 1) {
    let s = 0;
    const alpha = exp[i]!;
    for (const cw of codewords) {
      s = gfMul(s, alpha, exp, log) ^ cw;
    }
    if (s !== 0) {
      allSyndromesZero = false;
    }
  }

  const byteLen = ((codewords[0]! & 0xf) << 4) | ((codewords[1]! >>> 4) & 0xf);
  let decoded = '';
  for (let i = 0; i < byteLen; i += 1) {
    const byteVal = ((codewords[1 + i]! & 0xf) << 4) | ((codewords[2 + i]! >>> 4) & 0xf);
    decoded += String.fromCharCode(byteVal);
  }

  return {
    fmtCopiesEqual: fmt1 === fmt2,
    bchRemainder: bch,
    eccBits,
    allSyndromesZero,
    decoded,
  };
}

describe('pure ISO/IEC 18004 Version 2-M QR encoder', () => {
  it('encodes https://studytree.org/try with valid BCH format info, zero RS syndromes, and exact round-trip decode', () => {
    const matrix = encodeQrVersion2M('https://studytree.org/try');
    expect(matrix.size).toBe(25);
    expect(matrix.modules).toHaveLength(25);

    const decoded = decodeQrVersion2M(matrix.modules);
    expect(decoded.fmtCopiesEqual).toBe(true);
    expect(decoded.bchRemainder).toBe(0);
    expect(decoded.eccBits).toBe(0);
    expect(decoded.allSyndromesZero).toBe(true);
    expect(decoded.decoded).toBe('https://studytree.org/try');

    const path = buildQrPathData(matrix, 4);
    expect(path.startsWith('M4,4h1v1h-1z')).toBe(true);
    expect(path.length).toBeGreaterThan(200);
  });

  it('rejects empty, oversized, and non-ASCII inputs cleanly', () => {
    expect(() => encodeQrVersion2M('')).toThrow();
    expect(() => encodeQrVersion2M('a'.repeat(27))).toThrow();
    expect(() => encodeQrVersion2M('https://studytree.org/\u00e9')).toThrow();
  });
});
