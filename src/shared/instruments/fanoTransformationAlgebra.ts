import {
  canonicalJsonStringifyStrict,
  computeSha256Hex,
} from '../contracts/evidenceProtocol.ts';
import {
  type Automorphism14,
  type BinaryMatrix,
  buildRowMasksA,
  FANO_HEAWOOD_DIM,
  FANO_HEAWOOD_STATE_COUNT,
  type FanoHeawoodFullAnalysis,
  popcount14,
  rankGf2,
  runFanoHeawoodFullAnalysis,
} from './fanoHeawoodAutomaton.ts';

/**
 * WP4 — Bounded GF(2)^14 Transformation Algebra & Operator Monoid Instrument
 *
 * Implements exact GF(2) linear and affine operators derived from PG(2,2):
 *   - I (Identity)
 *   - A (Heawood bipartite adjacency parity operator)
 *   - A+I (Parity + self-state operator over GF(2))
 *   - A^2 (Two-step parity operator)
 *   - g_inv (Incidence-preserving order-2 automorphism from GL(3,2))
 *   - g_cyc (Incidence-preserving order-7 automorphism from GL(3,2))
 *   - P_pts (Orthogonal projection onto point subspace bits 0..6)
 *   - P_lines (Orthogonal projection onto line subspace bits 7..13)
 *   - T_p0 (Explicit affine binary translation x -> x XOR e_0)
 *   - T_all (Explicit affine binary translation x -> x XOR 0x3fff)
 *
 * Also constructs and investigates the generated linear operator monoid for
 * precisely defined finite generator sets under explicit resource bounds,
 * preserving incomplete/truncated enumeration results honestly.
 */

export const FANO_TRANSFORM_ALGEBRA_SCHEMA = 'uor.foundry.fano-transform-algebra.v1' as const;

export type TransformId =
  | 'I'
  | 'A'
  | 'A_PLUS_I'
  | 'A2'
  | 'G_ORDER2'
  | 'G_ORDER7'
  | 'P_PTS'
  | 'P_LINES'
  | 'T_P0'
  | 'T_ALL';

export interface LinearOperator14 {
  /** 14 row masks encoded as uint16 bitfields (bit c in rowMasks[r] iff M[r][c] == 1). */
  readonly rowMasks: Uint16Array;
  /** Affine translation mask applied after linear part: y = M*x XOR translationMask. */
  readonly translationMask: number;
}

export interface TransformationAnalysisRecord {
  readonly id: TransformId;
  readonly label: string;
  readonly category: 'LINEAR' | 'SYMMETRY' | 'PROJECTION' | 'TRANSLATION';
  readonly formula: string;
  readonly isAffine: boolean;
  readonly translationMask: number;
  readonly linearRank: number;
  readonly kernelSize: number;
  readonly imageSize: number;
  readonly invertible: boolean;
  readonly fixedPointCount: number;
  readonly periodTwoCycleCount: number;
  readonly distinctCycleLengths: readonly number[];
  readonly maxTransientLength: number;
  readonly preservesTotalWeight: boolean;
  readonly preservesPointLineWeights: boolean;
  readonly commutesWithA: boolean;
  readonly equivariantUnderGL32: boolean;
  readonly isLossless: boolean;
  readonly nextStateTable: Uint16Array;
}

export interface MonoidElementSummary {
  readonly index: number;
  readonly word: string;
  readonly depth: number;
  readonly rank: number;
  readonly key: string;
}

export interface OperatorMonoidReport {
  readonly generatorIds: readonly TransformId[];
  readonly maxElements: number;
  readonly maxDepth: number;
  readonly complete: boolean;
  readonly truncated: boolean;
  readonly truncationReason?: string;
  readonly elementCount: number;
  readonly rankDistributionPairs: readonly (readonly [number, number])[];
  readonly invertibleCount: number;
  readonly idempotentCount: number;
  readonly zeroElementPresent: boolean;
  readonly sampleElements: readonly MonoidElementSummary[];
  readonly monoidDigestSha256: string;
}

export interface TransformationAlgebraSummary {
  readonly schema: typeof FANO_TRANSFORM_ALGEBRA_SCHEMA;
  readonly transforms: readonly TransformationAnalysisRecord[];
  readonly monoidA: OperatorMonoidReport;
  readonly monoidCore: OperatorMonoidReport;
}

export function rowMasksToMatrix(rowMasks: Uint16Array): BinaryMatrix {
  const mat: (0 | 1)[][] = [];
  for (let r = 0; r < FANO_HEAWOOD_DIM; r += 1) {
    const row: (0 | 1)[] = [];
    const mask = rowMasks[r];
    for (let c = 0; c < FANO_HEAWOOD_DIM; c += 1) {
      row.push(((mask >>> c) & 1) as 0 | 1);
    }
    mat.push(row);
  }
  return mat;
}

export function identityRowMasks14(): Uint16Array {
  const m = new Uint16Array(FANO_HEAWOOD_DIM);
  for (let i = 0; i < FANO_HEAWOOD_DIM; i += 1) m[i] = 1 << i;
  return m;
}

export function addRowMasksGf2(a: Uint16Array, b: Uint16Array): Uint16Array {
  const out = new Uint16Array(FANO_HEAWOOD_DIM);
  for (let i = 0; i < FANO_HEAWOOD_DIM; i += 1) out[i] = a[i] ^ b[i];
  return out;
}

export function mulRowMasksGf2(left: Uint16Array, right: Uint16Array): Uint16Array {
  const out = new Uint16Array(FANO_HEAWOOD_DIM);
  for (let r = 0; r < FANO_HEAWOOD_DIM; r += 1) {
    const lr = left[r];
    let acc = 0;
    for (let k = 0; k < FANO_HEAWOOD_DIM; k += 1) {
      if ((lr >>> k) & 1) acc ^= right[k];
    }
    out[r] = acc;
  }
  return out;
}

export function equalRowMasks(a: Uint16Array, b: Uint16Array): boolean {
  for (let i = 0; i < FANO_HEAWOOD_DIM; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function rowMasksKey(m: Uint16Array): string {
  return Array.from(m).join(',');
}

export function automorphismToRowMasks(auto: Automorphism14): Uint16Array {
  // coordPerm[i] receives old bit i => row coordPerm[i] has bit i set
  const m = new Uint16Array(FANO_HEAWOOD_DIM);
  for (let i = 0; i < FANO_HEAWOOD_DIM; i += 1) {
    m[auto.coordPerm[i]] = 1 << i;
  }
  return m;
}

export function projectionRowMasks(bitMask: number): Uint16Array {
  const m = new Uint16Array(FANO_HEAWOOD_DIM);
  for (let i = 0; i < FANO_HEAWOOD_DIM; i += 1) {
    if ((bitMask >>> i) & 1) m[i] = 1 << i;
  }
  return m;
}

export function applyLinearOp14(state: number, op: LinearOperator14): number {
  const x = state & 0x3fff;
  let out = 0;
  for (let r = 0; r < FANO_HEAWOOD_DIM; r += 1) {
    if ((popcount14(x & op.rowMasks[r]) & 1) === 1) {
      out |= 1 << r;
    }
  }
  return (out ^ op.translationMask) & 0x3fff;
}

function findAutomorphismOfOrder(
  automorphisms: readonly Automorphism14[],
  targetOrder: number
): Automorphism14 {
  for (const auto of automorphisms) {
    if (auto.index === 0) continue;
    let curr = Array.from({ length: 14 }, (_, i) => i);
    let order = 0;
    for (let k = 1; k <= targetOrder + 1; k += 1) {
      curr = curr.map((v) => auto.coordPerm[v]);
      if (curr.every((v, i) => v === i)) {
        order = k;
        break;
      }
    }
    if (order === targetOrder) return auto;
  }
  return automorphisms[1] ?? automorphisms[0];
}

function analyzeSingleTransform(
  id: TransformId,
  label: string,
  category: TransformationAnalysisRecord['category'],
  formula: string,
  op: LinearOperator14,
  base: FanoHeawoodFullAnalysis,
  autoMasks: readonly Uint16Array[]
): TransformationAnalysisRecord {
  const mat = rowMasksToMatrix(op.rowMasks);
  const linearRank = rankGf2(mat);
  const nextStateTable = new Uint16Array(FANO_HEAWOOD_STATE_COUNT);
  const inDegree = new Uint16Array(FANO_HEAWOOD_STATE_COUNT);

  let preservesTotalWeight = true;
  let preservesPointLineWeights = true;
  let fixedPointCount = 0;
  let commutesWithA = true;

  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    const nx = applyLinearOp14(x, op);
    nextStateTable[x] = nx;
    inDegree[nx] += 1;
    if (nx === x) fixedPointCount += 1;
    if (preservesTotalWeight && popcount14(x) !== popcount14(nx)) {
      preservesTotalWeight = false;
    }
    if (
      preservesPointLineWeights &&
      (popcount14(x & 0x7f) !== popcount14(nx & 0x7f) ||
        popcount14((x >>> 7) & 0x7f) !== popcount14((nx >>> 7) & 0x7f))
    ) {
      preservesPointLineWeights = false;
    }
  }

  // Exact commutativity with A across all 16,384 states
  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    const ax = base.nextStateTable[x];
    if (nextStateTable[ax] !== base.nextStateTable[nextStateTable[x]]) {
      commutesWithA = false;
      break;
    }
  }

  // Exact GL(3,2) equivariance check (basis + translation mask invariance)
  let equivariantUnderGL32 = true;
  for (const gm of autoMasks) {
    // Linear part commutes iff M * G == G * M
    const mg = mulRowMasksGf2(op.rowMasks, gm);
    const gmMul = mulRowMasksGf2(gm, op.rowMasks);
    if (!equalRowMasks(mg, gmMul)) {
      equivariantUnderGL32 = false;
      break;
    }
    // Affine part commutes iff G(t) == t
    if (op.translationMask !== 0) {
      const gt = applyLinearOp14(op.translationMask, { rowMasks: gm, translationMask: 0 });
      if (gt !== op.translationMask) {
        equivariantUnderGL32 = false;
        break;
      }
    }
  }

  let imageSize = 0;
  let kernelSize = 0;
  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    if (inDegree[x] > 0) imageSize += 1;
    if (nextStateTable[x] === op.translationMask) kernelSize += 1;
  }

  // Exact cycle & transient analysis
  const visited = new Uint8Array(FANO_HEAWOOD_STATE_COUNT);
  const transient = new Uint8Array(FANO_HEAWOOD_STATE_COUNT);
  const cycleLengthSet = new Set<number>();
  let periodTwoCycleCount = 0;
  let maxTransientLength = 0;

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
      const cs = pos.get(curr)!;
      const cycle = path.slice(cs);
      cycleLengthSet.add(cycle.length);
      if (cycle.length === 2) periodTwoCycleCount += 1;
      for (const node of cycle) {
        transient[node] = 0;
        visited[node] = 2;
      }
      for (let i = cs - 1; i >= 0; i -= 1) {
        const node = path[i];
        const t = transient[nextStateTable[node]] + 1;
        transient[node] = t;
        if (t > maxTransientLength) maxTransientLength = t;
        visited[node] = 2;
      }
    } else {
      for (let i = path.length - 1; i >= 0; i -= 1) {
        const node = path[i];
        const t = transient[nextStateTable[node]] + 1;
        transient[node] = t;
        if (t > maxTransientLength) maxTransientLength = t;
        visited[node] = 2;
      }
    }
  }

  const invertible = linearRank === FANO_HEAWOOD_DIM && imageSize === FANO_HEAWOOD_STATE_COUNT;

  return {
    id,
    label,
    category,
    formula,
    isAffine: op.translationMask !== 0,
    translationMask: op.translationMask,
    linearRank,
    kernelSize,
    imageSize,
    invertible,
    fixedPointCount,
    periodTwoCycleCount,
    distinctCycleLengths: Array.from(cycleLengthSet).sort((a, b) => a - b),
    maxTransientLength,
    preservesTotalWeight,
    preservesPointLineWeights,
    commutesWithA,
    equivariantUnderGL32,
    isLossless: invertible,
    nextStateTable,
  };
}

/**
 * Enumerates the finite linear operator monoid generated by `generators`
 * using BFS with explicit element & depth caps. Never silently drops truncation.
 */
export async function enumerateOperatorMonoid(params: {
  generatorIds: readonly TransformId[];
  generatorMasks: readonly Uint16Array[];
  maxElements?: number;
  maxDepth?: number;
}): Promise<OperatorMonoidReport> {
  const maxElements = params.maxElements ?? 128;
  const maxDepth = params.maxDepth ?? 12;

  const idMasks = identityRowMasks14();
  const idKey = rowMasksKey(idMasks);
  const zeroKey = new Array(14).fill(0).join(',');

  const seen = new Map<string, { masks: Uint16Array; word: string; depth: number }>();
  seen.set(idKey, { masks: idMasks, word: 'I', depth: 0 });
  const queue: { masks: Uint16Array; word: string; depth: number }[] = [
    { masks: idMasks, word: 'I', depth: 0 },
  ];

  let truncated = false;
  let truncationReason: string | undefined;

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    if (curr.depth >= maxDepth) {
      truncated = true;
      truncationReason = `Reached maxDepth=${maxDepth} with ${seen.size} element(s) discovered.`;
      continue;
    }
    for (let gIdx = 0; gIdx < params.generatorIds.length; gIdx += 1) {
      const gId = params.generatorIds[gIdx];
      if (gId === 'I') continue;
      const prod = mulRowMasksGf2(params.generatorMasks[gIdx], curr.masks);
      const key = rowMasksKey(prod);
      if (!seen.has(key)) {
        if (seen.size >= maxElements) {
          truncated = true;
          truncationReason = `Reached maxElements=${maxElements} bound before monoid closure finished.`;
          break;
        }
        const word = curr.word === 'I' ? gId : `${gId}·${curr.word}`;
        const entry = { masks: prod, word, depth: curr.depth + 1 };
        seen.set(key, entry);
        queue.push(entry);
      }
    }
    if (seen.size >= maxElements && truncated) break;
  }

  // If queue exhausted cleanly before maxElements/maxDepth hit, closure is complete
  const complete = !truncated;

  const rankCounts = new Map<number, number>();
  let invertibleCount = 0;
  let idempotentCount = 0;
  const zeroElementPresent = seen.has(zeroKey);

  const entries = Array.from(seen.entries())
    .map(([key, val]) => ({ key, ...val }))
    .sort((a, b) => a.key.localeCompare(b.key));

  for (const el of entries) {
    const r = rankGf2(rowMasksToMatrix(el.masks));
    rankCounts.set(r, (rankCounts.get(r) ?? 0) + 1);
    if (r === FANO_HEAWOOD_DIM) invertibleCount += 1;
    const sq = mulRowMasksGf2(el.masks, el.masks);
    if (equalRowMasks(sq, el.masks)) idempotentCount += 1;
  }

  const rankDistributionPairs: [number, number][] = Array.from(rankCounts.entries()).sort(
    (a, b) => a[0] - b[0]
  );

  const sampleElements: MonoidElementSummary[] = entries.slice(0, 24).map((el, index) => ({
    index,
    word: el.word,
    depth: el.depth,
    rank: rankGf2(rowMasksToMatrix(el.masks)),
    key: el.key,
  }));

  const monoidDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict({
      generatorIds: params.generatorIds,
      complete,
      truncated,
      elementCount: entries.length,
      rankDistributionPairs,
      invertibleCount,
      idempotentCount,
      zeroElementPresent,
      keys: entries.map((e) => e.key),
    })
  );

  return {
    generatorIds: params.generatorIds,
    maxElements,
    maxDepth,
    complete,
    truncated,
    truncationReason,
    elementCount: entries.length,
    rankDistributionPairs,
    invertibleCount,
    idempotentCount,
    zeroElementPresent,
    sampleElements,
    monoidDigestSha256,
  };
}

export function getCanonicalTransformDefinitions(
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis()
): {
  id: TransformId;
  label: string;
  category: TransformationAnalysisRecord['category'];
  formula: string;
  op: LinearOperator14;
}[] {
  const matI = identityRowMasks14();
  const matA = buildRowMasksA(base.matrixA);
  const matAPlusI = addRowMasksGf2(matA, matI);
  const matA2 = mulRowMasksGf2(matA, matA);
  const g2 = findAutomorphismOfOrder(base.automorphisms, 2);
  const g7 = findAutomorphismOfOrder(base.automorphisms, 7);
  const matG2 = automorphismToRowMasks(g2);
  const matG7 = automorphismToRowMasks(g7);
  const matPPts = projectionRowMasks(0x007f);
  const matPLines = projectionRowMasks(0x3f80);

  return [
    { id: 'I', label: 'Identity (I)', category: 'LINEAR', formula: 'x ↦ I·x = x', op: { rowMasks: matI, translationMask: 0 } },
    { id: 'A', label: 'Heawood Parity (A)', category: 'LINEAR', formula: 'x ↦ A·x mod 2', op: { rowMasks: matA, translationMask: 0 } },
    { id: 'A_PLUS_I', label: 'Parity + Self (A + I)', category: 'LINEAR', formula: 'x ↦ (A + I)·x mod 2', op: { rowMasks: matAPlusI, translationMask: 0 } },
    { id: 'A2', label: 'Two-Step Parity (A²)', category: 'LINEAR', formula: 'x ↦ A²·x mod 2', op: { rowMasks: matA2, translationMask: 0 } },
    { id: 'G_ORDER2', label: `Symmetry g#${g2.index} (ord 2)`, category: 'SYMMETRY', formula: `x ↦ g#${g2.index}(x)`, op: { rowMasks: matG2, translationMask: 0 } },
    { id: 'G_ORDER7', label: `Symmetry g#${g7.index} (ord 7)`, category: 'SYMMETRY', formula: `x ↦ g#${g7.index}(x)`, op: { rowMasks: matG7, translationMask: 0 } },
    { id: 'P_PTS', label: 'Point Projection (P_pts)', category: 'PROJECTION', formula: 'x ↦ x & 0x007f', op: { rowMasks: matPPts, translationMask: 0 } },
    { id: 'P_LINES', label: 'Line Projection (P_lines)', category: 'PROJECTION', formula: 'x ↦ x & 0x3f80', op: { rowMasks: matPLines, translationMask: 0 } },
    { id: 'T_P0', label: 'Translate p0 (T_p0)', category: 'TRANSLATION', formula: 'x ↦ x ⊕ e₀', op: { rowMasks: matI, translationMask: 1 } },
    { id: 'T_ALL', label: 'Complement (T_all)', category: 'TRANSLATION', formula: 'x ↦ x ⊕ 0x3fff', op: { rowMasks: matI, translationMask: 0x3fff } },
  ];
}

let cachedAlgebra: TransformationAlgebraSummary | null = null;

export async function runTransformationAlgebraAnalysis(
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis(),
  forceRecompute = false
): Promise<TransformationAlgebraSummary> {
  if (cachedAlgebra && !forceRecompute) return cachedAlgebra;

  const defs = getCanonicalTransformDefinitions(base);
  const autoMasks = base.automorphisms.map((a) => automorphismToRowMasks(a));
  const transforms = defs.map((d) =>
    analyzeSingleTransform(d.id, d.label, d.category, d.formula, d.op, base, autoMasks)
  );

  const byId = new Map(defs.map((d) => [d.id, d.op.rowMasks]));

  // Exact monoid generated by {A} (closed at 4 elements: {I, A, A^2, A^3})
  const monoidA = await enumerateOperatorMonoid({
    generatorIds: ['A'],
    generatorMasks: [byId.get('A')!],
    maxElements: 64,
    maxDepth: 12,
  });

  // Bounded monoid generated by {A, A+I, P_pts, P_lines} (explicitly capped at 128 elements, depth 8)
  const monoidCore = await enumerateOperatorMonoid({
    generatorIds: ['A', 'A_PLUS_I', 'P_PTS', 'P_LINES'],
    generatorMasks: ['A', 'A_PLUS_I', 'P_PTS', 'P_LINES'].map((id) => byId.get(id as TransformId)!),
    maxElements: 128,
    maxDepth: 8,
  });

  const summary: TransformationAlgebraSummary = {
    schema: FANO_TRANSFORM_ALGEBRA_SCHEMA,
    transforms,
    monoidA,
    monoidCore,
  };
  cachedAlgebra = summary;
  return summary;
}

/** Synchronous transform catalog analysis (for fast UI rendering without awaiting monoid hashes). */
export function buildTransformCatalogSync(
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis()
): TransformationAnalysisRecord[] {
  const defs = getCanonicalTransformDefinitions(base);
  const autoMasks = base.automorphisms.map((a) => automorphismToRowMasks(a));
  return defs.map((d) =>
    analyzeSingleTransform(d.id, d.label, d.category, d.formula, d.op, base, autoMasks)
  );
}
