import {
  buildCanonicalFanoPlane,
  type FanoPlaneStructure,
} from './fanoPlaneInstrument.ts';

/**
 * Exact Geometric Layout & Incidence Verification for the Fano Plane PG(2,2)
 *
 * Canonical point indices in `buildCanonicalFanoPlane()`:
 *   p0 = (0,0,1), p1 = (0,1,0), p2 = (0,1,1),
 *   p3 = (1,0,0), p4 = (1,0,1), p5 = (1,1,0), p6 = (1,1,1)
 *
 * Orthogonality-defined lines (dot mod 2 == 0):
 *   l0 = {1, 3, 5} -> bottom edge (p1 -- p5 -- p3)
 *   l1 = {0, 3, 4} -> right edge  (p0 -- p4 -- p3)
 *   l2 = {2, 3, 6} -> median      (p2 -- p6 -- p3)
 *   l3 = {0, 1, 2} -> left edge   (p0 -- p2 -- p1)
 *   l4 = {1, 4, 6} -> median      (p1 -- p6 -- p4)
 *   l5 = {0, 5, 6} -> median      (p0 -- p6 -- p5)
 *   l6 = {2, 4, 5} -> incircle    (passes through exact midpoints p2, p4, p5)
 *
 * Placing the three basis vectors p0, p1, p3 at the vertices of an exact
 * equilateral triangle centered at (cx, cy) with circumradius R guarantees:
 *   - All 6 straight lines pass through all 3 incident points to < 1e-12 px.
 *   - The incircle of radius R / 2 centered at (cx, cy) passes through all 3
 *     midpoint points (p2, p4, p5) to < 1e-12 px.
 *   - Every non-incident point stays strictly separated from every line/circle.
 */

export interface FanoPointCoord {
  readonly pointIndex: number;
  readonly vectorLabel: string;
  readonly role: 'VERTEX' | 'MIDPOINT' | 'CENTROID';
  readonly x: number;
  readonly y: number;
}

export type FanoLinePrimitive =
  | {
      readonly lineIndex: number;
      readonly kind: 'STRAIGHT_LINE';
      readonly incidentPoints: readonly [number, number, number];
      readonly x1: number;
      readonly y1: number;
      readonly x2: number;
      readonly y2: number;
    }
  | {
      readonly lineIndex: number;
      readonly kind: 'CIRCLE';
      readonly incidentPoints: readonly [number, number, number];
      readonly cx: number;
      readonly cy: number;
      readonly r: number;
    };

export interface FanoGeometryLayout {
  readonly viewBoxWidth: number;
  readonly viewBoxHeight: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly circumradius: number;
  readonly inradius: number;
  readonly points: readonly FanoPointCoord[];
  readonly lines: readonly FanoLinePrimitive[];
}

export interface FanoRenderedLineCheck {
  readonly lineIndex: number;
  readonly kind: 'STRAIGHT_LINE' | 'CIRCLE';
  readonly incidentPoints: readonly [number, number, number];
  readonly maxIncidentErrorPx: number;
  readonly minNonIncidentGapPx: number;
  readonly passesAllIncidentPoints: boolean;
  readonly avoidsAllNonIncidentPoints: boolean;
  readonly valid: boolean;
}

export interface FanoGeometryVerificationResult {
  readonly allValid: boolean;
  readonly straightLineCount: number;
  readonly circleLineCount: number;
  readonly maxIncidentErrorPx: number;
  readonly minNonIncidentGapPx: number;
  readonly lineChecks: readonly FanoRenderedLineCheck[];
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

/** Perpendicular distance from point (px, py) to infinite line through (x1,y1)-(x2,y2),
 *  plus check that the point lies inside the closed segment [p1, p2]. */
function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(px, py, x1, y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return dist(px, py, x1 + t * dx, y1 + t * dy);
}

function midpoint(
  a: { x: number; y: number },
  b: { x: number; y: number }
): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Selects the two extreme points among 3 collinear points so the SVG <line>
 * spans the full segment containing the third point strictly in its interior.
 */
function findExtremePair(
  pts: readonly FanoPointCoord[],
  triple: readonly [number, number, number]
): readonly [FanoPointCoord, FanoPointCoord] {
  const [a, b, c] = triple.map((i) => pts[i]);
  const dAB = dist(a.x, a.y, b.x, b.y);
  const dAC = dist(a.x, a.y, c.x, c.y);
  const dBC = dist(b.x, b.y, c.x, c.y);
  if (dAB >= dAC && dAB >= dBC) return [a, b];
  if (dAC >= dAB && dAC >= dBC) return [a, c];
  return [b, c];
}

export function buildCanonicalFanoGeometryLayout(
  structure: FanoPlaneStructure = buildCanonicalFanoPlane(),
  options: { width?: number; height?: number; circumradius?: number } = {}
): FanoGeometryLayout {
  const width = options.width ?? 280;
  const height = options.height ?? 252;
  const cx = width / 2;
  const cy = 148;
  const R = options.circumradius ?? 116;
  const r = R / 2;
  const sqrt3Over2 = Math.sqrt(3) / 2;

  // Basis vectors p0=(001), p1=(010), p3=(100) form the equilateral triangle vertices.
  const v0 = { x: cx, y: cy - R };                    // p0: top vertex
  const v1 = { x: cx - R * sqrt3Over2, y: cy + R / 2 }; // p1: bottom-left vertex
  const v3 = { x: cx + R * sqrt3Over2, y: cy + R / 2 }; // p3: bottom-right vertex

  // Exact midpoints of the three triangle sides:
  const v2 = midpoint(v0, v1); // p2 = p0 XOR p1 = (011)
  const v4 = midpoint(v0, v3); // p4 = p0 XOR p3 = (101)
  const v5 = midpoint(v1, v3); // p5 = p1 XOR p3 = (110)

  // Exact centroid = center of incircle:
  const v6 = { x: cx, y: cy }; // p6 = p0 XOR p1 XOR p3 = (111)

  const coords = [v0, v1, v2, v3, v4, v5, v6];
  const roles: readonly ('VERTEX' | 'MIDPOINT' | 'CENTROID')[] = [
    'VERTEX',
    'VERTEX',
    'MIDPOINT',
    'VERTEX',
    'MIDPOINT',
    'MIDPOINT',
    'CENTROID',
  ];

  const points: FanoPointCoord[] = coords.map((pt, i) => ({
    pointIndex: i,
    vectorLabel: structure.points[i].join(''),
    role: roles[i],
    x: pt.x,
    y: pt.y,
  }));

  const lines: FanoLinePrimitive[] = structure.lines.map((triple, lineIndex) => {
    // A line is rendered as the incircle iff all 3 incident points are midpoints.
    const allMidpoints = triple.every((idx) => roles[idx] === 'MIDPOINT');
    if (allMidpoints) {
      return {
        lineIndex,
        kind: 'CIRCLE',
        incidentPoints: triple,
        cx,
        cy,
        r,
      };
    }
    const [pStart, pEnd] = findExtremePair(points, triple);
    return {
      lineIndex,
      kind: 'STRAIGHT_LINE',
      incidentPoints: triple,
      x1: pStart.x,
      y1: pStart.y,
      x2: pEnd.x,
      y2: pEnd.y,
    };
  });

  return {
    viewBoxWidth: width,
    viewBoxHeight: height,
    centerX: cx,
    centerY: cy,
    circumradius: R,
    inradius: r,
    points,
    lines,
  };
}

/**
 * Independently verifies the rendered SVG geometry against the canonical
 * PG(2,2) incidence relation:
 *   - Every straight line passes through all 3 incident points (< tolerancePx)
 *     and avoids all 4 non-incident points (> minGapPx).
 *   - The circular line passes through all 3 incident points (< tolerancePx)
 *     and avoids all 4 non-incident points (> minGapPx).
 */
export function verifyRenderedFanoGeometry(
  layout: FanoGeometryLayout = buildCanonicalFanoGeometryLayout(),
  structure: FanoPlaneStructure = buildCanonicalFanoPlane(),
  tolerancePx = 1e-9,
  minGapPx = 10
): FanoGeometryVerificationResult {
  let maxIncidentErrorPx = 0;
  let minNonIncidentGapPx = Number.POSITIVE_INFINITY;
  let straightLineCount = 0;
  let circleLineCount = 0;

  const lineChecks: FanoRenderedLineCheck[] = structure.lines.map((canonicalTriple, lineIndex) => {
    const primitive = layout.lines[lineIndex];
    if (primitive.kind === 'STRAIGHT_LINE') straightLineCount += 1;
    else circleLineCount += 1;

    const incidentSet = new Set<number>(canonicalTriple);
    let lineMaxErr = 0;
    let lineMinGap = Number.POSITIVE_INFINITY;

    for (let pIdx = 0; pIdx < 7; pIdx += 1) {
      const pt = layout.points[pIdx];
      const d =
        primitive.kind === 'STRAIGHT_LINE'
          ? pointToSegmentDistance(pt.x, pt.y, primitive.x1, primitive.y1, primitive.x2, primitive.y2)
          : Math.abs(dist(pt.x, pt.y, primitive.cx, primitive.cy) - primitive.r);

      if (incidentSet.has(pIdx)) {
        if (d > lineMaxErr) lineMaxErr = d;
      } else {
        if (d < lineMinGap) lineMinGap = d;
      }
    }

    if (lineMaxErr > maxIncidentErrorPx) maxIncidentErrorPx = lineMaxErr;
    if (lineMinGap < minNonIncidentGapPx) minNonIncidentGapPx = lineMinGap;

    const passesAllIncidentPoints =
      lineMaxErr <= tolerancePx &&
      primitive.incidentPoints.every((idx) => incidentSet.has(idx));
    const avoidsAllNonIncidentPoints = lineMinGap >= minGapPx;

    return {
      lineIndex,
      kind: primitive.kind,
      incidentPoints: canonicalTriple,
      maxIncidentErrorPx: lineMaxErr,
      minNonIncidentGapPx: lineMinGap,
      passesAllIncidentPoints,
      avoidsAllNonIncidentPoints,
      valid: passesAllIncidentPoints && avoidsAllNonIncidentPoints,
    };
  });

  return {
    allValid:
      straightLineCount === 6 &&
      circleLineCount === 1 &&
      lineChecks.every((c) => c.valid),
    straightLineCount,
    circleLineCount,
    maxIncidentErrorPx,
    minNonIncidentGapPx,
    lineChecks,
  };
}

/** Preserved Heawood 14-node circular layout helper (WP2 requirement). */
export const HEAWOOD_CENTER_X = 140;
export const HEAWOOD_CENTER_Y = 124;
export const HEAWOOD_RADIUS = 96;

export function heawoodCoord(nodeIndex: number): { x: number; y: number } {
  const angle = (nodeIndex / 14) * Math.PI * 2 - Math.PI / 2;
  return {
    x: HEAWOOD_CENTER_X + HEAWOOD_RADIUS * Math.cos(angle),
    y: HEAWOOD_CENTER_Y + HEAWOOD_RADIUS * Math.sin(angle),
  };
}
