import {
  EngineeringIntakePayload,
  WorkflowDefinition,
  WorkflowRun,
  WorkflowStageId,
} from '../types/foundry.ts';

/**
 * Target self-hosted SurfSense Community Local backend configuration (surfsense_local v2.4.0).
 * FastAPI + SQLite + Huey sidecar running on loopback; never dialed directly from the browser sandbox.
 */
export interface SurfSenseRuntimeTarget {
  baseUrl: 'http://127.0.0.1:8000';
  workspace: 'uor-offline-foundry';
  version: '2.4.0';
  licenseSpdx: 'Apache-2.0';
  status: 'NOT CONNECTED';
  repositoryUrl: 'https://github.com/MODSetter/SurfSense';
  pinnedCommitSha: '5d9e1294f59d58e8f037072fff5501885380101c';
  apiContractSources: string[];
}

export const SURFSENSE_TARGET_CONFIG: SurfSenseRuntimeTarget = {
  baseUrl: 'http://127.0.0.1:8000',
  workspace: 'uor-offline-foundry',
  version: '2.4.0',
  licenseSpdx: 'Apache-2.0',
  status: 'NOT CONNECTED',
  repositoryUrl: 'https://github.com/MODSetter/SurfSense',
  pinnedCommitSha: '5d9e1294f59d58e8f037072fff5501885380101c',
  apiContractSources: [
    'MODSetter/SurfSense: surfsense_local/backend/api/main.py',
    'MODSetter/SurfSense: surfsense_local/backend/modules/health/router.py',
    'MODSetter/SurfSense: surfsense_local/backend/modules/workspaces/router.py',
    'MODSetter/SurfSense: surfsense_local/backend/modules/documents/router.py',
    'MODSetter/SurfSense: surfsense_local/backend/modules/jobs/router.py',
    'MODSetter/SurfSense: surfsense_local/backend/modules/egress/router.py',
  ],
};

/**
 * Documented read-only SurfSense Local FastAPI endpoints mapped from
 * MODSetter/SurfSense surfsense_local/backend/modules/<module>/router.py.
 */
export interface SurfSenseApiEndpoints {
  health: () => string;
  listWorkspaces: () => string;
  getWorkspace: (workspaceId: string) => string;
  listDocuments: (workspaceId: string) => string;
  getDocument: (workspaceId: string, documentId: string) => string;
  listJobRuns: (workspaceId: string) => string;
  getJobRun: (workspaceId: string, artifactId: string) => string;
  listJobPacks: () => string;
  getEgressPolicy: () => string;
}

export const SURFSENSE_ENDPOINTS: SurfSenseApiEndpoints = {
  health: () => '/health',
  listWorkspaces: () => '/workspaces',
  getWorkspace: (workspaceId) => `/workspaces/${encodeURIComponent(workspaceId)}`,
  listDocuments: (workspaceId) => `/workspaces/${encodeURIComponent(workspaceId)}/documents`,
  getDocument: (workspaceId, documentId) =>
    `/workspaces/${encodeURIComponent(workspaceId)}/documents/${encodeURIComponent(documentId)}`,
  listJobRuns: (workspaceId) => `/workspaces/${encodeURIComponent(workspaceId)}/job-runs`,
  getJobRun: (workspaceId, artifactId) =>
    `/workspaces/${encodeURIComponent(workspaceId)}/job-runs/${encodeURIComponent(artifactId)}`,
  listJobPacks: () => '/job-packs',
  getEgressPolicy: () => '/egress',
};

export interface SurfSenseDeploymentOptionSpec {
  id: 'VITE_AUTHENTICATED_LOCAL_PROXY' | 'SURFSENSE_DOCKER_CADDY_STACK';
  label: string;
  documentationRefs: string[];
  authBoundary: string;
  frontendTransport: string;
}

export const SURFSENSE_DEPLOYMENT_OPTIONS: SurfSenseDeploymentOptionSpec[] = [
  {
    id: 'VITE_AUTHENTICATED_LOCAL_PROXY',
    label: 'Option A · Local Desktop Sidecar (surfsense_local v2.4.0 @ 127.0.0.1:8000)',
    documentationRefs: [
      'https://github.com/MODSetter/SurfSense',
      'https://github.com/MODSetter/SurfSense/tree/main/surfsense_local',
    ],
    authBoundary:
      'Optional SURFSENSE_API_TOKEN kept strictly in server-side process.env; never stored in frontend source or browser storage.',
    frontendTransport:
      'Same-origin read-only /api/surfsense/* routes forwarding validated GET requests to http://127.0.0.1:8000.',
  },
  {
    id: 'SURFSENSE_DOCKER_CADDY_STACK',
    label: 'Option B · Self-Hosted Docker Compose + Caddy Reverse Proxy',
    documentationRefs: [
      'https://github.com/MODSetter/SurfSense',
    ],
    authBoundary:
      'Reverse-proxy terminated TLS and scoped bearer credentials managed outside the browser preview; air-gapped egress rules enforced by /egress.',
    frontendTransport:
      'Loopback-bound local backend proxy targeting the configured SurfSense workspace without exposing internal service ports.',
  },
];

/**
 * Documented Host Effects from UOR-Foundation/lexlean-mcp (EFFECTS.md, E1..E10).
 */
export interface LexLeanMcpEffectContract {
  effectId: string;
  wireName: string;
  tag: number;
  purpose: string;
  condition: 'DOCUMENTED';
}

export const LEXLEAN_MCP_HOST_EFFECTS: LexLeanMcpEffectContract[] = [
  { effectId: 'E1', wireName: 'store.get', tag: 0, purpose: 'Read an entry from the content-addressed store', condition: 'DOCUMENTED' },
  { effectId: 'E2', wireName: 'store.put', tag: 1, purpose: 'Write an entry into the content-addressed store', condition: 'DOCUMENTED' },
  { effectId: 'E3', wireName: 'engine.check', tag: 2, purpose: 'Invoke LexLean Engine::check', condition: 'DOCUMENTED' },
  { effectId: 'E4', wireName: 'engine.snapshot', tag: 3, purpose: 'Invoke LexLean Engine::snapshot', condition: 'DOCUMENTED' },
  { effectId: 'E5', wireName: 'engine.format', tag: 4, purpose: 'Invoke LexLean Engine::format', condition: 'DOCUMENTED' },
  { effectId: 'E6', wireName: 'engine.build', tag: 5, purpose: 'Invoke LexLean Engine::build', condition: 'DOCUMENTED' },
  { effectId: 'E7', wireName: 'verify.start', tag: 6, purpose: 'Start an independent verification job', condition: 'DOCUMENTED' },
  { effectId: 'E8', wireName: 'verify.control', tag: 7, purpose: 'Control or inspect a running verification job', condition: 'DOCUMENTED' },
  { effectId: 'E9', wireName: 'lexicon.read', tag: 8, purpose: 'Read a versioned lexicon package entry', condition: 'DOCUMENTED' },
  { effectId: 'E10', wireName: 'attestation.lookup', tag: 9, purpose: 'Read-only attestation lookup by ID or SHA-256 digest', condition: 'DOCUMENTED' },
];

export interface AdapterExecutionResult<T> {
  ok: boolean;
  mode: 'BROWSER_SIMULATION' | 'LIVE_UNAVAILABLE';
  data?: T;
  error?: string;
}

/**
 * Integration adapter contract separating Presentation/Application Services from local SurfSense runtime.
 */
export interface SurfSenseClientAdapter {
  readonly adapterId: string;
  readonly isLiveConnected: boolean;
  readonly targetWorkspace: string;
  readonly targetEndpoint: string;

  dispatchWorkflowSimulation(
    projectId: string,
    payload: EngineeringIntakePayload,
    workflow: WorkflowDefinition
  ): AdapterExecutionResult<WorkflowRun>;

  advanceSimulatedStage(
    run: WorkflowRun,
    nextStageId: WorkflowStageId,
    outcome: 'COMPLETED' | 'BLOCKED' | 'FAILED',
    summary: string
  ): AdapterExecutionResult<WorkflowRun>;

  probeLiveConnection(): AdapterExecutionResult<{ reachable: false; reason: string }>;
}

/**
 * Fail-closed live SurfSense adapter stub.
 * Returns explicit NOT CONNECTED diagnostics instead of attempting unreachable localhost calls.
 */
export class UnconnectedSurfSenseAdapter implements SurfSenseClientAdapter {
  readonly adapterId = 'surfsense-local-http-adapter';
  readonly isLiveConnected = false;
  readonly targetWorkspace = SURFSENSE_TARGET_CONFIG.workspace;
  readonly targetEndpoint = SURFSENSE_TARGET_CONFIG.baseUrl;

  dispatchWorkflowSimulation(): AdapterExecutionResult<WorkflowRun> {
    return {
      ok: false,
      mode: 'LIVE_UNAVAILABLE',
      error: `Live SurfSense Local backend (${this.targetEndpoint}, workspace "${this.targetWorkspace}") is NOT CONNECTED in this preview.`,
    };
  }

  advanceSimulatedStage(): AdapterExecutionResult<WorkflowRun> {
    return {
      ok: false,
      mode: 'LIVE_UNAVAILABLE',
      error: `Cannot mutate live SurfSense job-run state: ${this.targetEndpoint} is NOT CONNECTED.`,
    };
  }

  probeLiveConnection(): AdapterExecutionResult<{ reachable: false; reason: string }> {
    return {
      ok: false,
      mode: 'LIVE_UNAVAILABLE',
      data: {
        reachable: false,
        reason: `Local SurfSense backend (${this.targetEndpoint}) is isolated from this browser preview. Document ingest, RAG synthesis, and compiler execution remain disabled.`,
      },
      error: 'NOT CONNECTED',
    };
  }
}

/**
 * Browser-local simulation adapter used strictly for synthetic Engineering Intake demonstrations.
 */
export class SimulatedLocalAdapter implements SurfSenseClientAdapter {
  readonly adapterId = 'browser-local-simulation-adapter';
  readonly isLiveConnected = false;
  readonly targetWorkspace = SURFSENSE_TARGET_CONFIG.workspace;
  readonly targetEndpoint = SURFSENSE_TARGET_CONFIG.baseUrl;

  dispatchWorkflowSimulation(
    projectId: string,
    payload: EngineeringIntakePayload,
    workflow: WorkflowDefinition
  ): AdapterExecutionResult<WorkflowRun> {
    const now = new Date().toISOString();
    const runId = `sim-run-${Math.random().toString(36).slice(2, 8)}`;

    const stageContractMap: Record<WorkflowStageId, 'INTAKE' | 'SPECIFY' | 'LOCK' | 'CHECK' | 'BUILD' | 'VERIFY' | 'INSPECT' | 'PREVIEW' | 'REVIEW' | 'EXPORT_RELEASE'> = {
      intake: 'INTAKE',
      specify: 'SPECIFY',
      lock: 'LOCK',
      check: 'CHECK',
      build: 'BUILD',
      verify: 'VERIFY',
      inspect: 'INSPECT',
      preview: 'PREVIEW',
      review: 'REVIEW',
      export_release: 'EXPORT_RELEASE',
    };

    const stages = workflow.stages.map((stage, index) => {
      const contractName = stageContractMap[stage.id] ?? 'INTAKE';
      const baseAudit = {
        stageContractName: contractName,
        projectId,
        inputSourceIdentity: payload.declaredInputs,
        sourceRevision: payload.sourceRevision,
        toolchainIdentity: 'Simulated Browser Sandbox (SurfSense Local NOT CONNECTED)',
        validatedArgs: [stage.id, '--project', payload.declaredInputs.split(',')[0]?.trim() || 'workspace'],
        executionId: `${runId}-${stage.id}`,
        producedArtifacts: [],
        evidenceRef: `sim-ev-${runId}-${stage.id}`,
      };

      if (index === 0) {
        return {
          ...baseAudit,
          stageId: stage.id,
          label: stage.label,
          uorGate: stage.uorGate,
          status: 'COMPLETED' as const,
          finalState: 'COMPLETED' as const,
          executedBy: 'Simulated Local Intake Controller',
          startedAt: now,
          completedAt: now,
          summary: `Synthetic intake (${payload.inputMode ?? 'NATIVE_PRISM'}) registered for "${payload.productFamily}" at revision ${payload.sourceRevision}.`,
          resultOrDiagnostic: 'INTAKE_ACCEPTED_SIMULATED',
          commandOrContract: 'uor.acceptance-policy.example.v1 (INTAKE)',
          isSimulated: true,
        };
      }
      if (index === 1) {
        return {
          ...baseAudit,
          stageId: stage.id,
          label: stage.label,
          uorGate: stage.uorGate,
          status: 'RUNNING' as const,
          finalState: 'RUNNING' as const,
          executedBy: 'Simulated Specification Checker',
          startedAt: now,
          summary: `Validating input mode specification (${payload.inputMode ?? 'NATIVE_PRISM'}) targeting ${workflow.flowPath}.`,
          resultOrDiagnostic: 'AWAITING_OPERATOR_STEP',
          commandOrContract: `${SURFSENSE_ENDPOINTS.listJobRuns(this.targetWorkspace)} · ${workflow.flowPath}`,
          isSimulated: true,
        };
      }
      return {
        ...baseAudit,
        stageId: stage.id,
        label: stage.label,
        uorGate: stage.uorGate,
        status: 'PENDING' as const,
        finalState: 'PENDING' as const,
        executedBy: stage.ownerBoundary,
        summary: `Pending prior stage (${stage.failClosedRule}).`,
        resultOrDiagnostic: 'PENDING',
        isSimulated: true,
      };
    });

    const secondStageId = workflow.stages[1]?.id ?? 'specify';

    return {
      ok: true,
      mode: 'BROWSER_SIMULATION',
      data: {
        id: runId,
        projectId,
        workflowId: workflow.id,
        workflowName: workflow.name,
        currentStageId: secondStageId,
        overallStatus: 'RUNNING',
        executionMode: 'BROWSER_SIMULATION',
        targetPath: `${SURFSENSE_ENDPOINTS.listJobRuns(this.targetWorkspace)} (${workflow.flowPath})`,
        startedAt: now,
        updatedAt: now,
        stages,
      },
    };
  }

  advanceSimulatedStage(
    run: WorkflowRun,
    nextStageId: WorkflowStageId,
    outcome: 'COMPLETED' | 'BLOCKED' | 'FAILED',
    summary: string
  ): AdapterExecutionResult<WorkflowRun> {
    const now = new Date().toISOString();
    const targetIdx = run.stages.findIndex((s) => s.stageId === nextStageId);
    if (targetIdx === -1) {
      return { ok: false, mode: 'BROWSER_SIMULATION', error: `Unknown stage: ${nextStageId}` };
    }

    const updatedStages = run.stages.map((stage, idx) => {
      if (idx === targetIdx) {
        return {
          ...stage,
          status: outcome,
          finalState: outcome,
          startedAt: stage.startedAt ?? now,
          completedAt: outcome === 'COMPLETED' || outcome === 'FAILED' ? now : undefined,
          summary,
          resultOrDiagnostic: summary,
        };
      }
      if (outcome === 'COMPLETED' && idx === targetIdx + 1 && stage.status === 'PENDING') {
        const isReleaseGate = stage.stageId === 'export_release';
        const nextStatus = isReleaseGate ? ('BLOCKED' as const) : ('RUNNING' as const);
        return {
          ...stage,
          status: nextStatus,
          finalState: nextStatus,
          startedAt: now,
          summary: isReleaseGate
            ? 'Fail-closed: Export / Release requires authenticated LexLean/PrismPM/Hologram evidence and human APPROVED_FOR_RELEASE.'
            : `Simulated execution started for ${stage.label}.`,
          resultOrDiagnostic: isReleaseGate ? 'RELEASE_BLOCKED_FAIL_CLOSED' : 'STAGE_ACTIVE_SIMULATED',
        };
      }
      return stage;
    });

    const nextActiveStage =
      outcome === 'COMPLETED' && targetIdx + 1 < updatedStages.length
        ? updatedStages[targetIdx + 1].stageId
        : nextStageId;

    const overallStatus =
      outcome === 'FAILED'
        ? 'FAILED'
        : outcome === 'BLOCKED' || nextActiveStage === 'export_release'
          ? 'BLOCKED'
          : 'RUNNING';

    return {
      ok: true,
      mode: 'BROWSER_SIMULATION',
      data: {
        ...run,
        currentStageId: nextActiveStage,
        overallStatus,
        updatedAt: now,
        stages: updatedStages,
      },
    };
  }

  probeLiveConnection(): AdapterExecutionResult<{ reachable: false; reason: string }> {
    return new UnconnectedSurfSenseAdapter().probeLiveConnection();
  }
}
