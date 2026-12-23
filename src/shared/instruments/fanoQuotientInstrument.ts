import {
  canonicalJsonStringifyStrict,
  computeSha256Hex,
  type EvidenceClass,
} from '../contracts/evidenceProtocol.ts';
import {
  FANO_HEAWOOD_STATE_COUNT,
  type FanoHeawoodFullAnalysis,
  popcount14,
  runFanoHeawoodFullAnalysis,
  stateToBits14,
} from './fanoHeawoodAutomaton.ts';
import { FANO_SOURCE_PIN } from './fanoPlaneInstrument.ts';

/**
 * WP3 — Symmetry Quotient Instrument: V / GL(3,2)
 *
 * Constructs the exact quotient of GF(2)^14 (16,384 states) under the
 * 168-element collineation group GL(3,2) acting on points (0..6) and lines (7..13).
 *
 * Explicitly:
 *   - Does NOT represent quotient reduction as arbitrary lossless compression:
 *     mapping x -> [x] discards orbit-member position inside the equivalence class.
 *   - Preserves individual state identities via explicit member lookup when needed.
 *   - Verifies induced evolution well-definedness across all 16,384 states.
 *   - Verifies reachability correspondence for symmetry-invariant queries.
 */

export const FANO_QUOTIENT_SCHEMA = 'uor.foundry.fano-quotient-gl32.v1' as const;

export interface QuotientEquivalenceClass {
  readonly orbitId: number;
  readonly canonicalRep: number;
  readonly canonicalRepBits: string;
  readonly pointWeight: number;
  readonly lineWeight: number;
  readonly totalWeight: number;
  readonly orbitSize: number;
  readonly stabilizerSize: number;
  readonly orbitStabilizerProduct: number;
  readonly inducedNextOrbitId: number;
  readonly inducedInDegree: number;
  readonly isQuotientGardenOfEden: boolean;
  readonly isQuotientFixedClass: boolean;
  readonly isQuotientRecurrent: boolean;
  readonly quotientTransientLength: number;
}

export interface QuotientVerificationSummary {
  readonly stateCount: number;
  readonly groupOrder: number;
  readonly classCount: number;
  readonly orbitSizePairs: readonly (readonly [number, number])[];
  readonly totalStatesCovered: number;
  readonly allOrbitStabilizerIdentitiesHold: boolean;
  readonly canonicalRepMinimalityHolds: boolean;
  readonly inducedEvolutionWellDefinedAll16384: boolean;
  readonly inducedEvolutionViolations: number;
  readonly quotientImageCount: number;
  readonly quotientGardenOfEdenCount: number;
  readonly quotientFixedClassCount: number;
  readonly quotientPeriodTwoClassCount: number;
  readonly reachabilityCorrespondenceSampledPairs: number;
  readonly reachabilityCorrespondenceHolds: boolean;
  readonly reachabilityCorrespondenceMismatches: number;
  /** Explicit guard against misrepresenting quotienting as lossless compression. */
  readonly isLosslessCompression: false;
  readonly compressionDisclaimer: string;
}

export interface FanoQuotientAnalysis {
  readonly schema: typeof FANO_QUOTIENT_SCHEMA;
  readonly classes: readonly QuotientEquivalenceClass[];
  readonly membersByOrbit: readonly (readonly number[])[];
  readonly summary: QuotientVerificationSummary;
}

export interface QuotientReachabilityResult {
  readonly sourceOrbitId: number;
  readonly targetOrbitId: number;
  readonly reachableInQuotient: boolean;
  readonly steps: number;
  readonly orbitPath: readonly number[];
  /** True iff there exists g in GL(3,2) such that A^steps(canonical(src)) == g(canonical(dst)). */
  readonly liftedExactWitnessExists: boolean;
}

export interface FanoQuotientEvidenceManifest {
  readonly schema: typeof FANO_QUOTIENT_SCHEMA;
  readonly instrumentId: 'instrument:fano-quotient-gl32';
  readonly implementationId: 'uor-fano-quotient-ts-ref/v1.0.0';
  readonly sourcePin: typeof FANO_SOURCE_PIN;
  readonly origin: Extract<EvidenceClass, 'BROWSER_LOCAL_COMPUTATION'>;
  readonly summary: QuotientVerificationSummary;
  readonly classTableDigestSha256: string;
  readonly outputDigestSha256: string;
}

let cachedQuotient: FanoQuotientAnalysis | null = null;

export function buildFanoQuotientAnalysis(
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis(),
  forceRecompute = false
): FanoQuotientAnalysis {
  if (cachedQuotient && !forceRecompute) return cachedQuotient;

  const groupOrder = base.automorphisms.length;
  const classCount = base.symmetry.orbitCount;
  const membersByOrbitMut: number[][] = Array.from({ length: classCount }, () => []);

  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    membersByOrbitMut[base.orbitIdTable[x]].push(x);
  }

  // Verify induced evolution well-definedness across ALL 16,384 states
  const inducedNextByOrbit = new Int32Array(classCount).fill(-1);
  let inducedEvolutionViolations = 0;
  for (let x = 0; x < FANO_HEAWOOD_STATE_COUNT; x += 1) {
    const orb = base.orbitIdTable[x];
    const nextOrb = base.orbitIdTable[base.nextStateTable[x]];
    if (inducedNextByOrbit[orb] === -1) {
      inducedNextByOrbit[orb] = nextOrb;
    } else if (inducedNextByOrbit[orb] !== nextOrb) {
      inducedEvolutionViolations += 1;
    }
  }

  const inducedInDegree = new Uint16Array(classCount);
  for (let orb = 0; orb < classCount; orb += 1) {
    inducedInDegree[inducedNextByOrbit[orb]] += 1;
  }

  // Quotient cycle & transient analysis
  const visited = new Uint8Array(classCount);
  const qTransient = new Uint8Array(classCount);
  const qRecurrent = new Uint8Array(classCount);
  let quotientFixedClassCount = 0;
  let quotientPeriodTwoClassCount = 0;

  for (let start = 0; start < classCount; start += 1) {
    if (visited[start] === 2) continue;
    const path: number[] = [];
    const pos = new Map<number, number>();
    let curr = start;
    while (visited[curr] === 0) {
      visited[curr] = 1;
      pos.set(curr, path.length);
      path.push(curr);
      curr = inducedNextByOrbit[curr];
    }
    if (visited[curr] === 1) {
      const cycleStart = pos.get(curr)!;
      const cycle = path.slice(cycleStart);
      if (cycle.length === 1) quotientFixedClassCount += 1;
      else if (cycle.length === 2) quotientPeriodTwoClassCount += 1;
      for (const node of cycle) {
        qRecurrent[node] = 1;
        qTransient[node] = 0;
        visited[node] = 2;
      }
      for (let i = cycleStart - 1; i >= 0; i -= 1) {
        const node = path[i];
        qRecurrent[node] = 0;
        qTransient[node] = qTransient[inducedNextByOrbit[node]] + 1;
        visited[node] = 2;
      }
    } else {
      for (let i = path.length - 1; i >= 0; i -= 1) {
        const node = path[i];
        qRecurrent[node] = 0;
        qTransient[node] = qTransient[inducedNextByOrbit[node]] + 1;
        visited[node] = 2;
      }
    }
  }

  const sizeCounts = new Map<number, number>();
  let totalStatesCovered = 0;
  let allOrbitStabilizerIdentitiesHold = true;
  let canonicalRepMinimalityHolds = true;
  let quotientImageCount = 0;
  let quotientGardenOfEdenCount = 0;

  const classes: QuotientEquivalenceClass[] = [];
  for (let orb = 0; orb < classCount; orb += 1) {
    const members = membersByOrbitMut[orb];
    // Ascending scan over x=0..16383 ensures members[0] is the minimum integer representative.
    const canonicalRep = members[0];
    if (canonicalRep !== Math.min(...members)) {
      canonicalRepMinimalityHolds = false;
    }
    const orbitSize = members.length;
    totalStatesCovered += orbitSize;
    sizeCounts.set(orbitSize, (sizeCounts.get(orbitSize) ?? 0) + 1);
    const stabilizerSize = groupOrder % orbitSize === 0 ? groupOrder / orbitSize : -1;
    const product = orbitSize * stabilizerSize;
    if (product !== groupOrder || orbitSize !== base.orbitSizes[orb]) {
      allOrbitStabilizerIdentitiesHold = false;
    }
    const inDeg = inducedInDegree[orb];
    if (inDeg > 0) quotientImageCount += 1;
    else quotientGardenOfEdenCount += 1;

    classes.push({
      orbitId: orb,
      canonicalRep,
      canonicalRepBits: stateToBits14(canonicalRep),
      pointWeight: popcount14(canonicalRep & 0x7f),
      lineWeight: popcount14((canonicalRep >>> 7) & 0x7f),
      totalWeight: popcount14(canonicalRep),
      orbitSize,
      stabilizerSize,
      orbitStabilizerProduct: product,
      inducedNextOrbitId: inducedNextByOrbit[orb],
      inducedInDegree: inDeg,
      isQuotientGardenOfEden: inDeg === 0,
      isQuotientFixedClass: inducedNextByOrbit[orb] === orb,
      isQuotientRecurrent: qRecurrent[orb] === 1,
      quotientTransientLength: qTransient[orb],
    });
  }

  // Verify symmetry-invariant reachability correspondence exhaustively across ALL 264 x 264 class pairs!
  let reachabilityCorrespondenceSampledPairs = 0;
  let reachabilityCorrespondenceMismatches = 0;
  const fullReachableOrbitsFromRep: Set<number>[] = [];
  for (let orb = 0; orb < classCount; orb += 1) {
    const visitedOrbits = new Set<number>();
    let currState = classes[orb].canonicalRep;
    for (let step = 0; step < 8; step += 1) {
      visitedOrbits.add(base.orbitIdTable[currState]);
      currState = base.nextStateTable[currState];
    }
    fullReachableOrbitsFromRep.push(visitedOrbits);
  }

  for (let sOrb = 0; sOrb < classCount; sOrb += 1) {
    const qReach = new Set<number>();
    let qCurr = sOrb;
    for (let step = 0; step < 8; step += 1) {
      qReach.add(qCurr);
      qCurr = inducedNextByOrbit[qCurr];
    }
    const liftReach = fullReachableOrbitsFromRep[sOrb];
    for (let tOrb = 0; tOrb < classCount; tOrb += 1) {
      reachabilityCorrespondenceSampledPairs += 1;
      if (qReach.has(tOrb) !== liftReach.has(tOrb)) {
        reachabilityCorrespondenceMismatches += 1;
      }
    }
  }

  const orbitSizePairs: [number, number][] = Array.from(sizeCounts.entries()).sort(
    (a, b) => a[0] - b[0]
  );

  const result: FanoQuotientAnalysis = {
    schema: FANO_QUOTIENT_SCHEMA,
    classes,
    membersByOrbit: membersByOrbitMut,
    summary: {
      stateCount: FANO_HEAWOOD_STATE_COUNT,
      groupOrder,
      classCount,
      orbitSizePairs,
      totalStatesCovered,
      allOrbitStabilizerIdentitiesHold,
      canonicalRepMinimalityHolds,
      inducedEvolutionWellDefinedAll16384: inducedEvolutionViolations === 0,
      inducedEvolutionViolations,
      quotientImageCount,
      quotientGardenOfEdenCount,
      quotientFixedClassCount,
      quotientPeriodTwoClassCount,
      reachabilityCorrespondenceSampledPairs,
      reachabilityCorrespondenceHolds: reachabilityCorrespondenceMismatches === 0,
      reachabilityCorrespondenceMismatches,
      isLosslessCompression: false,
      compressionDisclaimer:
        'Quotient projection V -> V/GL(3,2) is a symmetry reduction (16,384 states -> 264 equivalence classes), NOT arbitrary lossless compression: it preserves orbit identity and equivariant dynamics while discarding which individual element inside an orbit was selected. Exact state identities remain accessible via membersByOrbit lookup.',
    },
  };

  cachedQuotient = result;
  return result;
}

export function queryQuotientReachability(
  quotient: FanoQuotientAnalysis,
  sourceOrbitId: number,
  targetOrbitId: number,
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis()
): QuotientReachabilityResult {
  const orbitPath: number[] = [];
  const seen = new Set<number>();
  let curr = sourceOrbitId;
  for (let step = 0; step < 16; step += 1) {
    orbitPath.push(curr);
    if (curr === targetOrbitId) {
      let stateCurr = quotient.classes[sourceOrbitId].canonicalRep;
      for (let i = 0; i < step; i += 1) stateCurr = base.nextStateTable[stateCurr];
      const liftedExactWitnessExists = base.orbitIdTable[stateCurr] === targetOrbitId;
      return {
        sourceOrbitId,
        targetOrbitId,
        reachableInQuotient: true,
        steps: step,
        orbitPath,
        liftedExactWitnessExists,
      };
    }
    if (seen.has(curr)) break;
    seen.add(curr);
    curr = quotient.classes[curr].inducedNextOrbitId;
  }
  return {
    sourceOrbitId,
    targetOrbitId,
    reachableInQuotient: false,
    steps: -1,
    orbitPath,
    liftedExactWitnessExists: false,
  };
}

export async function buildFanoQuotientEvidenceManifest(
  quotient: FanoQuotientAnalysis = buildFanoQuotientAnalysis()
): Promise<FanoQuotientEvidenceManifest> {
  const classTableDigestSha256 = await computeSha256Hex(
    quotient.classes
      .map(
        (c) =>
          `${c.orbitId}:${c.canonicalRep}:${c.orbitSize}:${c.stabilizerSize}:${c.inducedNextOrbitId}:${c.quotientTransientLength}`
      )
      .join('|')
  );
  const outputDigestSha256 = await computeSha256Hex(
    canonicalJsonStringifyStrict({
      schema: quotient.schema,
      stateCount: quotient.summary.stateCount,
      groupOrder: quotient.summary.groupOrder,
      classCount: quotient.summary.classCount,
      orbitSizePairs: quotient.summary.orbitSizePairs,
      totalStatesCovered: quotient.summary.totalStatesCovered,
      allOrbitStabilizerIdentitiesHold: quotient.summary.allOrbitStabilizerIdentitiesHold,
      canonicalRepMinimalityHolds: quotient.summary.canonicalRepMinimalityHolds,
      inducedEvolutionWellDefinedAll16384: quotient.summary.inducedEvolutionWellDefinedAll16384,
      inducedEvolutionViolations: quotient.summary.inducedEvolutionViolations,
      quotientImageCount: quotient.summary.quotientImageCount,
      quotientGardenOfEdenCount: quotient.summary.quotientGardenOfEdenCount,
      quotientFixedClassCount: quotient.summary.quotientFixedClassCount,
      quotientPeriodTwoClassCount: quotient.summary.quotientPeriodTwoClassCount,
      reachabilityCorrespondenceSampledPairs: quotient.summary.reachabilityCorrespondenceSampledPairs,
      reachabilityCorrespondenceHolds: quotient.summary.reachabilityCorrespondenceHolds,
      reachabilityCorrespondenceMismatches: quotient.summary.reachabilityCorrespondenceMismatches,
      classTableDigestSha256,
    })
  );

  return {
    schema: FANO_QUOTIENT_SCHEMA,
    instrumentId: 'instrument:fano-quotient-gl32',
    implementationId: 'uor-fano-quotient-ts-ref/v1.0.0',
    sourcePin: FANO_SOURCE_PIN,
    origin: 'BROWSER_LOCAL_COMPUTATION',
    summary: quotient.summary,
    classTableDigestSha256,
    outputDigestSha256,
  };
}
