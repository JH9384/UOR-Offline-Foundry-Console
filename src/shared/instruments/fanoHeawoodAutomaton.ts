import {
  canonicalJsonStringifyStrict,
  computeSha256Hex,
  type EvidenceClass,
} from '../contracts/evidenceProtocol.ts';
import {
  MATH_OBJECT_SCHEMA,
  type MathematicalObjectDescriptor,
} from '../contracts/mathematicalObjects.ts';
import {
  buildCanonicalFanoPlane,
  FANO_PLANE_OBJECT_DESCRIPTOR,
  FANO_SOURCE_PIN,
  type FanoPlaneStructure,
} from './fanoPlaneInstrument.ts';

/**
 * Fano-Heawood Graph Parity Automaton (WP3 & WP4)
 *
 * Derived directly from the canonical PG(2,2) Fano plane instrument:
 *   - B: 7x7 binary incidence matrix over GF(2)
 *   - A: 14x14 bipartite adjacency matrix [[0, B], [B^T, 0]] over GF(2)
 *   - V: GF(2)^14 (all 16,384 states 0..16383)
 *   - Evolution: x(t+1) = A x(t) mod 2
 *
 * All analytical properties are COMPUTED independently and tested as hypotheses.
 * Any discrepancy is preserved as an explicit obstruction witness.
 */

export const FANO_HEAWOOD_SCHEMA = 'uor.foundry.fano-heawood-automaton.v1' as const;
export const FANO_HEAWOOD_STATE_COUNT = 16_384 as const; // 2^14
export const FANO_HEAWOOD_DIM = 14 as const;

export type BinaryMatrix = readonly (readonly (0 | 1)[])[];

export interface Automorphism14 {
  index: number;
  pointPerm: readonly number[]; // length 7
  linePerm: readonly number[]; // length 7
  coordPerm: readonly number[]; // length 14 (0..6 points, 7..13 lines)
}

export interface HypothesisCheck {
  hypothesisId: string;
  label: string;
  expected: string;
  observed: string;
  holds: boolean;
}

export interface FanoHeawoodObstructionWitness {
  witnessCode: 'HYPOTHESIS_MISMATCH' | 'EQUIVARIANCE_VIOLATION';
  detail: string;
}

export interface FanoHeawoodMatrixAnalysis {
  rankB: number;
  rankA: number;
  rankA2: number;
  a4EqualsA2: boolean;
}

export interface FanoHeawoodDynamicalSummary {
  stateCount: number;
  imageSize: number;
  kernelSize: number;
  gardenOfEdenCount: number;
  recurrentStateCount: number;
  fixedPoints: readonly number[];
  periodTwoCycles: readonly (readonly [number, number])[];
  otherCycleLengths: readonly number[];
  maxTransientLength: number;
  transientDistribution: Readonly<Record<string, number>>;
  meanStepVelocityAllStates: number;
  maxStepVelocityAllStates: number;
}

export interface FanoHeawoodSymmetrySummary {
  automorphismCount: number;
  equivarianceAll14BasisHolds: boolean;
  equivarianceAll16384Holds: boolean;
  equivarianceViolations: number;
  orbitCount: number;
  orbitSizeHistogram: Readonly<Record<string, number>>;
  minOrbitSize: number;
  maxOrbitSize: number;
  /** Explicitly separates symmetry orbits from dynamical trajectories. */
  orbitsAreDynamicalTrajectories: false;
}

export interface StateInspectionRecord {
  state: number;
  bits: string;
  pointWeight: number;
  lineWeight: number;
  totalWeight: number;
  nextState: number;
  predecessorCount: number;
  isGardenOfEden: boolean;
  isFixedPoint: boolean;
  isRecurrent: boolean;
  transientLength: number;
  discreteVelocity: number;
  discreteAcceleration: number;
  orbitId: number;
  orbitSize: number;
  stabilizerSize: number;
  trajectory: readonly number[];
}

export interface PathCertificate {
  reachable: boolean;
  sourceState: number;
  targetState: number;
  steps: number;
  path: readonly number[];
  velocities: readonly number[];
  accelerations: readonly number[];
  certificateKind: 'DETERMINISTIC_FORWARD_PATH' | 'NO_PATH_OBSTRUCTION';
  obstructionReason?: string;
}

export interface FanoHeawoodFullAnalysis {
  structure: FanoPlaneStructure;
  matrixB: BinaryMatrix;
  matrixA: BinaryMatrix;
  matrixA2: BinaryMatrix;
  matrixA4: BinaryMatrix;
  rowMasksA: Uint16Array;
  nextStateTable: Uint16Array;
  inDegreeTable: Uint16Array;
  transientTable: Uint8Array;
  isRecurrentTable: Uint8Array;
  orbitIdTable: Uint16Array;
  orbitSizes: number[];
  automorphisms: readonly Automorphism14[];
  matrices: FanoHeawoodMatrixAnalysis;
  dynamics: FanoHeawoodDynamicalSummary;
  symmetry: FanoHeawoodSymmetrySummary;
  hypotheses: readonly HypothesisCheck[];
  allHypothesesHold: boolean;
  obstructions: readonly FanoHeawoodObstructionWitness[];
}

export interface FanoHeawoodEvidenceManifest {
  schema: typeof FANO_HEAWOOD_SCHEMA;
  instrumentId: 'instrument:fano-heawood-parity-automaton';
  implementationId: 'uor-fano-heawood-ts-ref/v1.0.0';
  sourcePin: typeof FANO_SOURCE_PIN;
  origin: Extract<EvidenceClass, 'BROWSER_LOCAL_COMPUTATION'>;
  matrices: FanoHeawoodMatrixAnalysis;
  dynamics: FanoHeawoodDynamicalSummary;
  symmetry: FanoHeawoodSymmetrySummary;
  allHypothesesHold: boolean;
  obstructionCount: number;
  inputDigestSha256: string;
  transitionsDigestSha256: string;
  orbitsDigestSha256: string;
  outputDigestSha256: string;
}

/** Exact GF(2) matrix rank via Gaussian elimination over row copies. */
export function rankGf2(matrix: BinaryMatrix): number {
  const rows = matrix.map((r) => [...r]);
  const numRows = rows.length;
  const numCols = numRows > 0 ? rows[0].length : 0;
  let rank = 0;
  for (let col = 0; col < numCols && rank < numRows; col += 1) {
    let pivot = -1;
    for (let r = rank; r < numRows; r += 1) {
      if (rows[r][col] === 1) {
        pivot = r;
        break;
      }
    }
    if (pivot === -1) continue;
    [rows[rank], rows[pivot]] = [rows[pivot], rows[rank]];
    for (let r = 0; r < numRows; r += 1) {
      if (r !== rank && rows[r][col] === 1) {
        for (let c = col; c < numCols; c += 1) {
          rows[r][c] = (rows[r][c] ^ rows[rank][c]) as 0 | 1;
        }
      }
    }
    rank += 1;
  }
  return rank;
}

/** Exact GF(2) matrix multiplication. */
export function mulMatGf2(left: BinaryMatrix, right: BinaryMatrix): BinaryMatrix {
  const m = left.length;
  const k = left[0].length;
  const n = right[0].length;
  const out: (0 | 1)[][] = [];
  for (let i = 0; i < m; i += 1) {
    const row: (0 | 1)[] = new Array<0 | 1>(n).fill(0);
    for (let t = 0; t < k; t += 1) {
      if (left[i][t] === 1) {
        for (let j = 0; j < n; j += 1) {
          row[j] = (row[j] ^ right[t][j]) as 0 | 1;
        }
      }
    }
    out.push(row);
  }
  return out;
}

export function equalMatGf2(a: BinaryMatrix, b: BinaryMatrix): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i].length !== b[i].length) return false;
    for (let j = 0; j < a[i].length; j += 1) {
      if (a[i][j] !== b[i][j]) return false;
    }
  }
  return true;
}

export function buildBipartiteAdjacencyA(matrixB: BinaryMatrix): BinaryMatrix {
  const a: (0 | 1)[][] = Array.from({ length: 14 }, () => new Array<0 | 1>(14).fill(0));
  for (let p = 0; p < 7; p += 1) {
    for (let l = 0; l < 7; l += 1) {
      const bit = matrixB[p][l];
      a[p][7 + l] = bit;
      a[7 + l][p] = bit;
    }
  }
  return a;
}

export function popcount14(x: number): number {
  let n = x & 0x3fff;
  let c = 0;
  while (n !== 0) {
    n &= n - 1;
    c += 1;
  }
  return c;
}

export function hammingDistance14(a: number, b: number): number {
  return popcount14(a ^ b);
}

export function stateToBits14(x: number): string {
  return (x & 0x3fff).toString(2).padStart(14, '0');
}

export function toggleStateBit(state: number, coordIndex: number): number {
  if (coordIndex < 0 || coordIndex >= 14) {
    throw new Error(`Coordinate index ${coordIndex} out of bounds [0..13].`);
  }
  return (state ^ (1 << coordIndex)) & 0x3fff;
}

function parityBit(x: number): 0 | 1 {
  return (popcount14(x) & 1) as 0 | 1;
}

export function buildRowMasksA(matrixA: BinaryMatrix): Uint16Array {
  const masks = new Uint16Array(14);
  for (let r = 0; r < 14; r += 1) {
    let mask = 0;
    for (let c = 0; c < 14; c += 1) {
      if (matrixA[r][c] === 1) mask |= 1 << c;
    }
    masks[r] = mask;
  }
  return masks;
}

/** Computes x(t+1) = A x(t) over GF(2) where bit i encodes coordinate i. */
export function stepParityAutomaton(state: number, rowMasksA: Uint16Array): number {
  const x = state & 0x3fff;
  let next = 0;
  for (let r = 0; r < 14; r += 1) {
    if (parityBit(x & rowMasksA[r]) === 1) {
      next |= 1 << r;
    }
  }
  return next;
}

/** Applies a 14-coordinate permutation g: new state has bit coordPerm[i] = old bit i. */
export function applyAutomorphism14(state: number, auto: Automorphism14): number {
  const x = state & 0x3fff;
  let out = 0;
  for (let i = 0; i < 14; i += 1) {
    if ((x >>> i) & 1) {
      out |= 1 << auto.coordPerm[i];
    }
  }
  return out;
}

/**
 * Enumerates all 168 incidence-preserving automorphisms of PG(2,2) and
 * constructs the induced 14-coordinate permutations on points (0..6) and
 * lines (7..13).
 */
export function enumerateFanoHeawoodAutomorphisms(
  structure: FanoPlaneStructure
): Automorphism14[] {
  const lineKeyToIndex = new Map<number, number>();
  for (let l = 0; l < 7; l += 1) {
    const [a, b, c] = structure.lines[l];
    lineKeyToIndex.set((1 << a) | (1 << b) | (1 << c), l);
  }
  const results: Automorphism14[] = [];
  const perm = [0, 1, 2, 3, 4, 5, 6];
  const used = new Array<boolean>(7).fill(false);

  const dfs = (depth: number) => {
    if (depth === 7) {
      const linePerm = new Array<number>(7);
      for (let l = 0; l < 7; l += 1) {
        const [a, b, c] = structure.lines[l];
        const mappedKey = (1 << perm[a]) | (1 << perm[b]) | (1 << perm[c]);
        const targetLine = lineKeyToIndex.get(mappedKey);
        if (targetLine === undefined) return;
        linePerm[l] = targetLine;
      }
      const coordPerm = new Array<number>(14);
      for (let p = 0; p < 7; p += 1) coordPerm[p] = perm[p];
      for (let l = 0; l < 7; l += 1) coordPerm[7 + l] = 7 + linePerm[l];
      results.push({
        index: results.length,
        pointPerm: [...perm],
        linePerm,
        coordPerm,
      });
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
  return results;
}

let cachedAnalysis: FanoHeawoodFullAnalysis | null = null;

/**
 * Exhaustively computes the complete Fano-Heawood parity automaton analysis
 * over all 16,384 states and all 168 automorphisms, testing every analytical
 * prediction strictly as a hypothesis.
 */
export function runFanoHeawoodFullAnalysis(forceRecompute = false): FanoHeawoodFullAnalysis {
  if (cachedAnalysis && !forceRecompute) return cachedAnalysis;

  const structure = buildCanonicalFanoPlane();
  const matrixB = structure.incidenceMatrix;
  const matrixA = buildBipartiteAdjacencyA(matrixB);
  const matrixA2 = mulMatGf2(matrixA, matrixA);
  const matrixA4 = mulMatGf2(matrixA2, matrixA2);
  const rankB = rankGf2(matrixB);
  const rankA = rankGf2(matrixA);
  const rankA2 = rankGf2(matrixA2);
  const a4EqualsA2 = equalMatGf2(matrixA4, matrixA2);

  const rowMasksA = buildRowMasksA(matrixA);
  const nextStateTable = new Uint16Array(FANO_HEAWOOD_STATE_COUNT);
  const inDegreeTable = new Uint16Array(FANO_HEAWOOD_STATE_COUNT);

  let kernelSize = 0;
  let totalVelocity = 0;
  let maxStepVelocityAllStates = 0;

  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    const nx = stepParityAutomaton(x, rowMasksA);
    nextStateTable[x] = nx;
    inDegreeTable[nx] += 1;
    if (nx === 0) kernelSize += 1;
    const vel = hammingDistance14(x, nx);
    totalVelocity += vel;
    if (vel > maxStepVelocityAllStates) maxStepVelocityAllStates = vel;
  }

  let imageSize = 0;
  let gardenOfEdenCount = 0;
  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    if (inDegreeTable[x] > 0) imageSize += 1;
    else gardenOfEdenCount += 1;
  }

  // Exact cycle & transient length detection for every state via functional graph walk
  const visited = new Uint8Array(FANO_HEAWOOD_STATE_COUNT); // 0=unvisited, 1=visiting, 2=done
  const transientTable = new Uint8Array(FANO_HEAWOOD_STATE_COUNT);
  const isRecurrentTable = new Uint8Array(FANO_HEAWOOD_STATE_COUNT);
  const fixedPoints: number[] = [];
  const periodTwoCycles: [number, number][] = [];
  const otherCycleLengths: number[] = [];

  for (let start = 0; start < FANO_HEAWOOD_STATE_COUNT; start += 1) {
    if (visited[start] === 2) continue;
    const path: number[] = [];
    const pos = new Map<number, number>();
    let curr = start;
    while (visited[curr] === 0) {
      visited[curr] = 1;
      pos.set(curr, path.length);
      path.push(curr);
      curr = nextStateTable[curr];
    }
    if (visited[curr] === 1) {
      const cycleStart = pos.get(curr)!;
      const cycle = path.slice(cycleStart);
      if (cycle.length === 1) {
        fixedPoints.push(cycle[0]);
      } else if (cycle.length === 2) {
        const a = Math.min(cycle[0], cycle[1]);
        const b = Math.max(cycle[0], cycle[1]);
        periodTwoCycles.push([a, b]);
      } else {
        otherCycleLengths.push(cycle.length);
      }
      for (const node of cycle) {
        isRecurrentTable[node] = 1;
        transientTable[node] = 0;
        visited[node] = 2;
      }
      for (let i = cycleStart - 1; i >= 0; i -= 1) {
        const node = path[i];
        isRecurrentTable[node] = 0;
        transientTable[node] = transientTable[nextStateTable[node]] + 1;
        visited[node] = 2;
      }
    } else {
      for (let i = path.length - 1; i >= 0; i -= 1) {
        const node = path[i];
        isRecurrentTable[node] = 0;
        transientTable[node] = transientTable[nextStateTable[node]] + 1;
        visited[node] = 2;
      }
    }
  }

  fixedPoints.sort((a, b) => a - b);
  periodTwoCycles.sort((a, b) => a[0] - b[0]);

  let recurrentStateCount = 0;
  let maxTransientLength = 0;
  const distCounts = new Map<number, number>();
  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    if (isRecurrentTable[x] === 1) recurrentStateCount += 1;
    const t = transientTable[x];
    if (t > maxTransientLength) maxTransientLength = t;
    distCounts.set(t, (distCounts.get(t) ?? 0) + 1);
  }
  const transientDistribution: Record<string, number> = {};
  for (const key of Array.from(distCounts.keys()).sort((a, b) => a - b)) {
    transientDistribution[String(key)] = distCounts.get(key)!;
  }

  // WP4: All 168 automorphisms, exact equivariance, and orbit decomposition
  const automorphisms = enumerateFanoHeawoodAutomorphisms(structure);
  let equivarianceViolations = 0;
  for (const auto of automorphisms) {
    for (let basis = 0; basis < 14; basis += 1) {
      const e = 1 << basis;
      const lhs = nextStateTable[applyAutomorphism14(e, auto)];
      const rhs = applyAutomorphism14(nextStateTable[e], auto);
      if (lhs !== rhs) equivarianceViolations += 1;
    }
  }
  const equivarianceAll14BasisHolds = equivarianceViolations === 0;

  // Also explicitly verify equivariance across ALL 16,384 states (for full matrix-free confidence)
  let exhaustiveViolations = 0;
  if (equivarianceAll14BasisHolds) {
    // Check one generator pass per automorphism over full state space
    for (const auto of automorphisms) {
      for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
        const lhs = nextStateTable[applyAutomorphism14(x, auto)];
        const rhs = applyAutomorphism14(nextStateTable[x], auto);
        if (lhs !== rhs) {
          exhaustiveViolations += 1;
          break;
        }
      }
      if (exhaustiveViolations > 0) break;
    }
  } else {
    exhaustiveViolations = equivarianceViolations;
  }

  const orbitIdTable = new Uint16Array(FANO_HEAWOOD_STATE_COUNT);
  orbitIdTable.fill(0xffff);
  const orbitSizes: number[] = [];
  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    if (orbitIdTable[x] !== 0xffff) continue;
    const id = orbitSizes.length;
    const seen = new Set<number>();
    for (const auto of automorphisms) {
      const gx = applyAutomorphism14(x, auto);
      if (!seen.has(gx)) {
        seen.add(gx);
        orbitIdTable[gx] = id;
      }
    }
    orbitSizes.push(seen.size);
  }

  const orbitHistMap = new Map<number, number>();
  let minOrbitSize = Number.POSITIVE_INFINITY;
  let maxOrbitSize = 0;
  for (const sz of orbitSizes) {
    orbitHistMap.set(sz, (orbitHistMap.get(sz) ?? 0) + 1);
    if (sz < minOrbitSize) minOrbitSize = sz;
    if (sz > maxOrbitSize) maxOrbitSize = sz;
  }
  const orbitSizeHistogram: Record<string, number> = {};
  for (const key of Array.from(orbitHistMap.keys()).sort((a, b) => a - b)) {
    orbitSizeHistogram[String(key)] = orbitHistMap.get(key)!;
  }

  const matrices: FanoHeawoodMatrixAnalysis = { rankB, rankA, rankA2, a4EqualsA2 };
  const dynamics: FanoHeawoodDynamicalSummary = {
    stateCount: FANO_HEAWOOD_STATE_COUNT,
    imageSize,
    kernelSize,
    gardenOfEdenCount,
    recurrentStateCount,
    fixedPoints,
    periodTwoCycles,
    otherCycleLengths,
    maxTransientLength,
    transientDistribution,
    meanStepVelocityAllStates: Number((totalVelocity / FANO_HEAWOOD_STATE_COUNT).toFixed(6)),
    maxStepVelocityAllStates,
  };
  const symmetry: FanoHeawoodSymmetrySummary = {
    automorphismCount: automorphisms.length,
    equivarianceAll14BasisHolds,
    equivarianceAll16384Holds: exhaustiveViolations === 0,
    equivarianceViolations: equivarianceViolations + exhaustiveViolations,
    orbitCount: orbitSizes.length,
    orbitSizeHistogram,
    minOrbitSize,
    maxOrbitSize,
    orbitsAreDynamicalTrajectories: false,
  };

  // Evaluate analytical predictions strictly as hypotheses — NEVER hardcode outputs
  const expectedDist = JSON.stringify({ '0': 4, '1': 252, '2': 16128 });
  const observedDist = JSON.stringify(transientDistribution);
  const hypotheses: HypothesisCheck[] = [
    { hypothesisId: 'H-RANK-B', label: 'rank(B) over GF(2)', expected: '4', observed: String(rankB), holds: rankB === 4 },
    { hypothesisId: 'H-RANK-A', label: 'rank(A) over GF(2)', expected: '8', observed: String(rankA), holds: rankA === 8 },
    { hypothesisId: 'H-RANK-A2', label: 'rank(A²) over GF(2)', expected: '2', observed: String(rankA2), holds: rankA2 === 2 },
    { hypothesisId: 'H-A4-EQ-A2', label: 'A⁴ = A² over GF(2)', expected: 'true', observed: String(a4EqualsA2), holds: a4EqualsA2 },
    { hypothesisId: 'H-IMG-A', label: '|im(A)|', expected: '256', observed: String(imageSize), holds: imageSize === 256 },
    { hypothesisId: 'H-KER-A', label: '|ker(A)|', expected: '64', observed: String(kernelSize), holds: kernelSize === 64 },
    { hypothesisId: 'H-GOE', label: 'Garden-of-Eden states', expected: '16128', observed: String(gardenOfEdenCount), holds: gardenOfEdenCount === 16128 },
    { hypothesisId: 'H-REC', label: 'Recurrent states', expected: '4', observed: String(recurrentStateCount), holds: recurrentStateCount === 4 },
    { hypothesisId: 'H-FIXED', label: 'Fixed points', expected: '2', observed: String(fixedPoints.length), holds: fixedPoints.length === 2 },
    { hypothesisId: 'H-P2', label: 'Period-2 cycles', expected: '1', observed: String(periodTwoCycles.length), holds: periodTwoCycles.length === 1 },
    { hypothesisId: 'H-MAX-T', label: 'Max transient length', expected: '2', observed: String(maxTransientLength), holds: maxTransientLength === 2 },
    { hypothesisId: 'H-T-DIST', label: 'Transient distribution (0,1,2)', expected: expectedDist, observed: observedDist, holds: observedDist === expectedDist },
    { hypothesisId: 'H-AUTO-168', label: 'Automorphisms |GL(3,2)|', expected: '168', observed: String(automorphisms.length), holds: automorphisms.length === 168 },
    { hypothesisId: 'H-EQUIV', label: 'Equivariance A g(x) = g(A x)', expected: 'true', observed: String(exhaustiveViolations === 0 && equivarianceAll14BasisHolds), holds: exhaustiveViolations === 0 && equivarianceAll14BasisHolds },
  ];

  const obstructions: FanoHeawoodObstructionWitness[] = [];
  for (const h of hypotheses) {
    if (!h.holds) {
      obstructions.push({
        witnessCode: h.hypothesisId === 'H-EQUIV' ? 'EQUIVARIANCE_VIOLATION' : 'HYPOTHESIS_MISMATCH',
        detail: `Hypothesis ${h.hypothesisId} (${h.label}) mismatched: expected ${h.expected}, observed ${h.observed}.`,
      });
    }
  }

  const analysis: FanoHeawoodFullAnalysis = {
    structure,
    matrixB,
    matrixA,
    matrixA2,
    matrixA4,
    rowMasksA,
    nextStateTable,
    inDegreeTable,
    transientTable,
    isRecurrentTable,
    orbitIdTable,
    orbitSizes,
    automorphisms,
    matrices,
    dynamics,
    symmetry,
    hypotheses,
    allHypothesesHold: obstructions.length === 0,
    obstructions,
  };
  cachedAnalysis = analysis;
  return analysis;
}

export function getPredecessors(
  analysis: FanoHeawoodFullAnalysis,
  targetState: number
): number[] {
  const target = targetState & 0x3fff;
  if (analysis.inDegreeTable[target] === 0) return [];
  const preds: number[] = [];
  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    if (analysis.nextStateTable[x] === target) preds.push(x);
  }
  return preds;
}

export function inspectState(
  analysis: FanoHeawoodFullAnalysis,
  state: number
): StateInspectionRecord {
  const x = state & 0x3fff;
  const nextState = analysis.nextStateTable[x];
  const nextNextState = analysis.nextStateTable[nextState];
  const v0 = hammingDistance14(x, nextState);
  const v1 = hammingDistance14(nextState, nextNextState);
  const orbitId = analysis.orbitIdTable[x];
  const orbitSize = analysis.orbitSizes[orbitId];

  const trajectory: number[] = [x];
  const seen = new Set<number>([x]);
  let curr = x;
  for (let step = 0; step < 8; step += 1) {
    curr = analysis.nextStateTable[curr];
    trajectory.push(curr);
    if (seen.has(curr)) break;
    seen.add(curr);
  }

  return {
    state: x,
    bits: stateToBits14(x),
    pointWeight: popcount14(x & 0x7f),
    lineWeight: popcount14((x >>> 7) & 0x7f),
    totalWeight: popcount14(x),
    nextState,
    predecessorCount: analysis.inDegreeTable[x],
    isGardenOfEden: analysis.inDegreeTable[x] === 0,
    isFixedPoint: nextState === x,
    isRecurrent: analysis.isRecurrentTable[x] === 1,
    transientLength: analysis.transientTable[x],
    discreteVelocity: v0,
    discreteAcceleration: v1 - v0,
    orbitId,
    orbitSize,
    stabilizerSize: orbitSize > 0 ? analysis.automorphisms.length / orbitSize : 0,
    trajectory,
  };
}

/**
 * Deterministic forward reachability & path certificate under x(t+1) = A x(t).
 * Produces an explicit NO_PATH_OBSTRUCTION witness if unreachable.
 */
export function findForwardPathCertificate(
  analysis: FanoHeawoodFullAnalysis,
  sourceState: number,
  targetState: number,
  maxSteps = 16
): PathCertificate {
  const src = sourceState & 0x3fff;
  const dst = targetState & 0x3fff;
  const path: number[] = [src];
  const seen = new Set<number>([src]);
  let curr = src;

  for (let s = 0; s < maxSteps; s += 1) {
    if (curr === dst) {
      const velocities: number[] = [];
      for (let i = 0; i < path.length - 1; i += 1) {
        velocities.push(hammingDistance14(path[i], path[i + 1]));
      }
      const accelerations: number[] = [];
      for (let i = 0; i < velocities.length - 1; i += 1) {
        accelerations.push(velocities[i + 1] - velocities[i]);
      }
      return {
        reachable: true,
        sourceState: src,
        targetState: dst,
        steps: path.length - 1,
        path,
        velocities,
        accelerations,
        certificateKind: 'DETERMINISTIC_FORWARD_PATH',
      };
    }
    const nxt = analysis.nextStateTable[curr];
    path.push(nxt);
    curr = nxt;
    if (seen.has(curr) && curr !== dst) {
      break;
    }
    seen.add(curr);
  }

  return {
    reachable: false,
    sourceState: src,
    targetState: dst,
    steps: -1,
    path,
    velocities: [],
    accelerations: [],
    certificateKind: 'NO_PATH_OBSTRUCTION',
    obstructionReason:
      analysis.inDegreeTable[dst] === 0
        ? `Target state ${dst} (${stateToBits14(dst)}) is a Garden-of-Eden state (in-degree 0) and has no deterministic predecessors.`
        : `Deterministic orbit from ${src} (${stateToBits14(src)}) entered cycle without visiting target ${dst} (${stateToBits14(dst)}).`,
  };
}

export function getStateOrbitMembers(
  analysis: FanoHeawoodFullAnalysis,
  state: number
): number[] {
  const x = state & 0x3fff;
  const members = new Set<number>();
  for (const auto of analysis.automorphisms) {
    members.add(applyAutomorphism14(x, auto));
  }
  return Array.from(members).sort((a, b) => a - b);
}

export async function buildFanoHeawoodEvidenceManifest(
  analysis: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis()
): Promise<FanoHeawoodEvidenceManifest> {
  const inputPayload = {
    field: 'GF(2)',
    dimension: 14,
    operator: 'A = [[0, B], [B^T, 0]]',
    sourcePin: FANO_SOURCE_PIN,
  };
  const inputDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict(inputPayload)
  );
  const transitionsDigestSha256 = await computeSha256Hex(
    Array.from(analysis.nextStateTable).join(',')
  );
  const orbitsDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict({
      orbitCount: analysis.symmetry.orbitCount,
      orbitIds: Array.from(analysis.orbitIdTable).join(','),
      orbitSizePairs: Object.entries(analysis.symmetry.orbitSizeHistogram)
        .map(([k, v]) => [Number(k), v] as [number, number])
        .sort((a, b) => a[0] - b[0]),
    })
  );
  const outputDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict({
      matrices: analysis.matrices,
      dynamicsExact: {
        stateCount: analysis.dynamics.stateCount,
        imageSize: analysis.dynamics.imageSize,
        kernelSize: analysis.dynamics.kernelSize,
        gardenOfEdenCount: analysis.dynamics.gardenOfEdenCount,
        recurrentStateCount: analysis.dynamics.recurrentStateCount,
        fixedPoints: analysis.dynamics.fixedPoints,
        periodTwoCycles: analysis.dynamics.periodTwoCycles,
        otherCycleLengths: analysis.dynamics.otherCycleLengths,
        maxTransientLength: analysis.dynamics.maxTransientLength,
        transientPairs: Object.entries(analysis.dynamics.transientDistribution)
          .map(([k, v]) => [Number(k), v] as [number, number])
          .sort((a, b) => a[0] - b[0]),
        maxStepVelocityAllStates: analysis.dynamics.maxStepVelocityAllStates,
        meanStepVelocityNumerator: Math.round(
          analysis.dynamics.meanStepVelocityAllStates * analysis.dynamics.stateCount
        ),
        meanStepVelocityDenominator: analysis.dynamics.stateCount,
      },
      symmetryExact: {
        automorphismCount: analysis.symmetry.automorphismCount,
        equivarianceAll14BasisHolds: analysis.symmetry.equivarianceAll14BasisHolds,
        equivarianceAll16384Holds: analysis.symmetry.equivarianceAll16384Holds,
        equivarianceViolations: analysis.symmetry.equivarianceViolations,
        orbitCount: analysis.symmetry.orbitCount,
        minOrbitSize: analysis.symmetry.minOrbitSize,
        maxOrbitSize: analysis.symmetry.maxOrbitSize,
        orbitsAreDynamicalTrajectories: false,
      },
      transitionsDigestSha256,
      orbitsDigestSha256,
    })
  );

  return {
    schema: FANO_HEAWOOD_SCHEMA,
    instrumentId: 'instrument:fano-heawood-parity-automaton',
    implementationId: 'uor-fano-heawood-ts-ref/v1.0.0',
    sourcePin: FANO_SOURCE_PIN,
    origin: 'BROWSER_LOCAL_COMPUTATION',
    matrices: analysis.matrices,
    dynamics: analysis.dynamics,
    symmetry: analysis.symmetry,
    allHypothesesHold: analysis.allHypothesesHold,
    obstructionCount: analysis.obstructions.length,
    inputDigestSha256,
    transitionsDigestSha256,
    orbitsDigestSha256,
    outputDigestSha256,
  };
}

/**
 * WP5 — Typed mathematical interoperability chain reusing existing
 * MathematicalObjectDescriptor schema without creating redundant protocols:
 *   Fano geometry -> incidence graph -> binary vector space ->
 *   parity transformation -> dynamical analysis -> evidence journal.
 */
export function buildFanoHeawoodInteropChain(): readonly MathematicalObjectDescriptor[] {
  return [
    FANO_PLANE_OBJECT_DESCRIPTOR,
    {
      schema: MATH_OBJECT_SCHEMA,
      objectId: 'math:graph:heawood-incidence-14',
      kind: 'GRAPH',
      name: 'Heawood Bipartite Incidence Graph (14 vertices, 21 edges)',
      domain: 'V = P (7) ⊔ L (7), E = {(p, l) : B[p,l] = 1}',
      representation: '14x14 symmetric binary adjacency matrix A = [[0, B], [B^T, 0]]',
      arithmeticMode: 'EXACT_FINITE_FIELD',
      admissibilityRules: ['Bipartite 3-regular', 'Girth 6', 'Derived from PG(2,2)'],
      supportedOperations: ['adjacency_lookup', 'girth_check', 'automorphism_action'],
      structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
      metadata: { vertices: 14, edges: 21, girth: 6, sourcePin: FANO_SOURCE_PIN },
    },
    {
      schema: MATH_OBJECT_SCHEMA,
      objectId: 'math:vec:gf2-14',
      kind: 'VECTOR_SPACE',
      name: 'Binary State Vector Space GF(2)^14',
      domain: 'GF(2)^14 (16,384 exact states)',
      representation: '14-bit unsigned integer encoding bits 0..6 (points) and 7..13 (lines)',
      arithmeticMode: 'EXACT_FINITE_FIELD',
      admissibilityRules: ['State in [0, 16383]', 'Exact mod-2 vector addition (XOR)'],
      supportedOperations: ['xor_add', 'hamming_weight', 'hamming_distance', 'orbit_lookup'],
      structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
      metadata: { dimension: 14, cardinality: 16384 },
    },
    {
      schema: MATH_OBJECT_SCHEMA,
      objectId: 'math:transform:heawood-parity-a',
      kind: 'TRANSFORMATION',
      name: 'Heawood Linear Parity Operator x(t+1) = A x(t)',
      domain: 'GF(2)^14 -> GF(2)^14',
      representation: '14 row bitmasks over GF(2) evaluated by XOR parity',
      arithmeticMode: 'EXACT_FINITE_FIELD',
      admissibilityRules: ['Deterministic linear map over GF(2)', 'Equivariant under Aut(PG(2,2))'],
      supportedOperations: ['step_forward', 'enumerate_predecessors', 'verify_matrix_powers'],
      structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
      metadata: { rankA: 8, rankA2: 2, a4EqualsA2: true },
    },
    {
      schema: MATH_OBJECT_SCHEMA,
      objectId: 'math:state:heawood-functional-graph',
      kind: 'STATE_SPACE',
      name: 'Exhaustive Fano-Heawood Functional Transition Graph & Orbits',
      domain: '16,384 vertices, directed edges x -> A x',
      representation: 'Uint16Array transition table + orbit partition under GL(3,2)',
      arithmeticMode: 'EXACT_INTEGER',
      admissibilityRules: ['All 16,384 states enumerated', 'Orbits kept distinct from trajectories'],
      supportedOperations: ['transient_distribution', 'cycle_detection', 'path_certificate', 'orbit_decomposition'],
      structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
      metadata: { states: 16384, orbitsCheckedUnderOrder: 168 },
    },
  ];
}
