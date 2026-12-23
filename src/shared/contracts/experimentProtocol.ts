import { VERDANT_AQM_EXPERIMENT_DEFINITIONS } from '../data/verdantAqmProgramData.ts';
import type { EvidenceReceipt, ReceiptValidationResult } from './evidenceProtocol.ts';
import { authorizeProviderForOperation } from './foundryProviders.ts';
import type { ResearchDynamicsDescriptor } from './researchDynamics.ts';

/**
 * Universal Experiment Protocol (v1 — Phase 2 Hardened)
 *
 * Provider-independent experiment planning & lifecycle governance contract.
 * Execution stays disabled (`executionEnabled: false`) pending explicit local
 * execution-provider qualification. Caller-supplied booleans are no longer
 * authoritative for REPRODUCED / QUALIFIED transitions — actual validated
 * EvidenceReceipt bindings are required.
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
  origin: 'DEMO_FIXTURE' | 'BROWSER_LOCAL_COMPUTATION' | 'LOCAL_EXECUTION' | 'INDEPENDENT_REPLAY' | 'FORMAL_PROOF';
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
  dynamics?: ResearchDynamicsDescriptor;
  blockerReason?: string;
}

export interface ExperimentTransitionInput {
  record: UniversalExperimentRecord;
  targetState: ExperimentLifecycleState;
  executionProviderQualified?: boolean;
  /** @deprecated Non-authoritative legacy flag — ignored without a validated receipt. */
  hasIndependentVerificationReceipt?: boolean;
  /** @deprecated Non-authoritative legacy flag — ignored without a validated receipt. */
  hasCleanRoomReplayReceipt?: boolean;
  /** Authoritative receipt validation evidence for REPRODUCED / QUALIFIED transitions. */
  receipt?: EvidenceReceipt;
  receiptValidation?: ReceiptValidationResult;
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
    | 'UNAUTHORIZED_PROVIDER'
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

  // Generic role-based provider check (never hardcoded to a single vendor name)
  if (targetState === 'EXECUTED') {
    const auth = authorizeProviderForOperation({
      providerId: record.executionProviderId,
      operation: 'EXECUTE_COMPUTATION',
    });
    if (!auth.allowed && auth.code !== 'EXECUTION_DISABLED') {
      return {
        allowed: false,
        resultingState: record.state,
        preservedEvidenceCount,
        refusalCode:
          auth.role === 'knowledge' ? 'KNOWLEDGE_CANNOT_EXECUTE' : 'UNAUTHORIZED_PROVIDER',
        reason: auth.message,
      };
    }
  }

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

  if (targetState === 'REPRODUCED') {
    const v = input.receiptValidation;
    const r = input.receipt;
    const validReplay =
      Boolean(v?.valid) &&
      Boolean(v?.authenticatedExternal) &&
      r?.experimentId === record.experimentId &&
      r?.evidenceClass === 'INDEPENDENT_REPLAY' &&
      r?.revocationState === 'ACTIVE';
    if (!validReplay) {
      return {
        allowed: false,
        resultingState: record.state,
        preservedEvidenceCount,
        refusalCode: 'REPRODUCTION_REQUIRES_CLEAN_ROOM_REPLAY',
        reason:
          'REPRODUCED requires a validated, active, independently authenticated INDEPENDENT_REPLAY receipt bound to this experiment (caller booleans alone are rejected).',
      };
    }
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
    const v = input.receiptValidation;
    const r = input.receipt;
    const validQualification =
      Boolean(v?.valid) &&
      Boolean(v?.authenticatedExternal) &&
      !v?.isSimulationOrBrowserLocal &&
      r?.experimentId === record.experimentId &&
      r?.revocationState === 'ACTIVE' &&
      r?.issuerRole === 'verification_authority';
    if (!validQualification) {
      return {
        allowed: false,
        resultingState: record.state,
        preservedEvidenceCount,
        refusalCode: 'QUALIFICATION_REQUIRES_INDEPENDENT_RECEIPT',
        reason:
          'QUALIFIED requires a validated, active, independently authenticated receipt issued by a verification_authority provider (caller booleans alone are rejected).',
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
