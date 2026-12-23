/**
 * Provider-Independent Control-Plane Contracts (UOR Offline Foundry).
 *
 * Architectural Separation Invariant:
 *   1. Knowledge Providers      — read-only documents, workspaces, citations, egress policy.
 *                                 NEVER execute code/workflows, NEVER establish truth or release authority.
 *   2. Execution Providers      — optional orchestrators / CLI runners (e.g., Windmill @ 127.0.0.1:8080).
 *                                 Disabled by default in browser/read-only mode; NEVER delegate verification or release.
 *   3. Advisory AI Providers    — local advisory assistants (e.g., LM Studio, or DEMO mock chat).
 *                                 Drafts & explanations only; NEVER verify claims or mutate authoritative state.
 *   4. Verification Authorities — independent policy, digest, proof & replay evaluators.
 *                                 Separate trust boundary from knowledge, execution, and AI providers.
 */

export type FoundryProviderRole =
  | 'knowledge'
  | 'execution'
  | 'advisory_ai'
  | 'verification_authority';

export type ProviderBindingState =
  | 'CONNECTED_READ_ONLY'
  | 'OPTIONAL_UNBOUND'
  | 'NOT_CONNECTED'
  | 'DEMO_ONLY'
  | 'LOCAL_POLICY_ENGINE';

export interface FoundryProviderDescriptor {
  id: string;
  label: string;
  role: FoundryProviderRole;
  bindingState: ProviderBindingState;
  repositoryUrl?: string;
  pinnedCommitSha?: string;
  endpointOrigin?: string;
  expectedPort?: string;
  workspace?: string;
  capabilities: readonly string[];
  guarantees: {
    executionEnabled: boolean;
    compilerDispatchEnabled: boolean;
    releaseAuthorityDelegated: false;
    knowledgeEstablishesTruth: false;
    advisoryAiCanMutateState: false;
  };
  limitationNote: string;
}

export interface ProviderHealthCheckResult {
  providerId: string;
  role: FoundryProviderRole;
  reachable: boolean;
  authenticated: boolean;
  permissionsValidated: boolean;
  bindingState: ProviderBindingState;
  workspace?: string;
  diagnosticMessage: string;
  checkedAt: string;
}

export interface ProviderRefusal {
  ok: false;
  code:
    | 'NOT_CONNECTED'
    | 'EXECUTION_DISABLED_OPTIONAL_ADAPTER'
    | 'KNOWLEDGE_PROVIDER_CANNOT_EXECUTE'
    | 'ADVISORY_AI_CANNOT_VERIFY'
    | 'WRONG_WORKSPACE'
    | 'LOOPBACK_POLICY_VIOLATION';
  providerId: string;
  role: FoundryProviderRole;
  sideEffectsExecuted: false;
  message: string;
}

export interface KnowledgeProviderAdapter {
  readonly descriptor: FoundryProviderDescriptor & { role: 'knowledge' };
  probeHealth(): Promise<ProviderHealthCheckResult>;
  listWorkspaces(): Promise<
    | { ok: true; workspaces: ReadonlyArray<{ id: string | number; name: string }> }
    | ProviderRefusal
  >;
  listDocuments(
    workspaceId: string | number
  ): Promise<
    | { ok: true; documents: ReadonlyArray<{ id: string; title: string; updatedAt?: string }> }
    | ProviderRefusal
  >;
  getEgressPolicy(): Promise<
    | { ok: true; rules: ReadonlyArray<{ destination: string; host: string; enabled: boolean }> }
    | ProviderRefusal
  >;
  /** Knowledge retrieval providers MUST always refuse execution requests. */
  refuseExecutionRequest(operation: string): ProviderRefusal;
}

export interface ExecutionJobSummary {
  jobId: string;
  providerId: string;
  workspace: string;
  operationPath: string;
  state: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED' | 'UNKNOWN';
  startedAt?: string;
  completedAt?: string;
  isSimulatedFixture: boolean;
  evidencePromoted: false;
}

export interface ExecutionPlanRequest {
  workspace: string;
  operationId: string;
  projectId: string;
  sourceRevision: string;
  args: readonly string[];
}

export interface ExecutionProviderAdapter {
  readonly descriptor: FoundryProviderDescriptor & { role: 'execution' };
  probeHealth(): Promise<ProviderHealthCheckResult>;
  listJobs(
    workspace: string
  ): Promise<{ ok: true; jobs: ExecutionJobSummary[] } | ProviderRefusal>;
  getJobStatus(
    workspace: string,
    jobId: string
  ): Promise<{ ok: true; job: ExecutionJobSummary } | ProviderRefusal>;
  validateIntakeOnly(
    workspace: string,
    input: Record<string, unknown>
  ): Promise<
    | {
        ok: true;
        valid: boolean;
        errors: Record<string, string>;
        sideEffectsExecuted: false;
      }
    | ProviderRefusal
  >;
  /** Execution/dispatch remains strictly fail-closed until locally qualified & authorized. */
  dispatchExecution(request: ExecutionPlanRequest): Promise<ProviderRefusal>;
}

export interface AdvisoryAiProviderAdapter {
  readonly descriptor: FoundryProviderDescriptor & { role: 'advisory_ai' };
  probeHealth(): Promise<ProviderHealthCheckResult>;
  /** Advisory AI providers MUST never verify claims or authorize releases. */
  refuseVerificationRequest(claimId: string): ProviderRefusal;
}

export interface VerificationAuthorityAdapter {
  readonly descriptor: FoundryProviderDescriptor & { role: 'verification_authority' };
  evaluateClaimReadiness(input: {
    claimId: string;
    hasAuthenticatedReceipt: boolean;
    sourceRevisionMatched: boolean;
    digestMatched: boolean;
  }): {
    verified: boolean;
    releaseAuthorized: false;
    reason: string;
  };
}

export const FOUNDRY_PROVIDER_REGISTRY: readonly FoundryProviderDescriptor[] = [
  {
    id: 'surfsense-local',
    label: 'SurfSense Community Local (Knowledge & Egress)',
    role: 'knowledge',
    bindingState: 'NOT_CONNECTED',
    repositoryUrl: 'https://github.com/MODSetter/SurfSense',
    pinnedCommitSha: '5d9e1294f59d58e8f037072fff5501885380101c',
    endpointOrigin: 'http://127.0.0.1:8000',
    expectedPort: '8000',
    workspace: 'uor-offline-foundry',
    capabilities: [
      'health_probe',
      'workspace_discovery',
      'document_inventory',
      'job_pack_read_only',
      'egress_policy_read_only',
    ],
    guarantees: {
      executionEnabled: false,
      compilerDispatchEnabled: false,
      releaseAuthorityDelegated: false,
      knowledgeEstablishesTruth: false,
      advisoryAiCanMutateState: false,
    },
    limitationNote:
      'Knowledge & document job-pack inspection only (modules/jobs/router.py). Does NOT replace Windmill workflow orchestration, compiler execution, or quantum/mathematical experiment execution.',
  },
  {
    id: 'windmill-local',
    label: 'Windmill Local (Optional Orchestration & Execution Provider)',
    role: 'execution',
    bindingState: 'OPTIONAL_UNBOUND',
    repositoryUrl: 'https://github.com/windmill-labs/windmill',
    endpointOrigin: 'http://127.0.0.1:8080',
    expectedPort: '8080',
    workspace: 'uor-offline-foundry',
    capabilities: [
      'runtime_health_contract',
      'job_status_read_only',
      'intake_validate_non_executing',
      'workflow_orchestration_disabled',
      'compiler_dispatch_disabled',
    ],
    guarantees: {
      executionEnabled: false,
      compilerDispatchEnabled: false,
      releaseAuthorityDelegated: false,
      knowledgeEstablishesTruth: false,
      advisoryAiCanMutateState: false,
    },
    limitationNote:
      'Recovered from commit c309aba1b7bbeb7993ab3d6596d40c2c7d04dcc3 as an optional execution provider adapter. Execution, compiler dispatch, triggers, and release authority remain strictly disabled until locally qualified.',
  },
  {
    id: 'lm-studio-local',
    label: 'LM Studio Local (Optional Advisory AI Provider)',
    role: 'advisory_ai',
    bindingState: 'OPTIONAL_UNBOUND',
    capabilities: ['advisory_draft_generation_unbound', 'explanation_only'],
    guarantees: {
      executionEnabled: false,
      compilerDispatchEnabled: false,
      releaseAuthorityDelegated: false,
      knowledgeEstablishesTruth: false,
      advisoryAiCanMutateState: false,
    },
    limitationNote:
      'Unbound local advisory AI boundary. Never verifies proofs, executes commands, or authorizes releases.',
  },
  {
    id: 'mock-preview-chat',
    label: 'DEMO · Mock Preview Chat Provider',
    role: 'advisory_ai',
    bindingState: 'DEMO_ONLY',
    capabilities: ['synthetic_chat_preview', 'draft_proposal_preview'],
    guarantees: {
      executionEnabled: false,
      compilerDispatchEnabled: false,
      releaseAuthorityDelegated: false,
      knowledgeEstablishesTruth: false,
      advisoryAiCanMutateState: false,
    },
    limitationNote:
      'Deterministic browser-only preview fixture. Never represents real AI inference or verification evidence.',
  },
  {
    id: 'uor-independent-verifier',
    label: 'UOR Independent Verification & Release Authority',
    role: 'verification_authority',
    bindingState: 'LOCAL_POLICY_ENGINE',
    capabilities: [
      'verification_policy_evaluation',
      'evidence_authenticity_gate',
      'digest_and_revision_binding',
      'human_release_authorization_gate',
    ],
    guarantees: {
      executionEnabled: false,
      compilerDispatchEnabled: false,
      releaseAuthorityDelegated: false,
      knowledgeEstablishesTruth: false,
      advisoryAiCanMutateState: false,
    },
    limitationNote:
      'Separate governance plane; never accepts knowledge retrieval, simulated runs, or advisory AI text as proof.',
  },
] as const;

export function assertProviderRoleSeparation(
  providers: readonly FoundryProviderDescriptor[] = FOUNDRY_PROVIDER_REGISTRY
): { valid: boolean; violations: string[] } {
  const violations: string[] = [];
  const seenIds = new Set<string>();

  for (const p of providers) {
    if (seenIds.has(p.id)) {
      violations.push(`Duplicate provider id "${p.id}".`);
    }
    seenIds.add(p.id);

    if (p.guarantees.releaseAuthorityDelegated !== false) {
      violations.push(`Provider "${p.id}" unlawfully delegates release authority.`);
    }
    if (p.guarantees.knowledgeEstablishesTruth !== false) {
      violations.push(`Provider "${p.id}" unlawfully treats knowledge retrieval as truth.`);
    }
    if (p.guarantees.advisoryAiCanMutateState !== false) {
      violations.push(`Provider "${p.id}" unlawfully permits advisory AI state mutation.`);
    }
    if (p.role === 'knowledge' && p.guarantees.executionEnabled) {
      violations.push(`Knowledge provider "${p.id}" must not enable execution.`);
    }
    if (p.role === 'knowledge' && p.guarantees.compilerDispatchEnabled) {
      violations.push(`Knowledge provider "${p.id}" must not enable compiler dispatch.`);
    }
    if (p.id === 'surfsense-local' && p.role !== 'knowledge') {
      violations.push(`SurfSense must be registered with role "knowledge", got "${p.role}".`);
    }
  }

  return { valid: violations.length === 0, violations };
}

export function createKnowledgeExecutionRefusal(
  providerId: string,
  operation: string
): ProviderRefusal {
  return {
    ok: false,
    code: 'KNOWLEDGE_PROVIDER_CANNOT_EXECUTE',
    providerId,
    role: 'knowledge',
    sideEffectsExecuted: false,
    message: `Knowledge provider "${providerId}" cannot execute operation "${operation}". Bind an explicit execution provider (e.g., optional windmill-local) after qualification.`,
  };
}
