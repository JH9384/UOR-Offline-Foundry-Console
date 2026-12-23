import type { EcaRunResult } from '../instruments/elementaryCellularAutomaton.ts';

/**
 * Research Dynamics Descriptors (v1)
 *
 * Extends the Universal Experiment Protocol with explicitly defined,
 * coordinate-system-bearing descriptors for discrete state evolution.
 * Strictly distinguishes abstract research metrics from physical quantities.
 */

export const RESEARCH_DYNAMICS_SCHEMA = 'uor.foundry.research-dynamics.v1' as const;

export type QuantityClassification = 'ABSTRACT_RESEARCH_METRIC' | 'PHYSICAL_QUANTITY';

export interface DynamicsMetricDefinition {
  name: string;
  mathematicalDefinition: string;
  coordinateSystem: string;
  units: string;
  quantityKind: QuantityClassification;
}

export interface StateVectorDescriptor extends DynamicsMetricDefinition {
  dimension: number;
  sampleVectors: readonly (readonly number[])[];
}

export interface TransformationSequenceDescriptor extends DynamicsMetricDefinition {
  stepCount: number;
  operatorId: string;
  deterministic: boolean;
}

export interface DiscreteVelocityDescriptor extends DynamicsMetricDefinition {
  values: readonly number[];
  maxMagnitude: number;
}

export interface DiscreteAccelerationDescriptor extends DynamicsMetricDefinition {
  values: readonly number[];
}

export interface RotationOrientationDescriptor extends DynamicsMetricDefinition {
  reflectionParityPreserved: boolean;
  orientationClass: 'CHIRAL_ASYMMETRIC' | 'REFLECTION_SYMMETRIC' | 'UNDETERMINED';
}

export interface SymmetryOrbitDescriptor extends DynamicsMetricDefinition {
  spatialReflectionInvariant: boolean;
  orbitCycleDetected: boolean;
  transientLength?: number;
  periodLength?: number;
}

export interface ConvergenceDescriptor extends DynamicsMetricDefinition {
  status: 'FIXED_POINT' | 'PERIODIC_CYCLE' | 'NON_CONVERGENT_IN_HORIZON';
  observedWindow: number;
}

export interface InformationMeasureDescriptor extends DynamicsMetricDefinition {
  globalShannonBits: number;
  finalBigramEntropyBits: number;
  perStepEntropyBits: readonly number[];
}

export interface UncertaintyDescriptor extends DynamicsMetricDefinition {
  finiteHorizonTruncation: true;
  unmodeledParameters: readonly string[];
  note: string;
}

export interface CounterexampleObstructionRecord {
  obstructionId: string;
  claimRef: string;
  summary: string;
  witnessCoordinate: string;
  preservedInJournal: true;
}

export interface ResearchDynamicsDescriptor {
  schema: typeof RESEARCH_DYNAMICS_SCHEMA;
  descriptorId: string;
  stateVectors: StateVectorDescriptor;
  transformationSequence: TransformationSequenceDescriptor;
  discreteVelocity: DiscreteVelocityDescriptor;
  discreteAcceleration: DiscreteAccelerationDescriptor;
  rotationAndOrientation: RotationOrientationDescriptor;
  symmetryAndOrbits: SymmetryOrbitDescriptor;
  convergence: ConvergenceDescriptor;
  informationMeasures: InformationMeasureDescriptor;
  uncertainty: UncertaintyDescriptor;
  counterexamplesAndObstructions: readonly CounterexampleObstructionRecord[];
}

export function validateResearchDynamicsDescriptor(
  descriptor: ResearchDynamicsDescriptor
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (descriptor.schema !== RESEARCH_DYNAMICS_SCHEMA) {
    errors.push(`Expected schema "${RESEARCH_DYNAMICS_SCHEMA}".`);
  }

  const sections: Array<[string, DynamicsMetricDefinition]> = [
    ['stateVectors', descriptor.stateVectors],
    ['transformationSequence', descriptor.transformationSequence],
    ['discreteVelocity', descriptor.discreteVelocity],
    ['discreteAcceleration', descriptor.discreteAcceleration],
    ['rotationAndOrientation', descriptor.rotationAndOrientation],
    ['symmetryAndOrbits', descriptor.symmetryAndOrbits],
    ['convergence', descriptor.convergence],
    ['informationMeasures', descriptor.informationMeasures],
    ['uncertainty', descriptor.uncertainty],
  ];

  for (const [label, sec] of sections) {
    if (!sec.mathematicalDefinition || !sec.mathematicalDefinition.trim()) {
      errors.push(`${label} requires an explicit mathematicalDefinition.`);
    }
    if (!sec.coordinateSystem || !sec.coordinateSystem.trim()) {
      errors.push(`${label} requires an explicit coordinateSystem.`);
    }
    if (!sec.units || !sec.units.trim()) {
      errors.push(`${label} requires explicit units.`);
    }
    if (
      sec.quantityKind !== 'ABSTRACT_RESEARCH_METRIC' &&
      sec.quantityKind !== 'PHYSICAL_QUANTITY'
    ) {
      errors.push(`${label} has invalid quantityKind "${String(sec.quantityKind)}".`);
    }
  }

  return { valid: errors.length === 0, errors };
}

function reverseBits(row: string): string {
  return row.split('').reverse().join('');
}

export function computeEcaDynamicsDescriptor(
  result: EcaRunResult
): ResearchDynamicsDescriptor {
  const { config, history, densities, transitions, entropy } = result;
  const velocities = transitions.hammingDeltaPerStep;
  const accelerations: number[] = [];
  for (let i = 1; i < densities.length - 1; i += 1) {
    const a = Number((densities[i + 1] - 2 * densities[i] + densities[i - 1]).toFixed(10));
    accelerations.push(Object.is(a, -0) ? 0 : a);
  }

  // Orbit / period detection across exact bitstrings
  const seenAt = new Map<string, number>();
  let transientLength: number | undefined;
  let periodLength: number | undefined;
  for (let t = 0; t < history.length; t += 1) {
    const prev = seenAt.get(history[t]);
    if (prev !== undefined) {
      transientLength = prev;
      periodLength = t - prev;
      break;
    }
    seenAt.set(history[t], t);
  }

  // Spatial reflection symmetry invariance across complete trajectory
  const reflectionInvariant = history.every((row) => row === reverseBits(row));

  // Sample state vectors (first, middle, final) encoded as 0/1 numeric tuples
  const sampleIndices = Array.from(
    new Set([0, Math.floor((history.length - 1) / 2), history.length - 1])
  );
  const sampleVectors = sampleIndices.map((idx) =>
    history[idx].split('').map((c) => (c === '1' ? 1 : 0))
  );

  // Detect conservation-of-weight obstruction (useful diagnostic for rules like 30 vs 184)
  const initialWeight = result.activeCounts[0];
  const firstWeightDrift = result.activeCounts.findIndex((c) => c !== initialWeight);
  const obstructions: CounterexampleObstructionRecord[] = [];
  if (firstWeightDrift !== -1) {
    obstructions.push({
      obstructionId: `obs-weight-drift-r${config.rule}-t${firstWeightDrift}`,
      claimRef: 'math:inv:particle-count',
      summary: `Active cell count drifted from ${initialWeight} to ${result.activeCounts[firstWeightDrift]} at generation t=${firstWeightDrift}.`,
      witnessCoordinate: `rule=${config.rule}, t=${firstWeightDrift}`,
      preservedInJournal: true,
    });
  }

  const convergenceStatus: ConvergenceDescriptor['status'] =
    periodLength === 1
      ? 'FIXED_POINT'
      : periodLength !== undefined && periodLength > 1
        ? 'PERIODIC_CYCLE'
        : 'NON_CONVERGENT_IN_HORIZON';

  return {
    schema: RESEARCH_DYNAMICS_SCHEMA,
    descriptorId: `dyn-eca-r${config.rule}-w${config.width}-g${config.generations}-${config.boundary.toLowerCase()}`,
    stateVectors: {
      name: 'Binary Lattice State Vectors',
      mathematicalDefinition: 's_t in {0, 1}^w indexed by spatial coordinate x in [0, w-1]',
      coordinateSystem: `1D discrete lattice (${config.boundary}), origin x=0`,
      units: 'binary state (dimensionless abstract metric)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      dimension: config.width,
      sampleVectors,
    },
    transformationSequence: {
      name: 'Synchronous ECA Rule Operator',
      mathematicalDefinition: `T_${config.rule}(s_t)[x] = bit((${config.rule} >> (4*L + 2*C + R)) & 1)`,
      coordinateSystem: 'Discrete generation index t in [0, T]',
      units: 'operator step (dimensionless abstract metric)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      stepCount: config.generations,
      operatorId: `wolfram-rule-${config.rule}`,
      deterministic: true,
    },
    discreteVelocity: {
      name: 'Hamming Step Velocity',
      mathematicalDefinition: 'v(t) = d_H(s_{t+1}, s_t) = sum_x |s_{t+1}[x] - s_t[x]|',
      coordinateSystem: 'Discrete time step t -> t+1',
      units: 'cell flips / generation (abstract metric, NOT physical velocity m/s)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      values: velocities,
      maxMagnitude: velocities.length > 0 ? Math.max(...velocities) : 0,
    },
    discreteAcceleration: {
      name: 'Second Finite Difference of Density',
      mathematicalDefinition: 'a(t) = rho(t+1) - 2*rho(t) + rho(t-1)',
      coordinateSystem: 'Discrete generation index t in [1, T-1]',
      units: 'density / generation^2 (abstract metric, NOT physical acceleration m/s^2)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      values: accelerations,
    },
    rotationAndOrientation: {
      name: 'Lattice Spatial Reflection Orientation',
      mathematicalDefinition: 'sigma(s)[x] = s[w - 1 - x]; checks chirality across trajectory',
      coordinateSystem: `1D ordered lattice [0, ${config.width - 1}]`,
      units: 'binary parity class (dimensionless abstract metric)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      reflectionParityPreserved: reflectionInvariant,
      orientationClass: reflectionInvariant ? 'REFLECTION_SYMMETRIC' : 'CHIRAL_ASYMMETRIC',
    },
    symmetryAndOrbits: {
      name: 'Trajectory Orbit & Period Structure',
      mathematicalDefinition: 'Smallest (t0, p > 0) such that s_{t0 + p} = s_{t0} within horizon',
      coordinateSystem: 'Finite state space {0, 1}^w',
      units: 'generations (dimensionless abstract metric)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      spatialReflectionInvariant: reflectionInvariant,
      orbitCycleDetected: periodLength !== undefined,
      transientLength,
      periodLength,
    },
    convergence: {
      name: 'Finite-Horizon Convergence Classification',
      mathematicalDefinition: 'FIXED_POINT if p=1, PERIODIC_CYCLE if p>1, else NON_CONVERGENT_IN_HORIZON',
      coordinateSystem: `Horizon [0, ${config.generations}]`,
      units: 'categorical state (dimensionless abstract metric)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      status: convergenceStatus,
      observedWindow: history.length,
    },
    informationMeasures: {
      name: 'Binary Shannon & Bigram Entropy Trajectory',
      mathematicalDefinition: entropy.definition,
      coordinateSystem: 'Marginal cell frequencies across lattice & space-time matrix',
      units: entropy.units,
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      globalShannonBits: entropy.globalShannonBits,
      finalBigramEntropyBits: entropy.finalSpatialBigramEntropyBits,
      perStepEntropyBits: entropy.shannonBitsPerGeneration,
    },
    uncertainty: {
      name: 'Finite-Horizon Epistemic Uncertainty',
      mathematicalDefinition: 'Unobserved trajectory behavior for t > T or infinite-lattice limit w -> inf',
      coordinateSystem: 'Finite window truncation envelope',
      units: 'qualitative epistemic bound (dimensionless)',
      quantityKind: 'ABSTRACT_RESEARCH_METRIC',
      finiteHorizonTruncation: true,
      unmodeledParameters: ['infinite-lattice asymptotic limit', 'post-horizon orbit period'],
      note: 'Browser-local abstract simulation metrics carry zero physical-unit claims and zero external runtime qualification.',
    },
    counterexamplesAndObstructions: obstructions,
  };
}
