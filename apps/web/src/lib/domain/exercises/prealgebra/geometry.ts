/**
 * Pure deterministic geometry computations and invariant verifiers for Stage 3 Pre-Algebra.
 *
 * Implements double-parallel Roberval balance kinematics (zero pin drift, clamped
 * [-14, +14] deg tilt), 5-bar subitizable unit bundling, grounded split-floor pan lanes
 * without cantilevering, non-integer x-bar aspect ratios, area rectangle proportions,
 * and zero-pair cancellation states.
 */

import type {
  AreaCanvasGeometry,
  AreaRegionKey,
  FulcrumDialGlyph,
  PanContainerFrame,
  PanLayoutInput,
  PanTokenLayout,
  PanTokenRect,
  Point2D,
  PreAlgebraGeometryVerification,
  PreAlgebraTileKind,
  Rect2D,
  RobervalKinematics,
  SignedZeroPairGeometry,
  SignedZeroPairItem,
  TileRackGeometry,
  TileRackItem,
} from '#lib/domain/exercises/prealgebra/types.ts';

export const ROBERVAL_VIEWBOX = Object.freeze({
  width: 440,
  height: 206,
});

export const PIVOT_UPPER: Point2D = Object.freeze({ x: 220, y: 138 });
export const PIVOT_LOWER: Point2D = Object.freeze({ x: 220, y: 154 });
export const ARM_RADIUS = 120;
export const PAN_WIDTH = 164;
export const PAN_HEIGHT = 10;
export const PAN_FLOOR_OFFSET_Y = -28;
export const PAN_SADDLE_OFFSET_Y = -18;
export const ROBERVAL_TILT_SLOPE_DEG = 2.2;
export const ROBERVAL_MAX_TILT_DEG = 14;
export const POINTER_BASE_RADIUS = 16;
export const POINTER_TIP_RADIUS = 34;

export const X_BAR_SVG_DIMS = Object.freeze({ width: 52, height: 22 });
export const ONE_TILE_SVG_DIMS = Object.freeze({ width: 22, height: 22 });
export const FIVE_BAR_SVG_DIMS = Object.freeze({ width: 64, height: 22 });
export const ROBERVAL_MIN_SVG_FONT_UNITS = 19.5;
export const PIN_DRIFT_EPSILON_PX = 1e-6;

const RACK_DIMS_REGULAR = Object.freeze({
  xWidth: 86,
  xHeight: 36,
  oneSize: 36,
  gap: 7,
});

const RACK_DIMS_COMPACT = Object.freeze({
  xWidth: 72,
  xHeight: 30,
  oneSize: 30,
  gap: 6,
});

function assertNever(value: never, context = 'value'): never {
  throw new Error(`Unhandled pre-algebra ${context}: ${JSON.stringify(value)}`);
}

function roundCoord(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const rounded = Math.round(value * 1_000_000) / 1_000_000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Clamps a balance load delta (right minus left) into [-14, +14] degrees using a
 * 2.2 deg/unit slope so pan dishes and tokens stay cleanly within the SVG viewBox.
 */
export function clampBalanceTilt(delta: number): number {
  if (!Number.isFinite(delta)) {
    return 0;
  }
  const raw = delta * ROBERVAL_TILT_SLOPE_DEG;
  const clamped = Math.max(-ROBERVAL_MAX_TILT_DEG, Math.min(ROBERVAL_MAX_TILT_DEG, raw));
  const rounded = Math.round(clamped * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function clampAngleDeg(angleDeg: number): number {
  if (!Number.isFinite(angleDeg)) {
    return 0;
  }
  const clamped = Math.max(-ROBERVAL_MAX_TILT_DEG, Math.min(ROBERVAL_MAX_TILT_DEG, angleDeg));
  const rounded = Math.round(clamped * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export interface ComputeRobervalKinematicsOptions {
  readonly clamped?: boolean;
}

/**
 * Computes exact double-parallel Roberval linkage coordinates for a beam tilt angle.
 * Positive angles rotate clockwise (right pan drops, left pan rises) while horizontal
 * pan platters translate along exact circular arcs so pin drift remains analytically 0.00px.
 */
export function computeRobervalKinematics(
  angleDeg: number,
  options: ComputeRobervalKinematicsOptions = {},
): RobervalKinematics {
  const clamped = Boolean(options.clamped);
  const safeAngleDeg = clamped ? 0 : clampAngleDeg(angleDeg);
  const rad = (safeAngleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const leftRestX = PIVOT_UPPER.x - ARM_RADIUS;
  const rightRestX = PIVOT_UPPER.x + ARM_RADIUS;

  const upperBeamLeftPin: Point2D = {
    x: roundCoord(PIVOT_UPPER.x - ARM_RADIUS * cos),
    y: roundCoord(PIVOT_UPPER.y - ARM_RADIUS * sin),
  };
  const upperBeamRightPin: Point2D = {
    x: roundCoord(PIVOT_UPPER.x + ARM_RADIUS * cos),
    y: roundCoord(PIVOT_UPPER.y + ARM_RADIUS * sin),
  };
  const lowerTieLeftPin: Point2D = {
    x: roundCoord(PIVOT_LOWER.x - ARM_RADIUS * cos),
    y: roundCoord(PIVOT_LOWER.y - ARM_RADIUS * sin),
  };
  const lowerTieRightPin: Point2D = {
    x: roundCoord(PIVOT_LOWER.x + ARM_RADIUS * cos),
    y: roundCoord(PIVOT_LOWER.y + ARM_RADIUS * sin),
  };

  const leftPanTranslation = {
    dx: roundCoord(ARM_RADIUS * (1 - cos)),
    dy: roundCoord(-ARM_RADIUS * sin),
  };
  const rightPanTranslation = {
    dx: roundCoord(-ARM_RADIUS * (1 - cos)),
    dy: roundCoord(ARM_RADIUS * sin),
  };

  const leftPanUpperPin: Point2D = {
    x: roundCoord(leftRestX + leftPanTranslation.dx),
    y: roundCoord(PIVOT_UPPER.y + leftPanTranslation.dy),
  };
  const rightPanUpperPin: Point2D = {
    x: roundCoord(rightRestX + rightPanTranslation.dx),
    y: roundCoord(PIVOT_UPPER.y + rightPanTranslation.dy),
  };
  const leftPanLowerPin: Point2D = {
    x: roundCoord(leftRestX + leftPanTranslation.dx),
    y: roundCoord(PIVOT_LOWER.y + leftPanTranslation.dy),
  };
  const rightPanLowerPin: Point2D = {
    x: roundCoord(rightRestX + rightPanTranslation.dx),
    y: roundCoord(PIVOT_LOWER.y + rightPanTranslation.dy),
  };

  const leftUpperDrift = Math.hypot(
    upperBeamLeftPin.x - leftPanUpperPin.x,
    upperBeamLeftPin.y - leftPanUpperPin.y,
  );
  const rightUpperDrift = Math.hypot(
    upperBeamRightPin.x - rightPanUpperPin.x,
    upperBeamRightPin.y - rightPanUpperPin.y,
  );
  const leftLowerDrift = Math.hypot(
    lowerTieLeftPin.x - leftPanLowerPin.x,
    lowerTieLeftPin.y - leftPanLowerPin.y,
  );
  const rightLowerDrift = Math.hypot(
    lowerTieRightPin.x - rightPanLowerPin.x,
    lowerTieRightPin.y - rightPanLowerPin.y,
  );
  const maxPinDriftPx = roundCoord(
    Math.max(leftUpperDrift, rightUpperDrift, leftLowerDrift, rightLowerDrift),
  );

  const leftRockerTop: Point2D = {
    x: leftPanUpperPin.x,
    y: roundCoord(leftPanUpperPin.y + PAN_SADDLE_OFFSET_Y),
  };
  const leftRockerBottom: Point2D = {
    x: leftPanLowerPin.x,
    y: leftPanLowerPin.y,
  };
  const rightRockerTop: Point2D = {
    x: rightPanUpperPin.x,
    y: roundCoord(rightPanUpperPin.y + PAN_SADDLE_OFFSET_Y),
  };
  const rightRockerBottom: Point2D = {
    x: rightPanLowerPin.x,
    y: rightPanLowerPin.y,
  };

  const leftPanCenter: Point2D = {
    x: leftPanUpperPin.x,
    y: roundCoord(leftPanUpperPin.y + PAN_FLOOR_OFFSET_Y),
  };
  const rightPanCenter: Point2D = {
    x: rightPanUpperPin.x,
    y: roundCoord(rightPanUpperPin.y + PAN_FLOOR_OFFSET_Y),
  };

  const leftPanPlatterRect: Rect2D = {
    x: roundCoord(leftPanCenter.x - PAN_WIDTH / 2),
    y: leftPanCenter.y,
    width: PAN_WIDTH,
    height: PAN_HEIGHT,
  };
  const rightPanPlatterRect: Rect2D = {
    x: roundCoord(rightPanCenter.x - PAN_WIDTH / 2),
    y: rightPanCenter.y,
    width: PAN_WIDTH,
    height: PAN_HEIGHT,
  };

  const pointerBase: Point2D = {
    x: roundCoord(PIVOT_UPPER.x + POINTER_BASE_RADIUS * sin),
    y: roundCoord(PIVOT_UPPER.y - POINTER_BASE_RADIUS * cos),
  };
  const pointerTip: Point2D = {
    x: roundCoord(PIVOT_UPPER.x + POINTER_TIP_RADIUS * sin),
    y: roundCoord(PIVOT_UPPER.y - POINTER_TIP_RADIUS * cos),
  };

  const isLevel = !clamped && Math.abs(safeAngleDeg) < 0.05;
  const fulcrumGlyph: FulcrumDialGlyph = clamped
    ? '?'
    : isLevel
      ? '='
      : safeAngleDeg > 0
        ? '<'
        : '>';

  return {
    angleDeg: safeAngleDeg,
    clamped,
    fulcrumGlyph,
    isLevel,
    upperBeamLeftPin,
    upperBeamRightPin,
    lowerTieLeftPin,
    lowerTieRightPin,
    leftPanTranslation,
    rightPanTranslation,
    leftPanUpperPin,
    rightPanUpperPin,
    leftPanLowerPin,
    rightPanLowerPin,
    leftRockerTop,
    leftRockerBottom,
    rightRockerTop,
    rightRockerBottom,
    leftPanCenter,
    rightPanCenter,
    leftPanPlatterRect,
    rightPanPlatterRect,
    pointerBase,
    pointerTip,
    maxPinDriftPx,
  };
}

/**
 * Splits a non-negative integer unit count into subitizable 5-bars and loose 1-tiles
 * (for example: 11 bundles into [5, 5, 1], 15 into [5, 5, 5], and 0 into []).
 */
export function bundleSubitizableUnits(count: number): readonly (5 | 1)[] {
  if (!Number.isFinite(count) || count <= 0) {
    return [];
  }
  const safeCount = Math.trunc(count);
  const fives = Math.floor(safeCount / 5);
  const ones = safeCount % 5;
  const result: (5 | 1)[] = [];
  for (let i = 0; i < fives; i += 1) {
    result.push(5);
  }
  for (let i = 0; i < ones; i += 1) {
    result.push(1);
  }
  return result;
}

function makePanToken(
  id: string,
  shape: PanTokenRect['shape'],
  label: string,
  lane: PanTokenRect['lane'],
  localX: number,
  localY: number,
  width: number,
  height: number,
  panCenter: Point2D,
  grounded: boolean,
  dimmed: boolean,
): PanTokenRect {
  const localRect: Rect2D = {
    x: roundCoord(localX),
    y: roundCoord(localY),
    width: roundCoord(width),
    height: roundCoord(height),
  };
  return {
    id,
    shape,
    label,
    lane,
    grounded,
    dimmed,
    localRect,
    x: roundCoord(panCenter.x + localRect.x),
    y: roundCoord(panCenter.y + localRect.y),
    width: localRect.width,
    height: localRect.height,
  };
}

/**
 * Computes grounded pan token coordinates seated directly on the platter floor (local y = 0).
 * Uses split-floor lanes when variables and constants share a pan so wide x-bars never
 * cantilever atop narrower unit tiles, and caps stack height so tokens remain contained inside
 * viewBox="0 0 440 206" across the full [-14, +14] deg tilt range.
 */
export function computePanTokenLayout(panSpec: PanLayoutInput): PanTokenLayout {
  const { panCenter } = panSpec;
  const tokens: PanTokenRect[] = [];
  const frames: PanContainerFrame[] = [];

  if (panSpec.kind === 'blocks') {
    const bw = 58;
    const bh = 40;
    const gap = 10;
    const count = panSpec.items.length;
    const totalW = count * bw + Math.max(0, count - 1) * gap;
    const startX = -totalW / 2;
    for (let i = 0; i < count; i += 1) {
      const val = panSpec.items[i];
      tokens.push(
        makePanToken(
          `block-${i}`,
          'block',
          String(val),
          'blocks',
          startX + i * (bw + gap),
          -bh,
          bw,
          bh,
          panCenter,
          true,
          false,
        ),
      );
    }
    return {
      kind: 'blocks',
      panCenter,
      bundles: [],
      tokens,
      frames,
      xBarAspectRatio: null,
      hasSplitFloorLanes: false,
      maxStackHeight: count > 0 ? bh : 0,
    };
  }

  if (panSpec.kind === 'crates') {
    const rows = Math.max(1, Math.min(3, Math.trunc(panSpec.rows)));
    const keepRows = panSpec.keepRows ?? rows;
    const rowH = 24;
    const gapY = 2.5;
    const crateW = 132;
    const xBarW = 50;
    const xBarH = 20;
    const unitSize = 20;
    let maxHeight = 0;

    for (let r = 0; r < rows; r += 1) {
      const localTop = -(r + 1) * rowH - r * gapY;
      maxHeight = Math.max(maxHeight, -localTop);
      const dimmed = r >= keepRows;
      const highlighted = keepRows < rows && r === 0;
      const localFrame: Rect2D = {
        x: roundCoord(-crateW / 2),
        y: roundCoord(localTop),
        width: crateW,
        height: rowH,
      };
      frames.push({
        rowIndex: r,
        highlighted,
        dimmed,
        localRect: localFrame,
        x: roundCoord(panCenter.x + localFrame.x),
        y: roundCoord(panCenter.y + localFrame.y),
        width: localFrame.width,
        height: localFrame.height,
      });

      const innerY = localTop + (rowH - xBarH) / 2;
      let cursorX = -crateW / 2 + 8;
      for (let xi = 0; xi < panSpec.xPerRow; xi += 1) {
        tokens.push(
          makePanToken(
            `crate-${r}-x-${xi}`,
            'x-bar',
            'x',
            'crate',
            cursorX,
            innerY,
            xBarW,
            xBarH,
            panCenter,
            r === 0,
            dimmed,
          ),
        );
        cursorX += xBarW + 6;
      }
      cursorX = Math.max(cursorX + 4, 4);
      for (let oi = 0; oi < panSpec.onesPerRow; oi += 1) {
        tokens.push(
          makePanToken(
            `crate-${r}-one-${oi}`,
            'one-tile',
            '1',
            'crate',
            cursorX + oi * (unitSize + 5),
            innerY,
            unitSize,
            unitSize,
            panCenter,
            r === 0,
            dimmed,
          ),
        );
      }
    }

    return {
      kind: 'crates',
      panCenter,
      bundles: [],
      tokens,
      frames,
      xBarAspectRatio: panSpec.xPerRow > 0 ? roundCoord(xBarW / xBarH) : null,
      hasSplitFloorLanes: false,
      maxStackHeight: roundCoord(maxHeight),
    };
  }

  if (panSpec.kind === 'equal-groups') {
    const rows = Math.max(1, Math.min(3, Math.trunc(panSpec.rows)));
    const keepRows = panSpec.keepRows ?? rows;
    const rowH = 24;
    const gapY = 2.5;
    const xBarW = 52;
    const xBarH = 20;
    const unitSize = 20;
    const unitGap = 4;
    const frameW = panSpec.xPerRow > 0 ? 76 : 112;
    let maxHeight = 0;

    for (let r = 0; r < rows; r += 1) {
      const localTop = -(r + 1) * rowH - r * gapY;
      maxHeight = Math.max(maxHeight, -localTop);
      const dimmed = r >= keepRows;
      const highlighted = keepRows < rows && r === 0;
      const localFrame: Rect2D = {
        x: roundCoord(-frameW / 2),
        y: roundCoord(localTop),
        width: frameW,
        height: rowH,
      };
      frames.push({
        rowIndex: r,
        highlighted,
        dimmed,
        localRect: localFrame,
        x: roundCoord(panCenter.x + localFrame.x),
        y: roundCoord(panCenter.y + localFrame.y),
        width: localFrame.width,
        height: localFrame.height,
      });

      const innerY = localTop + (rowH - xBarH) / 2;
      if (panSpec.xPerRow > 0) {
        const totalXW = panSpec.xPerRow * xBarW + Math.max(0, panSpec.xPerRow - 1) * 4;
        const startX = -totalXW / 2;
        for (let xi = 0; xi < panSpec.xPerRow; xi += 1) {
          tokens.push(
            makePanToken(
              `group-${r}-x-${xi}`,
              'x-bar',
              'x',
              'group',
              startX + xi * (xBarW + 4),
              innerY,
              xBarW,
              xBarH,
              panCenter,
              r === 0,
              dimmed,
            ),
          );
        }
      } else if (panSpec.onesPerRow > 0) {
        const totalUW = panSpec.onesPerRow * unitSize + (panSpec.onesPerRow - 1) * unitGap;
        const startX = -totalUW / 2;
        for (let oi = 0; oi < panSpec.onesPerRow; oi += 1) {
          tokens.push(
            makePanToken(
              `group-${r}-one-${oi}`,
              'one-tile',
              '1',
              'group',
              startX + oi * (unitSize + unitGap),
              innerY,
              unitSize,
              unitSize,
              panCenter,
              r === 0,
              dimmed,
            ),
          );
        }
      }
    }

    return {
      kind: 'equal-groups',
      panCenter,
      bundles: [],
      tokens,
      frames,
      xBarAspectRatio: panSpec.xPerRow > 0 ? roundCoord(xBarW / xBarH) : null,
      hasSplitFloorLanes: false,
      maxStackHeight: roundCoord(maxHeight),
    };
  }

  if (panSpec.kind !== 'terms') {
    return assertNever(panSpec, 'pan layout');
  }

  // General terms layout: grounded split-floor lanes + 5-bar subitizable bundling.
  const xCount = Math.max(0, Math.trunc(panSpec.x));
  const ones = Math.max(0, Math.trunc(panSpec.ones));
  const bundles = bundleSubitizableUnits(ones);
  const fives = Math.floor(ones / 5);
  const remOnes = ones % 5;
  const xW = X_BAR_SVG_DIMS.width;
  const xH = X_BAR_SVG_DIMS.height;
  const fiveW = FIVE_BAR_SVG_DIMS.width;
  const fiveH = FIVE_BAR_SVG_DIMS.height;
  const gapY = 3;
  let maxHeight = 0;

  if (panSpec.alignGroups === 3 && ones === 15 && xCount === 0) {
    for (let r = 0; r < 3; r += 1) {
      const topY = -(r + 1) * fiveH - r * gapY;
      maxHeight = Math.max(maxHeight, -topY);
      tokens.push(
        makePanToken(
          `five-${r}`,
          'five-bar',
          '5',
          'const',
          -fiveW / 2,
          topY,
          fiveW,
          fiveH,
          panCenter,
          r === 0,
          false,
        ),
      );
    }
    return {
      kind: 'terms',
      panCenter,
      bundles,
      tokens,
      frames,
      xBarAspectRatio: null,
      hasSplitFloorLanes: false,
      maxStackHeight: roundCoord(maxHeight),
    };
  }

  if (xCount > 0 && ones > 0) {
    // Split-floor lanes: x-bars grounded left [-76..-24], constants grounded right [-14..+76].
    const xLaneLeft = -76;
    for (let i = 0; i < xCount; i += 1) {
      const topY = -(i + 1) * xH - i * gapY;
      maxHeight = Math.max(maxHeight, -topY);
      tokens.push(
        makePanToken(
          `x-${i}`,
          'x-bar',
          'x',
          'x',
          xLaneLeft,
          topY,
          xW,
          xH,
          panCenter,
          i === 0,
          false,
        ),
      );
    }

    const constCenterX = 31;
    let curY = 0;
    for (let f = 0; f < fives; f += 1) {
      const topY = curY - fiveH;
      maxHeight = Math.max(maxHeight, -topY);
      tokens.push(
        makePanToken(
          `five-${f}`,
          'five-bar',
          '5',
          'const',
          constCenterX - fiveW / 2,
          topY,
          fiveW,
          fiveH,
          panCenter,
          f === 0,
          false,
        ),
      );
      curY = topY - gapY;
    }

    if (remOnes > 0) {
      const tileSize = remOnes === 4 ? 21 : ONE_TILE_SVG_DIMS.width;
      const tileGap = remOnes === 4 ? 2 : 3;
      const rowW = remOnes * tileSize + (remOnes - 1) * tileGap;
      const startX = constCenterX - rowW / 2;
      const topY = curY - tileSize;
      maxHeight = Math.max(maxHeight, -topY);
      for (let c = 0; c < remOnes; c += 1) {
        tokens.push(
          makePanToken(
            `one-${c}`,
            'one-tile',
            '1',
            'const',
            startX + c * (tileSize + tileGap),
            topY,
            tileSize,
            tileSize,
            panCenter,
            fives === 0,
            false,
          ),
        );
      }
    }

    return {
      kind: 'terms',
      panCenter,
      bundles,
      tokens,
      frames,
      xBarAspectRatio: roundCoord(xW / xH),
      hasSplitFloorLanes: true,
      maxStackHeight: roundCoord(maxHeight),
    };
  }

  if (xCount > 0) {
    const gapX = 6;
    const perRow = Math.min(2, xCount);
    const rows = Math.ceil(xCount / perRow);
    let idx = 0;
    for (let r = 0; r < rows; r += 1) {
      const inRow = r === rows - 1 ? xCount - r * perRow : perRow;
      const rowW = inRow * xW + (inRow - 1) * gapX;
      const startX = -rowW / 2;
      const topY = -(r + 1) * xH - r * gapY;
      maxHeight = Math.max(maxHeight, -topY);
      for (let c = 0; c < inRow; c += 1) {
        tokens.push(
          makePanToken(
            `x-${idx}`,
            'x-bar',
            'x',
            'x',
            startX + c * (xW + gapX),
            topY,
            xW,
            xH,
            panCenter,
            r === 0,
            false,
          ),
        );
        idx += 1;
      }
    }

    return {
      kind: 'terms',
      panCenter,
      bundles,
      tokens,
      frames,
      xBarAspectRatio: roundCoord(xW / xH),
      hasSplitFloorLanes: false,
      maxStackHeight: roundCoord(maxHeight),
    };
  }

  if (ones > 0) {
    let curY = 0;
    if (fives > 0) {
      const perRow5 = fives >= 2 ? 2 : 1;
      const rows5 = Math.ceil(fives / perRow5);
      const fiveGapX = 6;
      let fIdx = 0;
      for (let r = 0; r < rows5; r += 1) {
        const inRow = r === rows5 - 1 ? fives - r * perRow5 : perRow5;
        const rowW = inRow * fiveW + (inRow - 1) * fiveGapX;
        const startX = -rowW / 2;
        const topY = curY - fiveH;
        maxHeight = Math.max(maxHeight, -topY);
        for (let c = 0; c < inRow; c += 1) {
          tokens.push(
            makePanToken(
              `five-${fIdx}`,
              'five-bar',
              '5',
              'const',
              startX + c * (fiveW + fiveGapX),
              topY,
              fiveW,
              fiveH,
              panCenter,
              r === 0,
              false,
            ),
          );
          fIdx += 1;
        }
        curY = topY - gapY;
      }
    }

    if (remOnes > 0) {
      const tileSize = ONE_TILE_SVG_DIMS.width;
      const tileGap = 4;
      const rowW = remOnes * tileSize + (remOnes - 1) * tileGap;
      const startX = -rowW / 2;
      const topY = curY - tileSize;
      maxHeight = Math.max(maxHeight, -topY);
      for (let c = 0; c < remOnes; c += 1) {
        tokens.push(
          makePanToken(
            `one-${c}`,
            'one-tile',
            '1',
            'const',
            startX + c * (tileSize + tileGap),
            topY,
            tileSize,
            tileSize,
            panCenter,
            fives === 0,
            false,
          ),
        );
      }
    }
  }

  return {
    kind: 'terms',
    panCenter,
    bundles,
    tokens,
    frames,
    xBarAspectRatio: null,
    hasSplitFloorLanes: false,
    maxStackHeight: roundCoord(maxHeight),
  };
}

export interface ComputeAreaCanvasGeometryInput {
  readonly isNegativeFactor: boolean;
  readonly factorKey: string;
  readonly leftHeaderKey: string;
  readonly rightHeaderKey: string;
  readonly activeRegion: AreaRegionKey;
  readonly leftPick: string | null;
  readonly rightPick: string | null;
  readonly isLocked: boolean;
  readonly isAttempt1Miss: boolean;
  readonly revealProof: boolean;
  readonly rows?: number;
  readonly onesPerRow?: number;
}

export function computeAreaCanvasGeometry(
  input: ComputeAreaCanvasGeometryInput,
): AreaCanvasGeometry {
  const leftWeight = 1.45;
  const rightWeight = 1.0;
  const totalWeight = leftWeight + rightWeight;
  const leftWidthPct = roundCoord((leftWeight / totalWeight) * 100);
  const rightWidthPct = roundCoord(100 - leftWidthPct);

  const resolveTone = (
    region: AreaRegionKey,
    pick: string | null,
  ): AreaCanvasGeometry['leftBox']['tone'] => {
    if (input.revealProof) {
      if (region === 'left') {
        return input.isNegativeFactor ? 'neg' : 'leaf';
      }
      return 'sky';
    }
    if (input.isAttempt1Miss) {
      return 'miss';
    }
    if (!input.isLocked && input.activeRegion === region) {
      return 'active';
    }
    return pick !== null ? 'filled' : 'idle';
  };

  return {
    isNegativeFactor: input.isNegativeFactor,
    factorKey: input.factorKey,
    leftBox: {
      region: 'left',
      widthPct: leftWidthPct,
      leftPct: 0,
      rightPct: leftWidthPct,
      headerKey: input.leftHeaderKey,
      selectedChoice: input.leftPick,
      tone: resolveTone('left', input.leftPick),
    },
    rightBox: {
      region: 'right',
      widthPct: rightWidthPct,
      leftPct: leftWidthPct,
      rightPct: 100,
      headerKey: input.rightHeaderKey,
      selectedChoice: input.rightPick,
      tone: resolveTone('right', input.rightPick),
    },
    unfoldedRowCount: !input.isNegativeFactor && input.revealProof ? (input.rows ?? 0) : 0,
    onesPerRow: !input.isNegativeFactor && input.revealProof ? (input.onesPerRow ?? 0) : 0,
    polarityFlipRevealed: input.isNegativeFactor && input.revealProof,
  };
}

export interface ComputeTileRackGeometryInput {
  readonly xCount: number;
  readonly oneCount: number;
  readonly compact?: boolean;
}

export function computeTileRackGeometry(input: ComputeTileRackGeometryInput): TileRackGeometry {
  const compact = Boolean(input.compact);
  const dims = compact ? RACK_DIMS_COMPACT : RACK_DIMS_REGULAR;
  const safeX = Math.max(0, Math.min(8, Math.trunc(input.xCount)));
  const safeOnes = Math.max(0, Math.min(12, Math.trunc(input.oneCount)));
  const xAspect = roundCoord(dims.xWidth / dims.xHeight);

  const xPerRow = 3;
  const onePerRow = 5;
  const xItems: TileRackItem[] = [];
  for (let i = 0; i < safeX; i += 1) {
    const row = Math.floor(i / xPerRow);
    const col = i % xPerRow;
    xItems.push({
      index: i,
      kind: 'x-pos',
      label: 'x',
      x: col * (dims.xWidth + dims.gap),
      y: row * (dims.xHeight + dims.gap),
      width: dims.xWidth,
      height: dims.xHeight,
      aspectRatio: xAspect,
    });
  }

  const laneGap = 16;
  const xLaneWidth = xPerRow * dims.xWidth + (xPerRow - 1) * dims.gap;
  const oneLaneStartX = xLaneWidth + laneGap;
  const oneItems: TileRackItem[] = [];
  for (let i = 0; i < safeOnes; i += 1) {
    const row = Math.floor(i / onePerRow);
    const col = i % onePerRow;
    oneItems.push({
      index: i,
      kind: 'one-pos',
      label: '1',
      x: oneLaneStartX + col * (dims.oneSize + dims.gap),
      y: row * (dims.oneSize + dims.gap),
      width: dims.oneSize,
      height: dims.oneSize,
      aspectRatio: 1,
    });
  }

  const xRows = safeX > 0 ? Math.ceil(safeX / xPerRow) : 1;
  const oneRows = safeOnes > 0 ? Math.ceil(safeOnes / onePerRow) : 1;
  const xLaneHeight = xRows * dims.xHeight + (xRows - 1) * dims.gap;
  const oneLaneHeight = oneRows * dims.oneSize + (oneRows - 1) * dims.gap;
  const oneLaneWidth = onePerRow * dims.oneSize + (onePerRow - 1) * dims.gap;

  return {
    compact,
    xItems,
    oneItems,
    xBarAspectRatio: xAspect,
    oneTileAspectRatio: 1,
    width: oneLaneStartX + oneLaneWidth,
    height: Math.max(xLaneHeight, oneLaneHeight),
  };
}

export interface ComputeSignedZeroPairGeometryInput {
  readonly leftXPos: number;
  readonly leftXNeg?: number;
  readonly leftOnes: number;
  readonly rightOnes?: number;
  readonly cancelledXPairs?: number;
  readonly cancelledOnePairs?: number;
}

export function computeSignedZeroPairGeometry(
  input: ComputeSignedZeroPairGeometryInput,
): SignedZeroPairGeometry {
  const leftItems: SignedZeroPairItem[] = [];
  const rightItems: SignedZeroPairItem[] = [];

  const xPos = Math.max(0, Math.trunc(input.leftXPos));
  const xNeg = Math.max(0, Math.trunc(input.leftXNeg ?? 0));
  const cancelledXPairs = Math.max(0, Math.min(xPos, xNeg, Math.trunc(input.cancelledXPairs ?? 0)));
  const remainingXPos = xPos - cancelledXPairs;
  const remainingXNeg = xNeg - cancelledXPairs;

  for (let i = 0; i < remainingXPos; i += 1) {
    leftItems.push({
      id: `left-xpos-${i}`,
      kind: 'x-pos',
      pairIndex: null,
      cancelled: false,
      finalOpacity: 1,
    });
  }
  for (let i = 0; i < remainingXNeg; i += 1) {
    leftItems.push({
      id: `left-xneg-${i}`,
      kind: 'x-neg',
      pairIndex: null,
      cancelled: false,
      finalOpacity: 1,
    });
  }
  for (let p = 0; p < cancelledXPairs; p += 1) {
    leftItems.push({
      id: `zp-x-pos-${p}`,
      kind: 'x-pos',
      pairIndex: p,
      cancelled: true,
      finalOpacity: 0,
    });
    leftItems.push({
      id: `zp-x-neg-${p}`,
      kind: 'x-neg',
      pairIndex: p,
      cancelled: true,
      finalOpacity: 0,
    });
  }

  const leftOnes = Math.trunc(input.leftOnes);
  const leftOneKind: PreAlgebraTileKind = leftOnes < 0 ? 'one-neg' : 'one-pos';
  for (let i = 0; i < Math.abs(leftOnes); i += 1) {
    leftItems.push({
      id: `left-one-${i}`,
      kind: leftOneKind,
      pairIndex: null,
      cancelled: false,
      finalOpacity: 1,
    });
  }

  const cancelledOnePairs = Math.max(0, Math.trunc(input.cancelledOnePairs ?? 0));
  for (let p = 0; p < cancelledOnePairs; p += 1) {
    leftItems.push({
      id: `zp-one-pos-${p}`,
      kind: 'one-pos',
      pairIndex: cancelledXPairs + p,
      cancelled: true,
      finalOpacity: 0,
    });
    leftItems.push({
      id: `zp-one-neg-${p}`,
      kind: 'one-neg',
      pairIndex: cancelledXPairs + p,
      cancelled: true,
      finalOpacity: 0,
    });
  }

  const rightOnes = Math.trunc(input.rightOnes ?? 0);
  const rightOneKind: PreAlgebraTileKind = rightOnes < 0 ? 'one-neg' : 'one-pos';
  for (let i = 0; i < Math.abs(rightOnes); i += 1) {
    rightItems.push({
      id: `right-one-${i}`,
      kind: rightOneKind,
      pairIndex: null,
      cancelled: false,
      finalOpacity: 1,
    });
  }

  return {
    leftItems,
    rightItems,
    cancelledPairCount: cancelledXPairs + cancelledOnePairs,
    preservesOpacityZeroInReducedMotion: true,
  };
}

function rectsOverlap(a: Rect2D, b: Rect2D): boolean {
  const eps = 1e-4;
  return (
    a.x < b.x + b.width - eps &&
    a.x + a.width > b.x + eps &&
    a.y < b.y + b.height - eps &&
    a.y + a.height > b.y + eps
  );
}

function isRectInsideViewBox(rect: Rect2D): boolean {
  const eps = 1e-4;
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0 &&
    rect.x >= -eps &&
    rect.y >= -eps &&
    rect.x + rect.width <= ROBERVAL_VIEWBOX.width + eps &&
    rect.y + rect.height <= ROBERVAL_VIEWBOX.height + eps
  );
}

function isNonIntegerXBarRatio(ratio: number): boolean {
  return (
    Number.isFinite(ratio) &&
    ratio >= 2.2 &&
    ratio <= 2.6 &&
    Math.abs(ratio - Math.round(ratio)) > 0.15
  );
}

export interface VerifyPreAlgebraGeometryInput {
  readonly kinematics?: RobervalKinematics;
  readonly leftPanLayout?: PanTokenLayout;
  readonly rightPanLayout?: PanTokenLayout;
  readonly tileRack?: TileRackGeometry;
  readonly areaCanvas?: AreaCanvasGeometry;
  readonly signedZeroPair?: SignedZeroPairGeometry;
}

/**
 * Verifies deterministic mathematical and spatial invariants across Roberval balance
 * kinematics, pan token layouts, algebra tile racks, area rectangles, and zero-pairs.
 */
export function verifyPreAlgebraGeometry(
  input: VerifyPreAlgebraGeometryInput,
): PreAlgebraGeometryVerification {
  const errors: string[] = [];

  if (input.kinematics) {
    const k = input.kinematics;
    if (
      !Number.isFinite(k.angleDeg) ||
      k.angleDeg < -ROBERVAL_MAX_TILT_DEG - 1e-6 ||
      k.angleDeg > ROBERVAL_MAX_TILT_DEG + 1e-6
    ) {
      errors.push(`Kinematics angleDeg (${k.angleDeg}) exceeds [-14, +14] deg bounds.`);
    }
    if (k.clamped && k.angleDeg !== 0) {
      errors.push('Clamped Roberval kinematics must hold angleDeg === 0.');
    }
    if (!Number.isFinite(k.maxPinDriftPx) || k.maxPinDriftPx > PIN_DRIFT_EPSILON_PX) {
      errors.push(`Roberval pin drift (${k.maxPinDriftPx}px) exceeds ${PIN_DRIFT_EPSILON_PX}px.`);
    }
    if (!isRectInsideViewBox(k.leftPanPlatterRect)) {
      errors.push('Left Roberval platter escapes the 440x206 viewBox.');
    }
    if (!isRectInsideViewBox(k.rightPanPlatterRect)) {
      errors.push('Right Roberval platter escapes the 440x206 viewBox.');
    }
    const points: readonly Point2D[] = [
      k.upperBeamLeftPin,
      k.upperBeamRightPin,
      k.lowerTieLeftPin,
      k.lowerTieRightPin,
      k.leftRockerTop,
      k.leftRockerBottom,
      k.rightRockerTop,
      k.rightRockerBottom,
      k.pointerBase,
      k.pointerTip,
    ];
    for (const pt of points) {
      if (
        !Number.isFinite(pt.x) ||
        !Number.isFinite(pt.y) ||
        pt.x < 0 ||
        pt.x > ROBERVAL_VIEWBOX.width ||
        pt.y < 0 ||
        pt.y > ROBERVAL_VIEWBOX.height
      ) {
        errors.push(`Kinematics point (${pt.x}, ${pt.y}) escapes the 440x206 viewBox.`);
      }
    }
  }

  const verifyPan = (label: string, pan: PanTokenLayout) => {
    const panLeftEdge = pan.panCenter.x - PAN_WIDTH / 2;
    const panRightEdge = pan.panCenter.x + PAN_WIDTH / 2;

    if (pan.xBarAspectRatio !== null && !isNonIntegerXBarRatio(pan.xBarAspectRatio)) {
      errors.push(`${label} x-bar ratio (${pan.xBarAspectRatio}) must be non-integer ~2.4:1.`);
    }

    for (let i = 0; i < pan.tokens.length; i += 1) {
      const tok = pan.tokens[i];
      if (!isRectInsideViewBox(tok)) {
        errors.push(
          `${label} token ${tok.id} (${tok.x}, ${tok.y}, ${tok.width}x${tok.height}) escapes viewBox.`,
        );
      }
      if (tok.x < panLeftEdge - 1e-4 || tok.x + tok.width > panRightEdge + 1e-4) {
        errors.push(`${label} token ${tok.id} overhangs pan platter width.`);
      }
      if (tok.y + tok.height > pan.panCenter.y + 1e-4) {
        errors.push(`${label} token ${tok.id} sinks below pan floor.`);
      }
      for (let j = i + 1; j < pan.tokens.length; j += 1) {
        if (rectsOverlap(tok, pan.tokens[j])) {
          errors.push(`${label} tokens ${tok.id} and ${pan.tokens[j].id} overlap.`);
        }
      }
    }

    // Verify zero cantilevering: no x-bar may sit directly above a one-tile or five-bar.
    const xBars = pan.tokens.filter((t) => t.shape === 'x-bar');
    const unitTokens = pan.tokens.filter((t) => t.shape === 'one-tile' || t.shape === 'five-bar');
    for (const xb of xBars) {
      for (const ut of unitTokens) {
        const xOverlap = xb.x < ut.x + ut.width - 1e-4 && xb.x + xb.width > ut.x + 1e-4;
        const aboveUnit = xb.y + xb.height <= ut.y + 1e-4;
        if (xOverlap && aboveUnit && xb.lane !== 'crate' && xb.lane !== 'group') {
          errors.push(`${label} x-bar ${xb.id} cantilevers above constant token ${ut.id}.`);
        }
      }
    }

    for (const frame of pan.frames) {
      if (!isRectInsideViewBox(frame)) {
        errors.push(`${label} container frame row ${frame.rowIndex} escapes viewBox.`);
      }
    }
  };

  if (input.leftPanLayout) {
    verifyPan('leftPan', input.leftPanLayout);
  }
  if (input.rightPanLayout) {
    verifyPan('rightPan', input.rightPanLayout);
  }

  if (input.tileRack) {
    const rack = input.tileRack;
    if (!isNonIntegerXBarRatio(rack.xBarAspectRatio)) {
      errors.push(`Tile rack x-bar ratio (${rack.xBarAspectRatio}) must be non-integer ~2.4:1.`);
    }
    const allItems = [...rack.xItems, ...rack.oneItems];
    for (let i = 0; i < allItems.length; i += 1) {
      const item = allItems[i];
      if (
        !Number.isFinite(item.x) ||
        !Number.isFinite(item.y) ||
        item.x < 0 ||
        item.y < 0 ||
        item.x + item.width > rack.width + 1e-4 ||
        item.y + item.height > rack.height + 1e-4
      ) {
        errors.push(`Tile rack item ${item.kind}#${item.index} exceeds rack bounds.`);
      }
      for (let j = i + 1; j < allItems.length; j += 1) {
        if (rectsOverlap(item, allItems[j])) {
          errors.push(`Tile rack items ${i} and ${j} overlap.`);
        }
      }
    }
  }

  if (input.areaCanvas) {
    const area = input.areaCanvas;
    if (
      Math.abs(area.leftBox.widthPct + area.rightBox.widthPct - 100) > 1e-3 ||
      area.leftBox.widthPct <= area.rightBox.widthPct
    ) {
      errors.push(
        'Area canvas regions must sum to 100% with the x-region wider than the constant.',
      );
    }
    if (Math.abs(area.leftBox.rightPct - area.rightBox.leftPct) > 1e-3) {
      errors.push('Area canvas regions must meet cleanly without gaps or overlap.');
    }
  }

  if (input.signedZeroPair) {
    const zp = input.signedZeroPair;
    for (const item of [...zp.leftItems, ...zp.rightItems]) {
      if (item.cancelled && item.finalOpacity !== 0) {
        errors.push(`Cancelled zero-pair item ${item.id} must have finalOpacity === 0.`);
      }
      if (!item.cancelled && item.finalOpacity !== 1) {
        errors.push(`Active zero-pair item ${item.id} must have finalOpacity === 1.`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
