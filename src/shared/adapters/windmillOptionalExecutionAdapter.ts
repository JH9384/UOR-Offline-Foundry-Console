import type {
  ExecutionJobSummary,
  ExecutionPlanRequest,
  ExecutionProviderAdapter,
  FoundryProviderDescriptor,
  ProviderHealthCheckResult,
  ProviderRefusal,
} from '../contracts/foundryProviders.ts';
import { validateServerLoopbackOrigin } from './surfsenseLocalReadOnlyAdapter.ts';

/**
 * Recovered Optional Windmill Execution Provider Adapter.
 *
 * Provenance:
 * - Recovered contract from JH9384/UOR-Offline-Foundry-Console @ c309aba1b7bbeb7993ab3d6596d40c2c7d04dcc3
 *   (`src/shared/adapters/windmillAdapter.ts`, `windmillCommandRegistry.ts`).
 * - Distinct from SurfSense Local (`surfsense-local` @ http://127.0.0.1:8000), which is strictly a
 *   read-only knowledge/document/egress provider.
 *
 * Default Safety Posture:
 * - Optional & unbound (`OPTIONAL_UNBOUND`).
 * - Strictly enforces loopback origin + exact port `8080`.
 * - Workflow dispatch, compiler execution, triggers, and release authority remain DISABLED.
 * - Never fabricates live runtime connectivity or execution receipts.
 */

export const OPTIONAL_WINDMILL_TARGET_CONFIG = {
  baseUrl: 'http://127.0.0.1:8080',
  expectedPort: '8080',
  workspace: 'uor-offline-foundry',
  recoveredFromCommitSha: 'c309aba1b7bbeb7993ab3d6596d40c2c7d04dcc3',
  apiContractSources: [
    'windmill-labs/windmill: backend/windmill-api/src/jobs.rs',
    'windmill-labs/windmill: backend/windmill-api/src/flows.rs',
    'windmill-labs/windmill: backend/windmill-api/src/resources.rs',
    'windmill-labs/windmill: backend/windmill-api/src/approvals.rs',
  ],
  endpoints: {
    runFlowByPath: (workspace: string, flowPath: string) =>
      `/api/w/${encodeURIComponent(workspace)}/jobs/run/f/${flowPath}`,
    runScriptByPath: (workspace: string, scriptPath: string) =>
      `/api/w/${encodeURIComponent(workspace)}/jobs/run/p/${scriptPath}`,
    getJobProgress: (workspace: string, jobId: string) =>
      `/api/w/${encodeURIComponent(workspace)}/jobs/run_progress/${encodeURIComponent(jobId)}`,
    callMcpToolOnResource: (workspace: string, resourcePath: string) =>
      `/api/w/${encodeURIComponent(workspace)}/resources/mcp_call_tool/${resourcePath}`,
    listMcpToolsOnResource: (workspace: string, resourcePath: string) =>
      `/api/w/${encodeURIComponent(workspace)}/resources/mcp_tools/${resourcePath}`,
  },
  recoveredReadOnlyScripts: [
    'u/admin/worker_smoke_test',
    'u/admin/runtime_health',
    'u/admin/intake_validate',
    'u/admin/job_status',
  ],
} as const;

export function validateWindmillLoopbackOrigin(
  baseUrl: string = OPTIONAL_WINDMILL_TARGET_CONFIG.baseUrl
): string {
  return validateServerLoopbackOrigin(baseUrl, OPTIONAL_WINDMILL_TARGET_CONFIG.expectedPort);
}

export class OptionalUnboundWindmillExecutionAdapter implements ExecutionProviderAdapter {
  readonly descriptor: FoundryProviderDescriptor & { role: 'execution' } = {
    id: 'windmill-local',
    label: 'Windmill Local (Optional Orchestration & Execution Provider)',
    role: 'execution',
    bindingState: 'OPTIONAL_UNBOUND',
    repositoryUrl: 'https://github.com/windmill-labs/windmill',
    endpointOrigin: OPTIONAL_WINDMILL_TARGET_CONFIG.baseUrl,
    expectedPort: OPTIONAL_WINDMILL_TARGET_CONFIG.expectedPort,
    workspace: OPTIONAL_WINDMILL_TARGET_CONFIG.workspace,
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
      'Optional execution provider recovered from c309aba1. Full Mac Studio scripts/raw_app remain preserved in git history at c309aba1b7bbeb7993ab3d6596d40c2c7d04dcc3; execution stays disabled until locally bound and qualified.',
  };

  async probeHealth(): Promise<ProviderHealthCheckResult> {
    return {
      providerId: this.descriptor.id,
      role: 'execution',
      reachable: false,
      authenticated: false,
      permissionsValidated: false,
      bindingState: 'OPTIONAL_UNBOUND',
      workspace: OPTIONAL_WINDMILL_TARGET_CONFIG.workspace,
      diagnosticMessage:
        'Optional Windmill execution adapter (http://127.0.0.1:8080, workspace uor-offline-foundry) is OPTIONAL_UNBOUND in this environment. No live runtime connectivity is fabricated.',
      checkedAt: new Date().toISOString(),
    };
  }

  async listJobs(
    workspace: string
  ): Promise<{ ok: true; jobs: ExecutionJobSummary[] } | ProviderRefusal> {
    if (workspace !== OPTIONAL_WINDMILL_TARGET_CONFIG.workspace) {
      return {
        ok: false,
        code: 'WRONG_WORKSPACE',
        providerId: this.descriptor.id,
        role: 'execution',
        sideEffectsExecuted: false,
        message: `Workspace "${workspace}" rejected. Optional Windmill adapter restricts scope to "${OPTIONAL_WINDMILL_TARGET_CONFIG.workspace}".`,
      };
    }
    return {
      ok: false,
      code: 'NOT_CONNECTED',
      providerId: this.descriptor.id,
      role: 'execution',
      sideEffectsExecuted: false,
      message:
        'Optional Windmill execution adapter is not connected to a live local Mac Studio instance at http://127.0.0.1:8080.',
    };
  }

  async getJobStatus(
    workspace: string,
    jobId: string
  ): Promise<{ ok: true; job: ExecutionJobSummary } | ProviderRefusal> {
    if (workspace !== OPTIONAL_WINDMILL_TARGET_CONFIG.workspace) {
      return {
        ok: false,
        code: 'WRONG_WORKSPACE',
        providerId: this.descriptor.id,
        role: 'execution',
        sideEffectsExecuted: false,
        message: `Workspace "${workspace}" rejected for job "${jobId}".`,
      };
    }
    return {
      ok: false,
      code: 'NOT_CONNECTED',
      providerId: this.descriptor.id,
      role: 'execution',
      sideEffectsExecuted: false,
      message: `Job "${jobId}" cannot be retrieved while optional Windmill adapter is OPTIONAL_UNBOUND.`,
    };
  }

  async validateIntakeOnly(
    workspace: string,
    _input: Record<string, unknown>
  ): Promise<
    | { ok: true; valid: boolean; errors: Record<string, string>; sideEffectsExecuted: false }
    | ProviderRefusal
  > {
    if (workspace !== OPTIONAL_WINDMILL_TARGET_CONFIG.workspace) {
      return {
        ok: false,
        code: 'WRONG_WORKSPACE',
        providerId: this.descriptor.id,
        role: 'execution',
        sideEffectsExecuted: false,
        message: `Workspace "${workspace}" rejected for non-executing intake validation.`,
      };
    }
    return {
      ok: false,
      code: 'NOT_CONNECTED',
      providerId: this.descriptor.id,
      role: 'execution',
      sideEffectsExecuted: false,
      message:
        'Optional Windmill u/admin/intake_validate endpoint is not connected; never silently substitutes simulated validation.',
    };
  }

  async dispatchExecution(request: ExecutionPlanRequest): Promise<ProviderRefusal> {
    if (request.workspace !== OPTIONAL_WINDMILL_TARGET_CONFIG.workspace) {
      return {
        ok: false,
        code: 'WRONG_WORKSPACE',
        providerId: this.descriptor.id,
        role: 'execution',
        sideEffectsExecuted: false,
        message: `Refused execution dispatch for unauthorized workspace "${request.workspace}".`,
      };
    }
    return {
      ok: false,
      code: 'EXECUTION_DISABLED_OPTIONAL_ADAPTER',
      providerId: this.descriptor.id,
      role: 'execution',
      sideEffectsExecuted: false,
      message: `Execution dispatch for "${request.operationId}" refused: optional Windmill adapter keeps workflow dispatch, compiler execution, triggers, and release authority strictly disabled pending local qualification.`,
    };
  }
}
