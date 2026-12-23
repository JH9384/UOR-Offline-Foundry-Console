import {
  canonicalJsonStringifyStrict,
  computeSha256Hex,
  type EvidenceClass,
} from '../contracts/evidenceProtocol.ts';
import {
  MATH_OBJECT_SCHEMA,
  type MathematicalObjectDescriptor,
} from '../contracts/mathematicalObjects.ts';

/**
 * Exact Finite Projective Geometry Instrument: Fano Plane PG(2,2)
 *
 * Grounded in recovered source:
 *   JH9384/W33-Theory@481f9cae97aa4619b4ad5dbe1c6366fc963916b5 (master)
 *   artifact: heawood_fano7_tetra_alignment.json (MIT)
 *
 * Uses strictly exact GF(2) arithmetic (zero floating-point).
 * Output origin is always BROWSER_LOCAL_COMPUTATION / local reference only —
 * never promoted to external cryptographic attestation automatically.
 */

export const FANO_INSTRUMENT_SCHEMA = 'uor.foundry.fano-pg22.v1' as const;
export const FANO_SOURCE_PIN =
  'JH9384/W33-Theory@481f9cae97aa4619b4ad5dbe1c6366fc963916b5' as const;

export type Gf2Vec3 = readonly [0 | 1, 0 | 1, 0 | 1];

export interface FanoPlaneStructure {
  points: readonly Gf2Vec3[];
  /** Each line lists the 3 incident point indices in ascending order. */
  lines: readonly (readonly [number, number, number])[];
  /** 7x7 binary incidence matrix where matrix[p][l] === 1 iff point p lies on line l. */
  incidenceMatrix: readonly (readonly (0 | 1)[])[];
}

export interface FanoAxiomVerification {
  pointCount: number;
  lineCount: number;
  allLinesHaveThreePoints: boolean;
  allPointsHaveThreeLines: boolean;
  uniqueLinePerPointPair: boolean;
  uniqueIntersectionPerLinePair: boolean;
  quadrangleExists: boolean;
  selfDualSymmetricIncidence: boolean;
  heawoodNodes: number;
  heawoodEdges: number;
  heawoodBipartite3Regular: boolean;
  heawoodGirth: number;
  allAxiomsHold: boolean;
}

export interface FanoAutomorphismResult {
  totalPermutationsChecked: number;
  automorphismCount: number;
  distinctFanoLabelings: number;
  expectedGl32Order: number;
  matchesGl32: boolean;
}

export interface FanoEvidenceManifest {
  schema: typeof FANO_INSTRUMENT_SCHEMA;
  instrumentId: 'instrument:fano-pg22';
  implementationId: 'uor-fano-ts-ref/v1.0.0';
  sourcePin: typeof FANO_SOURCE_PIN;
  origin: Extract<EvidenceClass, 'BROWSER_LOCAL_COMPUTATION'>;
  structure: FanoPlaneStructure;
  axioms: FanoAxiomVerification;
  automorphisms: FanoAutomorphismResult;
  inputDigestSha256: string;
  structureDigestSha256: string;
  outputDigestSha256: string;
}

export const FANO_PLANE_OBJECT_DESCRIPTOR: MathematicalObjectDescriptor = {
  schema: MATH_OBJECT_SCHEMA,
  objectId: 'math:geom:fano-pg22',
  kind: 'GEOMETRIC_OBJECT',
  name: 'Fano Plane PG(2,2) over GF(2)',
  domain: 'P^2(GF(2)) = (GF(2)^3 \\ {0}) with dot-product orthogonality',
  representation: '7 nonzero 3-bit vectors and exact 7x7 binary incidence matrix',
  arithmeticMode: 'EXACT_FINITE_FIELD',
  admissibilityRules: [
    'Exactly 7 nonzero points in GF(2)^3',
    'Exactly 7 lines of 3 points each',
    'Unique line through any 2 distinct points',
    'Unique intersection of any 2 distinct lines',
    'Exact GF(2) arithmetic only (no floating-point)',
  ],
  supportedOperations: [
    'construct_incidence_matrix',
    'verify_projective_axioms',
    'verify_heawood_incidence_graph',
    'count_automorphisms_gl32',
    'check_self_duality',
  ],
  structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
  metadata: {
    order: 2,
    points: 7,
    lines: 7,
    automorphismOrder: 168,
    sourcePin: FANO_SOURCE_PIN,
  },
};

function dotMod2(a: Gf2Vec3, b: Gf2Vec3): 0 | 1 {
  return (((a[0] & b[0]) ^ (a[1] & b[1]) ^ (a[2] & b[2])) & 1) as 0 | 1;
}

/**
 * Canonical 7 nonzero vectors of GF(2)^3 indexed 1..7 in binary order:
 * (0,0,1), (0,1,0), (0,1,1), (1,0,0), (1,0,1), (1,1,0), (1,1,1).
 */
export function buildCanonicalFanoPlane(): FanoPlaneStructure {
  const points: Gf2Vec3[] = [];
  for (let v = 1; v <= 7; v += 1) {
    points.push([
      ((v >> 2) & 1) as 0 | 1,
      ((v >> 1) & 1) as 0 | 1,
      (v & 1) as 0 | 1,
    ]);
  }

  const incidenceMatrix: (0 | 1)[][] = [];
  for (let p = 0; p < 7; p += 1) {
    const row: (0 | 1)[] = [];
    for (let l = 0; l < 7; l += 1) {
      row.push(dotMod2(points[p], points[l]) === 0 ? 1 : 0);
    }
    incidenceMatrix.push(row);
  }

  const lines: (readonly [number, number, number])[] = [];
  for (let l = 0; l < 7; l += 1) {
    const pts: number[] = [];
    for (let p = 0; p < 7; p += 1) {
      if (incidenceMatrix[p][l] === 1) pts.push(p);
    }
    if (pts.length !== 3) {
      throw new Error(`Invariant failure: PG(2,2) line ${l} has ${pts.length} points instead of 3.`);
    }
    lines.push([pts[0], pts[1], pts[2]]);
  }

  return { points, lines, incidenceMatrix };
}

function computeHeawoodGirth(adj: number[][]): number {
  let best = Number.POSITIVE_INFINITY;
  const n = adj.length;
  for (let start = 0; start < n; start += 1) {
    const dist = new Array<number>(n).fill(-1);
    const parent = new Array<number>(n).fill(-1);
    const queue: number[] = [start];
    dist[start] = 0;
    while (queue.length > 0) {
      const u = queue.shift()!;
      for (const v of adj[u]) {
        if (dist[v] === -1) {
          dist[v] = dist[u] + 1;
          parent[v] = u;
          queue.push(v);
        } else if (parent[u] !== v) {
          const cycleLen = dist[u] + dist[v] + 1;
          if (cycleLen < best) best = cycleLen;
        }
      }
    }
  }
  return Number.isFinite(best) ? best : -1;
}

export function verifyFanoAxioms(structure: FanoPlaneStructure): FanoAxiomVerification {
  const { lines, incidenceMatrix } = structure;
  const pointCount = incidenceMatrix.length;
  const lineCount = lines.length;

  const allLinesHaveThreePoints = lines.every((l) => l.length === 3 && new Set(l).size === 3);

  let allPointsHaveThreeLines = true;
  let edgeCount = 0;
  for (let p = 0; p < pointCount; p += 1) {
    let deg = 0;
    for (let l = 0; l < lineCount; l += 1) {
      if (incidenceMatrix[p][l] === 1) deg += 1;
    }
    if (deg !== 3) allPointsHaveThreeLines = false;
    edgeCount += deg;
  }

  let uniqueLinePerPointPair = true;
  for (let p1 = 0; p1 < pointCount; p1 += 1) {
    for (let p2 = p1 + 1; p2 < pointCount; p2 += 1) {
      let common = 0;
      for (let l = 0; l < lineCount; l += 1) {
        if (incidenceMatrix[p1][l] === 1 && incidenceMatrix[p2][l] === 1) common += 1;
      }
      if (common !== 1) uniqueLinePerPointPair = false;
    }
  }

  let uniqueIntersectionPerLinePair = true;
  for (let l1 = 0; l1 < lineCount; l1 += 1) {
    for (let l2 = l1 + 1; l2 < lineCount; l2 += 1) {
      let common = 0;
      for (let p = 0; p < pointCount; p += 1) {
        if (incidenceMatrix[p][l1] === 1 && incidenceMatrix[p][l2] === 1) common += 1;
      }
      if (common !== 1) uniqueIntersectionPerLinePair = false;
    }
  }

  let quadrangleExists = false;
  outer: for (let a = 0; a < pointCount; a += 1) {
    for (let b = a + 1; b < pointCount; b += 1) {
      for (let c = b + 1; c < pointCount; c += 1) {
        for (let d = c + 1; d < pointCount; d += 1) {
          const quad = [a, b, c, d];
          const noCollinearTriple = lines.every(
            (line) => quad.filter((pt) => line.includes(pt)).length <= 2
          );
          if (noCollinearTriple) {
            quadrangleExists = true;
            break outer;
          }
        }
      }
    }
  }

  let selfDualSymmetricIncidence = true;
  for (let i = 0; i < pointCount; i += 1) {
    for (let j = 0; j < lineCount; j += 1) {
      if (incidenceMatrix[i][j] !== incidenceMatrix[j][i]) {
        selfDualSymmetricIncidence = false;
      }
    }
  }

  // Build 14-vertex bipartite Heawood incidence graph (0..6 points, 7..13 lines)
  const adj: number[][] = Array.from({ length: pointCount + lineCount }, () => []);
  for (let p = 0; p < pointCount; p += 1) {
    for (let l = 0; l < lineCount; l += 1) {
      if (incidenceMatrix[p][l] === 1) {
        adj[p].push(pointCount + l);
        adj[pointCount + l].push(p);
      }
    }
  }
  const heawoodBipartite3Regular =
    adj.length === 14 && edgeCount === 21 && adj.every((n) => n.length === 3);
  const heawoodGirth = computeHeawoodGirth(adj);

  const allAxiomsHold =
    pointCount === 7 &&
    lineCount === 7 &&
    allLinesHaveThreePoints &&
    allPointsHaveThreeLines &&
    uniqueLinePerPointPair &&
    uniqueIntersectionPerLinePair &&
    quadrangleExists &&
    selfDualSymmetricIncidence &&
    heawoodBipartite3Regular &&
    heawoodGirth === 6;

  return {
    pointCount,
    lineCount,
    allLinesHaveThreePoints,
    allPointsHaveThreeLines,
    uniqueLinePerPointPair,
    uniqueIntersectionPerLinePair,
    quadrangleExists,
    selfDualSymmetricIncidence,
    heawoodNodes: adj.length,
    heawoodEdges: edgeCount,
    heawoodBipartite3Regular,
    heawoodGirth,
    allAxiomsHold,
  };
}

function canonicalLineKey(a: number, b: number, c: number): number {
  let x = a;
  let y = b;
  let z = c;
  if (x > y) [x, y] = [y, x];
  if (y > z) [y, z] = [z, y];
  if (x > y) [x, y] = [y, x];
  return (1 << x) | (1 << y) | (1 << z);
}

/**
 * Exhaustively enumerates all 7! = 5040 permutations of {0..6} to count
 * exact collineations (automorphisms) of PG(2,2): expected |GL(3,2)| = 168.
 */
export function computeFanoAutomorphisms(
  structure: FanoPlaneStructure
): FanoAutomorphismResult {
  const lineBitmasks = new Set<number>(
    structure.lines.map(([a, b, c]) => canonicalLineKey(a, b, c))
  );
  const lines = structure.lines;
  const perm = [0, 1, 2, 3, 4, 5, 6];
  const used = new Array<boolean>(7).fill(false);
  let totalPermutationsChecked = 0;
  let automorphismCount = 0;

  const dfs = (depth: number) => {
    if (depth === 7) {
      totalPermutationsChecked += 1;
      for (let i = 0; i < 7; i += 1) {
        const [a, b, c] = lines[i];
        const mapped = (1 << perm[a]) | (1 << perm[b]) | (1 << perm[c]);
        if (!lineBitmasks.has(mapped)) return;
      }
      automorphismCount += 1;
      return;
    }
    for (let v = 0; v < 7; v += 1) {
      if (used[v]) continue;
      used[v] = true;
      perm[depth] = v;
      dfs(depth + 1);
      used[v] = false;
    }
  };
  dfs(0);

  return {
    totalPermutationsChecked,
    automorphismCount,
    distinctFanoLabelings:
      automorphismCount > 0 ? totalPermutationsChecked / automorphismCount : 0,
    expectedGl32Order: 168,
    matchesGl32: automorphismCount === 168 && totalPermutationsChecked === 5040,
  };
}

export async function buildFanoEvidenceManifest(): Promise<FanoEvidenceManifest> {
  const structure = buildCanonicalFanoPlane();
  const axioms = verifyFanoAxioms(structure);
  const automorphisms = computeFanoAutomorphisms(structure);

  const inputPayload = {
    field: 'GF(2)',
    dimension: 3,
    construction: 'nonzero_vectors_orthogonal_lines',
    sourcePin: FANO_SOURCE_PIN,
  };
  const inputDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict(inputPayload)
  );
  const structureDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict(structure)
  );
  const outputDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict({ structure, axioms, automorphisms })
  );

  return {
    schema: FANO_INSTRUMENT_SCHEMA,
    instrumentId: 'instrument:fano-pg22',
    implementationId: 'uor-fano-ts-ref/v1.0.0',
    sourcePin: FANO_SOURCE_PIN,
    origin: 'BROWSER_LOCAL_COMPUTATION',
    structure,
    axioms,
    automorphisms,
    inputDigestSha256,
    structureDigestSha256,
    outputDigestSha256,
  };
}
