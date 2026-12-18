export interface QrMatrix {
  readonly size: number;
  readonly modules: readonly (readonly boolean[])[];
}

const VERSION_2_SIZE = 25;
const VERSION_2_M_DATA_CODEWORDS = 28;
const VERSION_2_M_EC_CODEWORDS = 16;
const VERSION_2_M_MAX_BYTES = 26;
const VERSION_2_REMAINDER_BITS = 7;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) {
    return 0;
  }
  return GF_EXP[GF_LOG[a]! + GF_LOG[b]!]!;
}

const RS_GENERATOR: readonly number[] = (() => {
  let gen = [1];
  for (let i = 0; i < VERSION_2_M_EC_CODEWORDS; i += 1) {
    const next = new Array<number>(gen.length + 1).fill(0);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < gen.length; j += 1) {
      next[j] = (next[j] ?? 0) ^ gen[j]!;
      next[j + 1] = (next[j + 1] ?? 0) ^ gfMul(gen[j]!, factor);
    }
    gen = next;
  }
  return gen;
})();

function maskCondition(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return col % 3 === 0;
    case 3:
      return (row + col) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0;
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0;
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0;
    default:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0;
  }
}

function writeFormatInfo(grid: boolean[][], mask: number): void {
  const size = VERSION_2_SIZE;
  const data = (0b00 << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i += 1) {
    rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
  }
  const formatBits = ((data << 10) | rem) ^ 0x5412;
  const bit = (index: number): boolean => ((formatBits >>> index) & 1) === 1;

  for (let i = 0; i <= 5; i += 1) {
    grid[8]![i] = bit(14 - i);
  }
  grid[8]![7] = bit(8);
  grid[8]![8] = bit(7);
  grid[7]![8] = bit(6);
  for (let i = 0; i <= 5; i += 1) {
    grid[5 - i]![8] = bit(5 - i);
  }

  for (let i = 0; i < 7; i += 1) {
    grid[size - 1 - i]![8] = bit(14 - i);
  }
  grid[size - 8]![8] = true;

  for (let i = 0; i < 8; i += 1) {
    grid[8]![size - 8 + i] = bit(7 - i);
  }
}

function scoreMaskPenalty(grid: readonly (readonly boolean[])[]): number {
  const size = VERSION_2_SIZE;
  let score = 0;

  for (let r = 0; r < size; r += 1) {
    let run = 1;
    for (let c = 1; c < size; c += 1) {
      if (grid[r]![c] === grid[r]![c - 1]) {
        run += 1;
        if (run === 5) {
          score += 3;
        } else if (run > 5) {
          score += 1;
        }
      } else {
        run = 1;
      }
    }
  }

  for (let c = 0; c < size; c += 1) {
    let run = 1;
    for (let r = 1; r < size; r += 1) {
      if (grid[r]![c] === grid[r - 1]![c]) {
        run += 1;
        if (run === 5) {
          score += 3;
        } else if (run > 5) {
          score += 1;
        }
      } else {
        run = 1;
      }
    }
  }

  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const val = grid[r]![c];
      if (val === grid[r]![c + 1] && val === grid[r + 1]![c] && val === grid[r + 1]![c + 1]) {
        score += 3;
      }
    }
  }

  let darkCount = 0;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (grid[r]![c]) {
        darkCount += 1;
      }
    }
  }
  const balanceSteps = Math.floor(Math.abs((darkCount * 100) / (size * size) - 50) / 5);
  score += balanceSteps * 10;

  return score;
}

/**
 * Encodes an ASCII string up to 26 bytes into a deterministic ISO/IEC 18004
 * Version 2-M (25x25, medium error correction) QR matrix with zero external dependencies.
 */
export function encodeQrVersion2M(text: string): QrMatrix {
  const bytes: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code > 0x7f) {
      throw new Error('QR input must be plain ASCII.');
    }
    bytes.push(code);
  }
  if (bytes.length === 0 || bytes.length > VERSION_2_M_MAX_BYTES) {
    throw new Error(`QR Version 2-M supports 1 to ${VERSION_2_M_MAX_BYTES} ASCII bytes.`);
  }

  const bits: number[] = [];
  const pushBits = (value: number, bitLength: number): void => {
    for (let i = bitLength - 1; i >= 0; i -= 1) {
      bits.push((value >>> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const byte of bytes) {
    pushBits(byte, 8);
  }

  const maxDataBits = VERSION_2_M_DATA_CODEWORDS * 8;
  for (let i = 0; i < 4 && bits.length < maxDataBits; i += 1) {
    bits.push(0);
  }
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const padBytes = [0xec, 0x11] as const;
  let padIndex = 0;
  while (bits.length < maxDataBits) {
    pushBits(padBytes[padIndex % 2]!, 8);
    padIndex += 1;
  }

  const dataCodewords: number[] = [];
  for (let i = 0; i < maxDataBits; i += 8) {
    let cw = 0;
    for (let j = 0; j < 8; j += 1) {
      cw = (cw << 1) | bits[i + j]!;
    }
    dataCodewords.push(cw);
  }

  const ecCodewords = new Array<number>(VERSION_2_M_EC_CODEWORDS).fill(0);
  for (const cw of dataCodewords) {
    const factor = cw ^ ecCodewords[0]!;
    ecCodewords.shift();
    ecCodewords.push(0);
    for (let j = 0; j < VERSION_2_M_EC_CODEWORDS; j += 1) {
      ecCodewords[j] = ecCodewords[j]! ^ gfMul(RS_GENERATOR[j + 1]!, factor);
    }
  }

  const allBits: number[] = [];
  for (const cw of [...dataCodewords, ...ecCodewords]) {
    for (let i = 7; i >= 0; i -= 1) {
      allBits.push((cw >>> i) & 1);
    }
  }
  for (let i = 0; i < VERSION_2_REMAINDER_BITS; i += 1) {
    allBits.push(0);
  }

  const size = VERSION_2_SIZE;
  const baseModules: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );

  const setFunctionModule = (row: number, col: number, dark: boolean): void => {
    if (row >= 0 && row < size && col >= 0 && col < size) {
      baseModules[row]![col] = dark;
      isFunction[row]![col] = true;
    }
  };

  const drawFinder = (top: number, left: number): void => {
    for (let dr = -1; dr <= 7; dr += 1) {
      for (let dc = -1; dc <= 7; dc += 1) {
        const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
        setFunctionModule(top + dr, left + dc, dist !== 2 && dist !== 4);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      setFunctionModule(18 + dr, 18 + dc, dist !== 1);
    }
  }

  for (let i = 8; i < size - 8; i += 1) {
    setFunctionModule(6, i, i % 2 === 0);
    setFunctionModule(i, 6, i % 2 === 0);
  }

  for (let i = 0; i <= 8; i += 1) {
    if (i !== 6) {
      setFunctionModule(8, i, false);
      setFunctionModule(i, 8, false);
    }
  }
  for (let i = size - 8; i < size; i += 1) {
    setFunctionModule(8, i, false);
    setFunctionModule(i, 8, false);
  }
  setFunctionModule(size - 8, 8, true);

  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) {
      right = 5;
    }
    for (let vert = 0; vert < size; vert += 1) {
      const upward = ((right + 1) & 2) === 0;
      const row = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j += 1) {
        const col = right - j;
        if (!isFunction[row]![col]) {
          baseModules[row]![col] = bitIdx < allBits.length ? allBits[bitIdx] === 1 : false;
          bitIdx += 1;
        }
      }
    }
  }

  let bestGrid: boolean[][] | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let mask = 0; mask < 8; mask += 1) {
    const candidate = baseModules.map((row, r) =>
      row.map((val, c) => (isFunction[r]![c] ? val : maskCondition(mask, r, c) ? !val : val)),
    );
    writeFormatInfo(candidate, mask);
    const score = scoreMaskPenalty(candidate);
    if (score < bestScore) {
      bestScore = score;
      bestGrid = candidate;
    }
  }

  return {
    size,
    modules: bestGrid ?? baseModules,
  };
}

/**
 * Converts a QR matrix into a single compact SVG path string with the given quiet zone.
 */
export function buildQrPathData(matrix: QrMatrix, quietZone = 4): string {
  const segments: string[] = [];
  for (let r = 0; r < matrix.size; r += 1) {
    const row = matrix.modules[r]!;
    for (let c = 0; c < matrix.size; c += 1) {
      if (row[c]) {
        segments.push(`M${c + quietZone},${r + quietZone}h1v1h-1z`);
      }
    }
  }
  return segments.join('');
}
