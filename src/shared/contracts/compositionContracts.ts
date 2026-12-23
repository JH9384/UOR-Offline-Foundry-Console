import type { FoundryProviderRole } from './foundryProviders.ts';
import type { MathematicalObjectKind } from './mathematicalObjects.ts';
import type { EvidenceClass } from './evidenceProtocol.ts';

/**
 * Planning-Only Composition Contracts (v1)
 *
 * Allows registered computational instruments to declare compatible input/output
 * domains, invariants, dependencies, budgets, and evidence requirements.
 * Rejects incompatible compositions with explicit obstruction witnesses.
 * NEVER enables arbitrary workflow execution.
 */

export const COMPOSITION_PLAN_SCHEMA = 'uor.foundry.composition-plan.v1' as const;

export type InvariantEpistemicTier = 'DECLARED' | 'ASSUMED' | 'TESTED' | 'PROVED';

const INVARIANT_TIER_RANK: Record<InvariantEpistemicTier, number> = {
  DECLARED: 0,
  ASSUMED: 1,
  TESTED: 2,
  PROVED: 3,
};

export interface InstrumentPortDeclaration {
  portId: string;
  label: string;
  domainKind: MathematicalObjectKind | 'KNOWLEDGE_DOCUMENT' | 'EVIDENCE_MANIFEST';
  requiredInvariants: readonly string[];
  preservedInvariants: readonly string[];
  /** Explicit epistemic strength for each preserved invariant (defaults to DECLARED if omitted). */
  invariantTiers?: Readonly<Record<string, InvariantEpistemicTier>>;
  /** Minimum epistemic tier required for each input invariant (defaults to DECLARED if omitted). */
  requiredInvariantTiers?: Readonly<Record<string, InvariantEpistemicTier>>;
}

export interface ComposableInstrumentDeclaration {
  instrumentId: string;
  label: string;
  providerRole: FoundryProviderRole;
  capabilityId: string;
  inputs: readonly InstrumentPortDeclaration[];
  outputs: readonly InstrumentPortDeclaration[];
  dependencies: readonly string[];
  estimatedCellBudget: number;
  requiredEvidenceClass: EvidenceClass;
  availableInBrowserSandbox: boolean;
  executionEnabled: false;
}

export interface CompositionEdge {
  edgeId: string;
  fromInstrumentId: string;
  fromPortId: string;
  toInstrumentId: string;
  toPortId: string;
}

export interface CompositionBudgetEnvelope {
  maxCellBudget: number;
  maxStages: number;
  maxAllowedEvidenceTier: EvidenceClass;
}

export interface CompositionObstructionWitness {
  witnessCode:
    | 'UNKNOWN_INSTRUMENT'
    | 'UNKNOWN_PORT'
    | 'DOMAIN_MISMATCH'
    | 'INVARIANT_DROPPED'
    | 'INSUFFICIENT_INVARIANT_STRENGTH'
    | 'INVALID_TRANSFORMATION'
    | 'UNAUTHORIZED_EXECUTION'
    | 'DEPENDENCY_MISSING'
    | 'BUDGET_EXCEEDED'
    | 'EVIDENCE_REQUIREMENT_UNSATISFIED'
    | 'CYCLE_DETECTED'
    | 'KNOWLEDGE_TO_EXECUTION_FORBIDDEN';
  edgeId?: string;
  instrumentId?: string;
  detail: string;
}

export interface CompositionPlan {
  schema: typeof COMPOSITION_PLAN_SCHEMA;
  planId: string;
  title: string;
  instrumentIds: readonly string[];
  edges: readonly CompositionEdge[];
  budget: CompositionBudgetEnvelope;
  planningOnly: true;
  executionEnabled: false;
}

export interface CompositionValidationResult {
  valid: boolean;
  planningOnly: true;
  executionEnabled: false;
  totalEstimatedCellBudget: number;
  topologicalOrder: string[];
  obstructions: CompositionObstructionWitness[];
}

const EVIDENCE_RANK: Record<EvidenceClass, number> = {
  SIMULATION: 0,
  BROWSER_LOCAL_COMPUTATION: 1,
  LOCAL_EXECUTION: 2,
  INDEPENDENT_REPLAY: 3,
  FORMAL_PROOF: 4,
};

export const REGISTERED_COMPOSABLE_INSTRUMENTS: readonly ComposableInstrumentDeclaration[] = [
  {
    instrumentId: 'inst:eca-ts-ref',
    label: 'Elementary CA Reference Engine (TS)',
    providerRole: 'execution',
    capabilityId: 'instrument:eca-1d',
    inputs: [
      {
        portId: 'ca-spec',
        label: 'ECA Rule & Initial Lattice',
        domainKind: 'CELLULAR_AUTOMATON',
        requiredInvariants: [],
        preservedInvariants: ['deterministic_binary_state'],
      },
    ],
    outputs: [
      {
        portId: 'history',
        label: 'Binary State History',
        domainKind: 'STATE_SPACE',
        requiredInvariants: [],
        preservedInvariants: ['deterministic_binary_state', 'uniform_lattice_width'],
      },
    ],
    dependencies: [],
    estimatedCellBudget: 8192,
    requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
    availableInBrowserSandbox: true,
    executionEnabled: false,
  },
  {
    instrumentId: 'inst:dynamics-extractor',
    label: 'Research Dynamics Descriptor Extractor',
    providerRole: 'verification_authority',
    capabilityId: 'instrument:research-dynamics',
    inputs: [
      {
        portId: 'history-in',
        label: 'Discrete State History',
        domainKind: 'STATE_SPACE',
        requiredInvariants: ['uniform_lattice_width'],
        preservedInvariants: ['uniform_lattice_width'],
      },
    ],
    outputs: [
      {
        portId: 'dynamics-out',
        label: 'Dynamics & Obstruction Descriptor',
        domainKind: 'OBSTRUCTION_WITNESS',
        requiredInvariants: [],
        preservedInvariants: ['explicit_coordinate_system', 'abstract_metric_label'],
      },
    ],
    dependencies: ['inst:eca-ts-ref'],
    estimatedCellBudget: 2048,
    requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
    availableInBrowserSandbox: true,
    executionEnabled: false,
  },
  {
    instrumentId: 'inst:evidence-manifest',
    label: 'SHA-256 Evidence Manifest Builder',
    providerRole: 'verification_authority',
    capabilityId: 'instrument:evidence-manifest',
    inputs: [
      {
        portId: 'state-in',
        label: 'State History Input',
        domainKind: 'STATE_SPACE',
        requiredInvariants: ['deterministic_binary_state'],
        preservedInvariants: ['deterministic_binary_state'],
      },
    ],
    outputs: [
      {
        portId: 'manifest-out',
        label: 'SHA-256 Evidence Manifest',
        domainKind: 'EVIDENCE_MANIFEST',
        requiredInvariants: [],
        preservedInvariants: ['sha256_canonical_digest'],
      },
    ],
    dependencies: ['inst:eca-ts-ref'],
    estimatedCellBudget: 1024,
    requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
    availableInBrowserSandbox: true,
    executionEnabled: false,
  },
  {
    instrumentId: 'inst:surfsense-citations',
    label: 'SurfSense Read-Only Citation Reader',
    providerRole: 'knowledge',
    capabilityId: 'source:surfsense',
    inputs: [],
    outputs: [
      {
        portId: 'doc-out',
        label: 'Knowledge Document Citation',
        domainKind: 'KNOWLEDGE_DOCUMENT',
        requiredInvariants: [],
        preservedInvariants: ['read_only_citation'],
      },
    ],
    dependencies: [],
    estimatedCellBudget: 0,
    requiredEvidenceClass: 'SIMULATION',
    availableInBrowserSandbox: false,
    executionEnabled: false,
  },
  {
    instrumentId: 'inst:lean-proof-audit',
    label: 'Lean 4 Axiom & Proof Auditor (Unbound External)',
    providerRole: 'verification_authority',
    capabilityId: 'source:lexlean',
    inputs: [
      {
        portId: 'manifest-in',
        label: 'Evidence Manifest Binding',
        domainKind: 'EVIDENCE_MANIFEST',
        requiredInvariants: ['sha256_canonical_digest'],
        preservedInvariants: ['sha256_canonical_digest'],
      },
    ],
    outputs: [
      {
        portId: 'proof-verdict',
        label: 'Formal Proof Verdict',
        domainKind: 'INVARIANT',
        requiredInvariants: [],
        preservedInvariants: ['no_sorry_axioms'],
      },
    ],
    dependencies: ['inst:evidence-manifest'],
    estimatedCellBudget: 16384,
    requiredEvidenceClass: 'FORMAL_PROOF',
    availableInBrowserSandbox: false,
    executionEnabled: false,
  },
  {
    instrumentId: 'inst:conservation-checker',
    label: 'Exact Hamming Weight Conservation Checker',
    providerRole: 'verification_authority',
    capabilityId: 'math:inv:particle-count',
    inputs: [
      {
        portId: 'history-in',
        label: 'State History',
        domainKind: 'STATE_SPACE',
        requiredInvariants: ['particle_weight_conserved'],
        preservedInvariants: ['particle_weight_conserved'],
      },
    ],
    outputs: [
      {
        portId: 'invariant-out',
        label: 'Conservation Witness',
        domainKind: 'INVARIANT',
        requiredInvariants: [],
        preservedInvariants: ['particle_weight_conserved'],
      },
    ],
    dependencies: ['inst:eca-ts-ref'],
    estimatedCellBudget: 1024,
    requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
    availableInBrowserSandbox: true,
    executionEnabled: false,
  },
  {
    instrumentId: 'inst:fano-pg22-ref',
    label: 'Fano Plane PG(2,2) Exact Incidence Instrument (TS)',
    providerRole: 'execution',
    capabilityId: 'instrument:fano-pg22',
    inputs: [
      {
        portId: 'gf2-spec',
        label: 'GF(2)^3 Vector Space Spec',
        domainKind: 'GEOMETRIC_OBJECT',
        requiredInvariants: [],
        preservedInvariants: ['exact_gf2_incidence'],
        invariantTiers: { exact_gf2_incidence: 'TESTED' },
      },
    ],
    outputs: [
      {
        portId: 'incidence-out',
        label: 'Exact 7x7 Incidence Matrix & Axiom Report',
        domainKind: 'GEOMETRIC_OBJECT',
        requiredInvariants: [],
        preservedInvariants: ['exact_gf2_incidence', 'self_dual_pg22'],
        invariantTiers: { exact_gf2_incidence: 'TESTED', self_dual_pg22: 'TESTED' },
      },
    ],
    dependencies: [],
    estimatedCellBudget: 5040,
    requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
    availableInBrowserSandbox: true,
    executionEnabled: false,
  },
  {
    instrumentId: 'inst:fano-heawood-automaton',
    label: 'Fano-Heawood GF(2)^14 Graph Parity Automaton',
    providerRole: 'execution',
    capabilityId: 'instrument:fano-heawood-parity-automaton',
    inputs: [
      {
        portId: 'incidence-in',
        label: 'Fano PG(2,2) Incidence Matrix B',
        domainKind: 'GEOMETRIC_OBJECT',
        requiredInvariants: ['exact_gf2_incidence'],
        preservedInvariants: ['exact_gf2_incidence'],
        requiredInvariantTiers: { exact_gf2_incidence: 'TESTED' },
        invariantTiers: { exact_gf2_incidence: 'TESTED' },
      },
    ],
    outputs: [
      {
        portId: 'functional-graph-out',
        label: '16,384-State Functional Graph & GL(3,2) Orbits',
        domainKind: 'STATE_SPACE',
        requiredInvariants: [],
        preservedInvariants: ['deterministic_binary_state', 'gl32_equivariant'],
        invariantTiers: { deterministic_binary_state: 'TESTED', gl32_equivariant: 'TESTED' },
      },
    ],
    dependencies: ['inst:fano-pg22-ref'],
    estimatedCellBudget: 16384,
    requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
    availableInBrowserSandbox: true,
    executionEnabled: false,
  },
] as const;

export function evaluateCompositionPlan(
  plan: CompositionPlan,
  catalog: readonly ComposableInstrumentDeclaration[] = REGISTERED_COMPOSABLE_INSTRUMENTS
): CompositionValidationResult {
  const obstructions: CompositionObstructionWitness[] = [];
  const byId = new Map(catalog.map((i) => [i.instrumentId, i]));
  const selectedIds = new Set(plan.instrumentIds);

  // Stage count budget
  if (plan.instrumentIds.length > plan.budget.maxStages) {
    obstructions.push({
      witnessCode: 'BUDGET_EXCEEDED',
      detail: `Plan declares ${plan.instrumentIds.length} stages, exceeding budget limit ${plan.budget.maxStages}.`,
    });
  }

  let totalEstimatedCellBudget = 0;

  for (const id of plan.instrumentIds) {
    const inst = byId.get(id);
    if (!inst) {
      obstructions.push({
        witnessCode: 'UNKNOWN_INSTRUMENT',
        instrumentId: id,
        detail: `Instrument "${id}" is not registered in the composable instrument catalog.`,
      });
      continue;
    }

    totalEstimatedCellBudget += inst.estimatedCellBudget;

    // Dependency closure
    for (const dep of inst.dependencies) {
      if (!selectedIds.has(dep)) {
        obstructions.push({
          witnessCode: 'DEPENDENCY_MISSING',
          instrumentId: id,
          detail: `Instrument "${id}" requires missing dependency "${dep}" in the composition plan.`,
        });
      }
    }

    // Evidence tier check
    if (EVIDENCE_RANK[inst.requiredEvidenceClass] > EVIDENCE_RANK[plan.budget.maxAllowedEvidenceTier]) {
      obstructions.push({
        witnessCode: 'EVIDENCE_REQUIREMENT_UNSATISFIED',
        instrumentId: id,
        detail: `Instrument "${id}" requires evidence class "${inst.requiredEvidenceClass}", exceeding plan ceiling "${plan.budget.maxAllowedEvidenceTier}".`,
      });
    }
  }

  if (totalEstimatedCellBudget > plan.budget.maxCellBudget) {
    obstructions.push({
      witnessCode: 'BUDGET_EXCEEDED',
      detail: `Total estimated cell budget (${totalEstimatedCellBudget}) exceeds envelope (${plan.budget.maxCellBudget}).`,
    });
  }

  // Edge validation (domain, invariant preservation, knowledge->execution refusal)
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const id of plan.instrumentIds) {
    adjacency.set(id, []);
    inDegree.set(id, 0);
  }

  for (const edge of plan.edges) {
    const fromInst = byId.get(edge.fromInstrumentId);
    const toInst = byId.get(edge.toInstrumentId);
    if (!fromInst || !toInst || !selectedIds.has(edge.fromInstrumentId) || !selectedIds.has(edge.toInstrumentId)) {
      obstructions.push({
        witnessCode: 'UNKNOWN_INSTRUMENT',
        edgeId: edge.edgeId,
        detail: `Edge "${edge.edgeId}" references an unregistered or unselected instrument endpoint.`,
      });
      continue;
    }

    const fromPort = fromInst.outputs.find((p) => p.portId === edge.fromPortId);
    const toPort = toInst.inputs.find((p) => p.portId === edge.toPortId);
    if (!fromPort || !toPort) {
      obstructions.push({
        witnessCode: 'UNKNOWN_PORT',
        edgeId: edge.edgeId,
        detail: `Edge "${edge.edgeId}" references missing port "${edge.fromPortId}" -> "${edge.toPortId}".`,
      });
      continue;
    }

    if (fromInst.providerRole === 'knowledge' && toInst.providerRole === 'execution') {
      obstructions.push({
        witnessCode: 'KNOWLEDGE_TO_EXECUTION_FORBIDDEN',
        edgeId: edge.edgeId,
        detail: `Knowledge provider output "${fromInst.instrumentId}.${fromPort.portId}" cannot feed execution instrument "${toInst.instrumentId}.${toPort.portId}".`,
      });
    }

    if (fromInst.providerRole === 'advisory_ai' && toInst.providerRole === 'execution') {
      obstructions.push({
        witnessCode: 'UNAUTHORIZED_EXECUTION',
        edgeId: edge.edgeId,
        detail: `Advisory AI output "${fromInst.instrumentId}.${fromPort.portId}" cannot trigger execution instrument "${toInst.instrumentId}.${toPort.portId}".`,
      });
    }

    if (fromPort.domainKind !== toPort.domainKind) {
      obstructions.push({
        witnessCode: 'DOMAIN_MISMATCH',
        edgeId: edge.edgeId,
        detail: `Incompatible domains on "${edge.edgeId}": "${fromPort.domainKind}" cannot connect to "${toPort.domainKind}".`,
      });
    }

    for (const reqInv of toPort.requiredInvariants) {
      if (!fromPort.preservedInvariants.includes(reqInv)) {
        obstructions.push({
          witnessCode: 'INVARIANT_DROPPED',
          edgeId: edge.edgeId,
          detail: `Edge "${edge.edgeId}" drops required invariant "${reqInv}" expected by "${toInst.instrumentId}.${toPort.portId}".`,
        });
      } else {
        const providedTier = fromPort.invariantTiers?.[reqInv] ?? 'DECLARED';
        const requiredTier = toPort.requiredInvariantTiers?.[reqInv] ?? 'DECLARED';
        if (INVARIANT_TIER_RANK[providedTier] < INVARIANT_TIER_RANK[requiredTier]) {
          obstructions.push({
            witnessCode: 'INSUFFICIENT_INVARIANT_STRENGTH',
            edgeId: edge.edgeId,
            detail: `Invariant "${reqInv}" on "${edge.edgeId}" has tier "${providedTier}", below required "${requiredTier}".`,
          });
        }
      }
    }

    if (
      Boolean((plan as unknown as Record<string, unknown>).requestExecution === true)
    ) {
      obstructions.push({
        witnessCode: 'UNAUTHORIZED_EXECUTION',
        detail: 'Real composition execution remains strictly disabled in planning-only mode.',
      });
    }

    adjacency.get(edge.fromInstrumentId)?.push(edge.toInstrumentId);
    inDegree.set(edge.toInstrumentId, (inDegree.get(edge.toInstrumentId) ?? 0) + 1);
  }

  // Kahn's topological sort / cycle detection
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  const topologicalOrder: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    topologicalOrder.push(curr);
    for (const nxt of adjacency.get(curr) ?? []) {
      const nextDeg = (inDegree.get(nxt) ?? 0) - 1;
      inDegree.set(nxt, nextDeg);
      if (nextDeg === 0) queue.push(nxt);
    }
  }
  if (topologicalOrder.length !== plan.instrumentIds.length) {
    obstructions.push({
      witnessCode: 'CYCLE_DETECTED',
      detail: 'Composition graph contains a cycle and cannot be topologically ordered.',
    });
  }

  return {
    valid: obstructions.length === 0,
    planningOnly: true,
    executionEnabled: false,
    totalEstimatedCellBudget,
    topologicalOrder,
    obstructions,
  };
}
