import {
  canonicalJsonStringify,
  computeSha256Hex,
} from '../contracts/evidenceProtocol.ts';

/**
 * Deterministic Elementary Cellular Automaton (ECA) Instrument — TypeScript Engine
 *
 * Qualification baseline implementing all 256 Wolfram elementary rules (0..255),
 * explicit initial configurations, FIXED_ZERO and PERIODIC boundaries, full
 * state histories, density & transition statistics, explicitly defined Shannon
 * entropy measures (base-2 bits), canonical serialization, and SHA-256 manifests.
 *
 * Epistemic boundary: executions performed inside the browser are strictly
 * classified as `BROWSER_LOCAL_COMPUTATION`, never qualified external execution.
 */

export const ECA_INSTRUMENT_SCHEMA = 'uor.foundry.instrument.eca.v1' as const;
export const ECA_TS_IMPLEMENTATION_ID = 'uor-eca-ts-ref/v1.0.0' as const;

export type EcaBoundaryCondition = 'FIXED_ZERO' | 'PERIODIC';

export interface EcaConfig {
  rule: number;
  width: number;
  generations: number;
  boundary: EcaBoundaryCondition;
  initialState: string; // exact binary string of length `width` containing only '0' and '1'
}

export interface EcaTransitionCounts {
  zeroToZero: number;
  zeroToOne: number;
  oneToZero: number;
  oneToOne: number;
  totalTransitions: number;
  hammingDeltaPerStep: readonly number[];
}

export interface EcaEntropyMeasures {
  /** Base-2 Shannon entropy of single-cell density per generation (0 when all 0 or all 1). */
  shannonBitsPerGeneration: readonly number[];
  /** Base-2 Shannon entropy over entire space-time matrix cell frequencies. */
  globalShannonBits: number;
  /** Base-2 Shannon entropy of adjacent 2-cell pairs (bigrams) across final generation. */
  finalSpatialBigramEntropyBits: number;
  definition: 'H1(p) = -p*log2(p) - (1-p)*log2(1-p); H2 = -sum(q_ij*log2(q_ij)) over 2-cell windows';
  units: 'bits (base-2, dimensionless abstract metric)';
}

export interface EcaRunResult {
  schema: typeof ECA_INSTRUMENT_SCHEMA;
  implementationId: string;
  origin: 'BROWSER_LOCAL_COMPUTATION' | 'PYTHON_REFERENCE_ENGINE';
  config: EcaConfig;
  history: readonly string[]; // length = generations + 1
  activeCounts: readonly number[];
  densities: readonly number[]; // rounded deterministically to 10 decimal places for cross-language parity
  transitions: EcaTransitionCounts;
  entropy: EcaEntropyMeasures;
}

export interface EcaEvidenceManifest {
  schema: 'uor.foundry.eca-evidence-manifest.v1';
  implementationId: string;
  origin: 'BROWSER_LOCAL_COMPUTATION' | 'PYTHON_REFERENCE_ENGINE';
  qualifiedExternalExecution: false;
  config: EcaConfig;
  inputDigestSha256: string;
  historyDigestSha256: string;
  outputDigestSha256: string;
  finalState: string;
  finalActiveCount: number;
  finalDensity: number;
  globalShannonBits: number;
}

export function roundDeterministic(value: number, decimals: number = 10): number {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function validateEcaConfig(config: EcaConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!Number.isInteger(config.rule) || config.rule < 0 || config.rule > 255) {
    errors.push(`Rule must be an integer in [0, 255], received ${String(config.rule)}.`);
  }
  if (!Number.isInteger(config.width) || config.width < 1 || config.width > 1024) {
    errors.push(`Width must be an integer in [1, 1024], received ${String(config.width)}.`);
  }
  if (!Number.isInteger(config.generations) || config.generations < 0 || config.generations > 2048) {
    errors.push(`Generations must be an integer in [0, 2048], received ${String(config.generations)}.`);
  }
  if (config.boundary !== 'FIXED_ZERO' && config.boundary !== 'PERIODIC') {
    errors.push(`Boundary must be "FIXED_ZERO" or "PERIODIC", received "${String(config.boundary)}".`);
  }
  if (typeof config.initialState !== 'string' || config.initialState.length !== config.width) {
    errors.push(
      `initialState length (${typeof config.initialState === 'string' ? config.initialState.length : 'invalid'}) must match width (${config.width}).`
    );
  } else if (!/^[01]+$/.test(config.initialState)) {
    errors.push('initialState must contain strictly binary characters "0" and "1".');
  }
  if (config.width * (config.generations + 1) > 262_144) {
    errors.push('Space-time envelope width * (generations + 1) exceeds 262,144 cell limit.');
  }
  return { valid: errors.length === 0, errors };
}

export function createCenteredImpulseState(width: number): string {
  if (!Number.isInteger(width) || width < 1) {
    throw new Error('Width must be a positive integer.');
  }
  const mid = Math.floor(width / 2);
  return '0'.repeat(mid) + '1' + '0'.repeat(width - mid - 1);
}

/** Deterministic seeded PRNG (mulberry32) for reproducible randomized test vectors. */
export function createSeededRandomState(width: number, seed: number): string {
  let state = seed >>> 0;
  let out = '';
  for (let i = 0; i < width; i += 1) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const bit = ((t ^ (t >>> 14)) >>> 0) & 1;
    out += bit === 1 ? '1' : '0';
  }
  return out;
}

function shannonBinaryBits(p: number): number {
  if (p <= 0 || p >= 1) return 0;
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

function spatialBigramEntropyBits(row: string, boundary: EcaBoundaryCondition): number {
  const counts: Record<string, number> = { '00': 0, '01': 0, '10': 0, '11': 0 };
  const n = row.length;
  const pairCount = boundary === 'PERIODIC' ? n : Math.max(0, n - 1);
  if (pairCount === 0) return 0;

  for (let i = 0; i < pairCount; i += 1) {
    const a = row[i];
    const b = row[(i + 1) % n];
    counts[a + b] += 1;
  }

  let h = 0;
  for (const key of ['00', '01', '10', '11'] as const) {
    const c = counts[key];
    if (c > 0) {
      const p = c / pairCount;
      h -= p * Math.log2(p);
    }
  }
  return h;
}

export function stepElementaryCa(
  row: string,
  rule: number,
  boundary: EcaBoundaryCondition
): string {
  const n = row.length;
  let next = '';
  for (let i = 0; i < n; i += 1) {
    const left =
      i === 0
        ? boundary === 'PERIODIC'
          ? row.charCodeAt(n - 1) - 48
          : 0
        : row.charCodeAt(i - 1) - 48;
    const center = row.charCodeAt(i) - 48;
    const right =
      i === n - 1
        ? boundary === 'PERIODIC'
          ? row.charCodeAt(0) - 48
          : 0
        : row.charCodeAt(i + 1) - 48;
    const pattern = (left << 2) | (center << 1) | right;
    const outBit = (rule >> pattern) & 1;
    next += outBit === 1 ? '1' : '0';
  }
  return next;
}

export function runElementaryCa(config: EcaConfig): EcaRunResult {
  const check = validateEcaConfig(config);
  if (!check.valid) {
    throw new Error(`Invalid ECA configuration: ${check.errors.join(' ')}`);
  }

  const history: string[] = [config.initialState];
  const activeCounts: number[] = [];
  const densities: number[] = [];
  const shannonBitsPerGeneration: number[] = [];
  const hammingDeltaPerStep: number[] = [];

  let zeroToZero = 0;
  let zeroToOne = 0;
  let oneToZero = 0;
  let oneToOne = 0;
  let totalOnes = 0;

  const recordStats = (row: string) => {
    let ones = 0;
    for (let i = 0; i < row.length; i += 1) {
      if (row.charCodeAt(i) === 49) ones += 1;
    }
    const p = ones / config.width;
    totalOnes += ones;
    activeCounts.push(ones);
    densities.push(roundDeterministic(p));
    shannonBitsPerGeneration.push(roundDeterministic(shannonBinaryBits(p)));
  };

  recordStats(config.initialState);

  let current = config.initialState;
  for (let g = 0; g < config.generations; g += 1) {
    const next = stepElementaryCa(current, config.rule, config.boundary);
    let delta = 0;
    for (let i = 0; i < config.width; i += 1) {
      const a = current.charCodeAt(i) - 48;
      const b = next.charCodeAt(i) - 48;
      if (a === 0 && b === 0) zeroToZero += 1;
      else if (a === 0 && b === 1) {
        zeroToOne += 1;
        delta += 1;
      } else if (a === 1 && b === 0) {
        oneToZero += 1;
        delta += 1;
      } else {
        oneToOne += 1;
      }
    }
    hammingDeltaPerStep.push(delta);
    history.push(next);
    recordStats(next);
    current = next;
  }

  const totalCells = config.width * (config.generations + 1);
  const globalP = totalOnes / totalCells;

  return {
    schema: ECA_INSTRUMENT_SCHEMA,
    implementationId: ECA_TS_IMPLEMENTATION_ID,
    origin: 'BROWSER_LOCAL_COMPUTATION',
    config: {
      rule: config.rule,
      width: config.width,
      generations: config.generations,
      boundary: config.boundary,
      initialState: config.initialState,
    },
    history,
    activeCounts,
    densities,
    transitions: {
      zeroToZero,
      zeroToOne,
      oneToZero,
      oneToOne,
      totalTransitions: config.width * config.generations,
      hammingDeltaPerStep,
    },
    entropy: {
      shannonBitsPerGeneration,
      globalShannonBits: roundDeterministic(shannonBinaryBits(globalP)),
      finalSpatialBigramEntropyBits: roundDeterministic(
        spatialBigramEntropyBits(current, config.boundary)
      ),
      definition:
        'H1(p) = -p*log2(p) - (1-p)*log2(1-p); H2 = -sum(q_ij*log2(q_ij)) over 2-cell windows',
      units: 'bits (base-2, dimensionless abstract metric)',
    },
  };
}

export async function buildEcaEvidenceManifest(
  result: EcaRunResult
): Promise<EcaEvidenceManifest> {
  const inputCanonical = canonicalJsonStringify(result.config);
  const historyCanonical = result.history.join('\n');
  const outputCanonical = canonicalJsonStringify({
    activeCounts: result.activeCounts,
    config: result.config,
    densities: result.densities,
    entropy: {
      definition: result.entropy.definition,
      finalSpatialBigramEntropyBits: result.entropy.finalSpatialBigramEntropyBits,
      globalShannonBits: result.entropy.globalShannonBits,
      shannonBitsPerGeneration: result.entropy.shannonBitsPerGeneration,
      units: result.entropy.units,
    },
    history: result.history,
    schema: result.schema,
    transitions: result.transitions,
  });

  const [inputDigestSha256, historyDigestSha256, outputDigestSha256] =
    await Promise.all([
      computeSha256Hex(inputCanonical),
      computeSha256Hex(historyCanonical),
      computeSha256Hex(outputCanonical),
    ]);

  const lastIdx = result.history.length - 1;
  return {
    schema: 'uor.foundry.eca-evidence-manifest.v1',
    implementationId: result.implementationId,
    origin: result.origin,
    qualifiedExternalExecution: false,
    config: result.config,
    inputDigestSha256,
    historyDigestSha256,
    outputDigestSha256,
    finalState: result.history[lastIdx],
    finalActiveCount: result.activeCounts[lastIdx],
    finalDensity: result.densities[lastIdx],
    globalShannonBits: result.entropy.globalShannonBits,
  };
}

export interface EcaCrossValidationComparison {
  reproduced: boolean;
  distinctImplementations: boolean;
  inputDigestMatched: boolean;
  historyDigestMatched: boolean;
  outputDigestMatched: boolean;
  reason: string;
}

export function compareEcaEngineManifests(
  primary: EcaEvidenceManifest,
  secondary: EcaEvidenceManifest
): EcaCrossValidationComparison {
  const distinctImplementations = primary.implementationId !== secondary.implementationId;
  const inputDigestMatched = primary.inputDigestSha256 === secondary.inputDigestSha256;
  const historyDigestMatched = primary.historyDigestSha256 === secondary.historyDigestSha256;
  const outputDigestMatched = primary.outputDigestSha256 === secondary.outputDigestSha256;

  if (!distinctImplementations) {
    return {
      reproduced: false,
      distinctImplementations,
      inputDigestMatched,
      historyDigestMatched,
      outputDigestMatched,
      reason: `Same implementationId ("${primary.implementationId}") does not constitute independent reproduction.`,
    };
  }
  if (!inputDigestMatched || !historyDigestMatched || !outputDigestMatched) {
    return {
      reproduced: false,
      distinctImplementations,
      inputDigestMatched,
      historyDigestMatched,
      outputDigestMatched,
      reason: 'Digest mismatch detected between independent engine manifests.',
    };
  }
  return {
    reproduced: true,
    distinctImplementations,
    inputDigestMatched,
    historyDigestMatched,
    outputDigestMatched,
    reason: `Cross-validated: "${primary.implementationId}" and "${secondary.implementationId}" matched input, history, and output SHA-256 digests identically.`,
  };
}
