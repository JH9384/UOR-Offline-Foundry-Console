import { VERDANT_AQM_EXPERIMENT_DEFINITIONS } from '../data/verdantAqmProgramData.ts';

/**
 * Universal Experiment Protocol (v1)
 *
 * Provider-independent experiment planning & lifecycle governance contract.
 * Execution stays disabled (`executionEnabled: false`) pending explicit local
 * execution-provider qualification. Negative/non-success outcomes preserve all
 * attached evidence records without destructive overwrite.
 */

export const EXPERIMENT_PROTOCOL_SCHEMA = 'uor.foundry.experiment-protocol.v1' as const;

export type ExperimentLifecycleState =
  | 'DRAFT'
  | 'SPECIFIED'
  | 'ADMISSIBILITY_CHECKED'
  | 'READY'
  | 'EXECUTED'
  | 'EVALUATED'
  | 'REPRODUCED'
  | 'QUALIFIED'
  | 'ARCHIVED'
  | 'BLOCKED'
  | 'FAILED'
  | 'REFUTED'
  | 'INCONCLUSIVE'
  | 'SUPERSEDED';

export const NON_DESTRUCTIVE_NEGATIVE_OUTCOMES: ReadonlySet<ExperimentLifecycleState> = new Set([
  'BLOCKED',
  'FAILED',
  'REFUTED',
  'INCONCLUSIVE',
  'SUPERSEDED',
]);

export interface ExperimentEvidenceAttachment {
  evidenceId: string;
  sha256Digest: string;
  origin: 'DEMO_FIXTURE' | 'LOCAL_EXECUTION' | 'INDEPENDENT_REPLAY' | 'FORMAL_PROOF';
  recordedAt: string;
  note: string;
}

export interface UniversalExperimentRecord {
  schema: typeof EXPERIMENT_PROTOCOL_SCHEMA;
  experimentId: string;
  title: string;
  projectId: string;
  sourceRevision: string;
  capabilityIds: readonly string[];
  executionProviderId: string;
  knowledgeProviderIds: readonly string[];
  verificationAuthorityId: string;
  state: ExperimentLifecycleState;
  executionEnabled: false;
  isDemoFixture: boolean;
  inputSpec: string;
  oracleSpec: string;
  evidence: readonly ExperimentEvidenceAttachment[];
  blockerReason?: string;
}

export interface ExperimentTransitionInput {
  record: UniversalExperimentRecord;
  targetState: ExperimentLifecycleState;
  executionProviderQualified: boolean;
  hasIndependentVerificationReceipt: boolean;
  hasCleanRoomReplayReceipt: boolean;
  reason: string;
}

export interface ExperimentTransitionDecision {
  allowed: boolean;
  resultingState: ExperimentLifecycleState;
  preservedEvidenceCount: number;
  refusalCode?:
    | 'EXECUTION_PROVIDER_DISABLED'
    | 'INVALID_LIFECYCLE_JUMP'
    | 'KNOWLEDGE_CANNOT_EXECUTE'
    | 'QUALIFICATION_REQUIRES_INDEPENDENT_RECEIPT'
    | 'REPRODUCTION_REQUIRES_CLEAN_ROOM_REPLAY'
    | 'DEMO_FIXTURE_CANNOT_QUALIFY';
  reason: string;
}

const FORWARD_TRANSITIONS: Record<string, readonly ExperimentLifecycleState[]> = {
  DRAFT: ['SPECIFIED', 'BLOCKED', 'SUPERSEDED'],
  SPECIFIED: ['ADMISSIBILITY_CHECKED', 'BLOCKED', 'SUPERSEDED'],
  ADMISSIBILITY_CHECKED: ['READY', 'BLOCKED', 'SUPERSEDED'],
  READY: ['EXECUTED', 'BLOCKED', 'FAILED', 'SUPERSEDED'],
  EXECUTED: ['EVALUATED', 'FAILED', 'INCONCLUSIVE', 'SUPERSEDED'],
  EVALUATED: ['REPRODUCED', 'REFUTED', 'INCONCLUSIVE', 'FAILED', 'SUPERSEDED'],
  REPRODUCED: ['QUALIFIED', 'REFUTED', 'INCONCLUSIVE', 'SUPERSEDED'],
  QUALIFIED: ['ARCHIVED', 'SUPERSEDED'],
  ARCHIVED: [],
  BLOCKED: ['SPECIFIED', 'SUPERSEDED'],
  FAILED: ['SPECIFIED', 'SUPERSEDED'],
  REFUTED: ['ARCHIVED', 'SUPERSEDED'],
  INCONCLUSIVE: ['SPECIFIED', 'ARCHIVED', 'SUPERSEDED'],
  SUPERSEDED: ['ARCHIVED'],
};

export function evaluateExperimentTransition(
  input: ExperimentTransitionInput
): ExperimentTransitionDecision {
  const { record, targetState } = input;
  const preservedEvidenceCount = record.evidence.length;

  // Never allow SurfSense or any knowledge provider to act as execution provider
  if (
    targetState === 'EXECUTED' &&
    record.executionProviderId === 'surfsense-local'
  ) {
    return {
      allowed: false,
      resultingState: record.state,
      preservedEvidenceCount,
      refusalCode: 'KNOWLEDGE_CANNOT_EXECUTE',
      reason:
        'Knowledge provider "surfsense-local" cannot execute experiments. Bind an explicit execution provider (e.g., optional windmill-local).',
    };
  }

  // Non-destructive negative outcomes are always allowed when valid from current state
  const allowedTargets = FORWARD_TRANSITIONS[record.state] ?? [];
  if (!allowedTargets.includes(targetState)) {
    return {
      allowed: false,
      resultingState: record.state,
      preservedEvidenceCount,
      refusalCode: 'INVALID_LIFECYCLE_JUMP',
      reason: `Transition "${record.state}" -> "${targetState}" is not permitted by Universal Experiment Protocol.`,
    };
  }

  if (targetState === 'EXECUTED' && (!record.executionEnabled || !input.executionProviderQualified)) {
    return {
      allowed: false,
      resultingState: record.state,
      preservedEvidenceCount,
      refusalCode: 'EXECUTION_PROVIDER_DISABLED',
      reason:
        'Real experiment execution remains disabled until an execution provider is explicitly qualified and authorized locally.',
    };
  }

  if (targetState === 'REPRODUCED' && !input.hasCleanRoomReplayReceipt) {
    return {
      allowed: false,
      resultingState: record.state,
      preservedEvidenceCount,
      refusalCode: 'REPRODUCTION_REQUIRES_CLEAN_ROOM_REPLAY',
      reason: 'REPRODUCED requires an independent clean-room replay receipt.',
    };
  }

  if (targetState === 'QUALIFIED') {
    if (record.isDemoFixture) {
      return {
        allowed: false,
        resultingState: record.state,
        preservedEvidenceCount,
        refusalCode: 'DEMO_FIXTURE_CANNOT_QUALIFY',
        reason: 'Deterministic local DEMO fixtures can never transition to QUALIFIED.',
      };
    }
    if (!input.hasIndependentVerificationReceipt) {
      return {
        allowed: false,
        resultingState: record.state,
        preservedEvidenceCount,
        refusalCode: 'QUALIFICATION_REQUIRES_INDEPENDENT_RECEIPT',
        reason: 'QUALIFIED requires an independent verification authority receipt.',
      };
    }
  }

  return {
    allowed: true,
    resultingState: targetState,
    preservedEvidenceCount,
    reason: NON_DESTRUCTIVE_NEGATIVE_OUTCOMES.has(targetState)
      ? `Recorded non-destructive outcome "${targetState}" while preserving all ${preservedEvidenceCount} evidence record(s).`
      : `Transitioned "${record.state}" -> "${targetState}" (${input.reason}).`,
  };
}

export function buildDemoExperimentFixtures(): readonly UniversalExperimentRecord[] {
  const verdantFixtures: UniversalExperimentRecord[] = VERDANT_AQM_EXPERIMENT_DEFINITIONS.map(
    (exp) => ({
      schema: EXPERIMENT_PROTOCOL_SCHEMA,
      experimentId: exp.id,
      title: exp.title,
      projectId: 'proj-verdant-aqm',
      sourceRevision: 'afflom/verdant-aqm@14894d5ade9e6d8bb75d6be1efecaf0d27853a8d',
      capabilityIds: exp.linkedCapabilityIds.map((id) => `verdant-aqm:${id}`),
      executionProviderId: 'windmill-local',
      knowledgeProviderIds: ['surfsense-local'],
      verificationAuthorityId: 'uor-independent-verifier',
      state: 'SPECIFIED',
      executionEnabled: false,
      isDemoFixture: true,
      inputSpec: exp.circuitOrInputSpec,
      oracleSpec: exp.verificationOracle,
      evidence: [],
      blockerReason: exp.promotionBlocker,
    })
  );

  const rule30Fixture: UniversalExperimentRecord = {
    schema: EXPERIMENT_PROTOCOL_SCHEMA,
    experimentId: 'EXP-RULE30-PROBLEM1-CHECK',
    title: 'Rule 30 Prize Problem 1 Constructive Reduction Audit',
    projectId: 'proj-formal-research',
    sourceRevision: 'afflom/rule30@e3be477fded263029479127363f7fb6a3597e7d4',
    capabilityIds: ['source:rule30', 'source:lexlean'],
    executionProviderId: 'windmill-local',
    knowledgeProviderIds: ['surfsense-local'],
    verificationAuthorityId: 'uor-independent-verifier',
    state: 'BLOCKED',
    executionEnabled: false,
    isDemoFixture: true,
    inputSpec: 'frontier.toml :: aperiodic-compensation',
    oracleSpec: 'leanprover/lean4:v4.32.1 + leanchecker ({propext, Quot.sound} only)',
    evidence: [],
    blockerReason: 'OPEN RESEARCH PROBLEM: constructive proof obligation remains unproved.',
  };

  return [...verdantFixtures, rule30Fixture];
}
