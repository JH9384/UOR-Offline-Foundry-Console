import { describe, expect, it, vi } from 'vitest';
import {
  SURFSENSE_DEPLOYMENT_OPTIONS,
  SURFSENSE_ENDPOINTS,
  SURFSENSE_TARGET_CONFIG,
} from '../shared/adapters/surfsenseAdapter';
import {
  ALLOWED_LOCAL_WORKSPACE,
  buildCanonicalPrismFlowManifest,
  FIXED_COMMAND_REGISTRY,
  validateFixedRegistryCommand,
} from '../shared/adapters/surfsenseCommandRegistry';
import {
  classifySurfSenseJobEvidenceStage,
  evaluateSurfSenseReadOnlyConnectivity,
  FailClosedLocalSurfSenseService,
} from '../shared/adapters/surfsenseExecutionService';
import {
  createBrowserProxySurfSenseTransport,
  createServerSideSurfSenseReadOnlyTransport,
  dispatchSurfSenseProxyRoute,
  evaluateLocalIntakeValidation,
  mapEngineeringIntakeFormToValidationInput,
  mapRawSurfSenseJobToRecord,
  MAX_INTAKE_VALIDATE_BODY_BYTES,
  redactServerSurfSenseToken,
  validateAndSanitizeIntakeProxyRequest,
  validateServerLoopbackOrigin,
} from '../shared/adapters/surfsenseLocalReadOnlyAdapter';

const VALID_INTAKE = {
  projectName: 'Prism Calculator Intake',
  productFamily: 'application',
  componentId: 'prismpm-calculator',
  workflowId: 'wf-prismpm-delivery',
  purpose: 'Validate local non-executing intake contract.',
  declaredInputs: 'Calculator.lex.tex, prismpm.lock',
  environmentDeclaration: 'Air-gapped Mac Studio sandbox',
  sourceRevision: 'prismpm/main@6c876017',
  acknowledgeBoundary: true,
};

describe('SurfSense Local Read-Only Adapter & Proxy Contracts', () => {
  it('pins MODSetter/SurfSense metadata and loopback endpoints', () => {
    expect(SURFSENSE_TARGET_CONFIG.repositoryUrl).toBe('https://github.com/MODSetter/SurfSense');
    expect(SURFSENSE_TARGET_CONFIG.baseUrl).toBe('http://127.0.0.1:8000');
    expect(SURFSENSE_TARGET_CONFIG.workspace).toBe('uor-offline-foundry');
    expect(SURFSENSE_TARGET_CONFIG.licenseSpdx).toBe('Apache-2.0');
    expect(SURFSENSE_TARGET_CONFIG.pinnedCommitSha).toBe(
      '5d9e1294f59d58e8f037072fff5501885380101c'
    );
    expect(SURFSENSE_ENDPOINTS.health()).toBe('/health');
    expect(SURFSENSE_ENDPOINTS.listWorkspaces()).toBe('/workspaces');
    expect(SURFSENSE_ENDPOINTS.listDocuments('uor-offline-foundry')).toBe(
      '/workspaces/uor-offline-foundry/documents'
    );
    expect(SURFSENSE_ENDPOINTS.listJobRuns('uor-offline-foundry')).toBe(
      '/workspaces/uor-offline-foundry/job-runs'
    );
    expect(SURFSENSE_ENDPOINTS.getEgressPolicy()).toBe('/egress');
    expect(SURFSENSE_DEPLOYMENT_OPTIONS.length).toBeGreaterThanOrEqual(2);
  });

  it('allows only loopback http origins and rejects external/https/malformed URLs', () => {
    expect(validateServerLoopbackOrigin('http://127.0.0.1:8000')).toBe('http://127.0.0.1:8000');
    expect(validateServerLoopbackOrigin('http://localhost:8000')).toBe('http://localhost:8000');
    expect(() => validateServerLoopbackOrigin('https://127.0.0.1:8000')).toThrow(/Refused non-loopback/);
    expect(() => validateServerLoopbackOrigin('http://example.com:8000')).toThrow(/Refused non-loopback/);
    expect(() => validateServerLoopbackOrigin('http://10.0.0.5:8000')).toThrow(/Refused non-loopback/);
    expect(() => validateServerLoopbackOrigin('not-a-url')).toThrow(/Invalid SurfSense base URL/);
  });

  it('redacts SURFSENSE_API_TOKEN from diagnostic strings and job logs', () => {
    const token = 'ss_live_secret_token_987654321';
    expect(
      redactServerSurfSenseToken(`Request failed with ${token} and retry ${token}`, token)
    ).toBe(
      'Request failed with [REDACTED_SURFSENSE_TOKEN] and retry [REDACTED_SURFSENSE_TOKEN]'
    );
    expect(redactServerSurfSenseToken('no token present', '')).toBe('no token present');
  });

  it('enforces method and route allowlist on /api/surfsense/* proxy dispatcher', async () => {
    const transport = createServerSideSurfSenseReadOnlyTransport({
      getToken: () => undefined,
      fetchImpl: vi.fn(async (input) => {
        const url = String(input);
        if (url.endsWith('/health')) {
          return new Response(JSON.stringify({ status: 'ok', version: '2.4.0' }), {
            status: 200,
          });
        }
        if (url.endsWith('/workspaces')) {
          return new Response(
            JSON.stringify({ workspaces: [{ id: 'uor-offline-foundry', name: 'uor-offline-foundry' }] }),
            { status: 200 }
          );
        }
        if (url.endsWith('/documents')) {
          return new Response(JSON.stringify({ documents: [] }), { status: 200 });
        }
        if (url.endsWith('/egress')) {
          return new Response(JSON.stringify({ rules: [] }), { status: 200 });
        }
        if (url.endsWith('/job-runs')) {
          return new Response(JSON.stringify({ job_runs: [] }), { status: 200 });
        }
        return new Response('not found', { status: 404 });
      }) as typeof fetch,
    });

    // Allowed GET routes
    expect((await dispatchSurfSenseProxyRoute({ method: 'GET', url: '/api/surfsense/health', transport })).statusCode).toBe(200);
    expect((await dispatchSurfSenseProxyRoute({ method: 'GET', url: '/api/surfsense/workspaces', transport })).statusCode).toBe(200);
    expect((await dispatchSurfSenseProxyRoute({ method: 'GET', url: '/api/surfsense/documents?workspaceId=uor-offline-foundry', transport })).statusCode).toBe(200);
    expect((await dispatchSurfSenseProxyRoute({ method: 'GET', url: '/api/surfsense/egress', transport })).statusCode).toBe(200);
    expect((await dispatchSurfSenseProxyRoute({ method: 'GET', url: '/api/surfsense/jobs', transport })).statusCode).toBe(200);

    // Unknown route -> 404
    expect((await dispatchSurfSenseProxyRoute({ method: 'GET', url: '/api/surfsense/arbitrary/exec', transport })).statusCode).toBe(404);

    // Non-GET on read-only endpoints -> 405
    expect((await dispatchSurfSenseProxyRoute({ method: 'POST', url: '/api/surfsense/documents', transport })).statusCode).toBe(405);
    expect((await dispatchSurfSenseProxyRoute({ method: 'DELETE', url: '/api/surfsense/jobs/j1', transport })).statusCode).toBe(405);
    expect((await dispatchSurfSenseProxyRoute({ method: 'PUT', url: '/api/surfsense/egress', transport })).statusCode).toBe(405);

    // GET on intake/validate -> 405
    expect((await dispatchSurfSenseProxyRoute({ method: 'GET', url: '/api/surfsense/intake/validate', transport })).statusCode).toBe(405);

    // POST on intake/validate with valid payload -> 200 with sideEffectsExecuted: false
    const okRes = await dispatchSurfSenseProxyRoute({
      method: 'POST',
      url: '/api/surfsense/intake/validate',
      rawBody: JSON.stringify(VALID_INTAKE),
      transport,
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body.valid).toBe(true);
    expect(okRes.body.sideEffectsExecuted).toBe(false);
    expect(okRes.body.outcome).toBe('LIVE VALIDATION');
  });

  it('rejects malformed intake payloads, oversized bodies, wrong workspace, forbidden override keys, and bad source packages', () => {
    expect(MAX_INTAKE_VALIDATE_BODY_BYTES).toBe(64 * 1024);

    // Oversized body -> 413
    const huge = JSON.stringify({ ...VALID_INTAKE, purpose: 'x'.repeat(MAX_INTAKE_VALIDATE_BODY_BYTES + 10) });
    const hugeRes = validateAndSanitizeIntakeProxyRequest(huge);
    expect(hugeRes.ok).toBe(false);
    if (!hugeRes.ok) {
      expect(hugeRes.httpStatus).toBe(413);
      expect(hugeRes.code).toBe('PAYLOAD_TOO_LARGE');
    }

    // Forbidden override key -> 400
    const overrideRes = validateAndSanitizeIntakeProxyRequest({
      ...VALID_INTAKE,
      scriptPath: 'u/evil/shell',
    });
    expect(overrideRes.ok).toBe(false);
    if (!overrideRes.ok) {
      expect(overrideRes.code).toBe('FORBIDDEN_SCRIPT_OVERRIDE');
    }

    // Wrong workspace -> 403
    const wsRes = validateAndSanitizeIntakeProxyRequest({
      workspace: 'unauthorized-ws',
      input: VALID_INTAKE,
    });
    expect(wsRes.ok).toBe(false);
    if (!wsRes.ok) {
      expect(wsRes.httpStatus).toBe(403);
      expect(wsRes.code).toBe('UNAUTHORIZED_WORKSPACE');
    }

    // Unknown extra field -> 400
    const unknownFieldRes = validateAndSanitizeIntakeProxyRequest({
      ...VALID_INTAKE,
      extraUntrustedField: 123,
    });
    expect(unknownFieldRes.ok).toBe(false);
    if (!unknownFieldRes.ok) {
      expect(unknownFieldRes.code).toBe('MALFORMED_PAYLOAD');
    }

    // Source package path traversal & bad digest rejection
    const mapped = mapEngineeringIntakeFormToValidationInput(VALID_INTAKE, {
      schema: 'uor.foundry.source-package.v1',
      packageId: 'pkg-1',
      packageClassification: 'UNVERIFIED_AUTHORED_SOURCE_PACKAGE',
      isHoloArchive: false,
      reviewConfirmed: true,
      targetWorkspace: ALLOWED_LOCAL_WORKSPACE,
      packageDigestSha256: 'a'.repeat(64),
      lockfileRefs: ['prismpm.lock'],
      files: [{ path: '../escape/evil.lex.tex', sha256: 'b'.repeat(64) }],
    });
    const traversalEval = evaluateLocalIntakeValidation(mapped);
    expect(traversalEval.valid).toBe(false);
    expect(traversalEval.sideEffectsExecuted).toBe(false);
    expect(traversalEval.errors.sourcePackage).toContain('Unsafe source package path');

    const badDigestEval = evaluateLocalIntakeValidation({
      ...VALID_INTAKE,
      sourcePackage: {
        schema: 'uor.foundry.source-package.v1',
        packageId: 'pkg-2',
        packageClassification: 'UNVERIFIED_AUTHORED_SOURCE_PACKAGE',
        isHoloArchive: false,
        reviewConfirmed: true,
        targetWorkspace: ALLOWED_LOCAL_WORKSPACE,
        packageDigestSha256: 'not-a-sha256',
        lockfileRefs: [],
        files: [],
      },
    });
    expect(badDigestEval.valid).toBe(false);
    expect(badDigestEval.errors.sourcePackage).toContain('Invalid packageDigestSha256');
  });

  it('rejects duplicate, stale, and wrong-workspace job responses and preserves evidence stage classification', async () => {
    const token = 'ss_test_token_123';
    const responses = [
      {
        artifact_id: 'job-001',
        workspace_id: 'uor-offline-foundry',
        status: 'COMPLETED',
        sequence: 2,
        updated_at: '2026-11-24T10:00:05Z',
        title: 'admin_health_probe',
        logs: [`Token leaked: ${token}`],
      },
      // Duplicate exact response
      {
        artifact_id: 'job-001',
        workspace_id: 'uor-offline-foundry',
        status: 'COMPLETED',
        sequence: 2,
        updated_at: '2026-11-24T10:00:05Z',
        title: 'admin_health_probe',
      },
      // Stale out-of-order regression response
      {
        artifact_id: 'job-001',
        workspace_id: 'uor-offline-foundry',
        status: 'RUNNING',
        sequence: 1,
        updated_at: '2026-11-24T10:00:01Z',
        title: 'admin_health_probe',
      },
      // Unauthorized workspace
      {
        artifact_id: 'job-002',
        workspace_id: 'rogue-workspace',
        status: 'COMPLETED',
        sequence: 1,
        updated_at: '2026-11-24T10:00:05Z',
      },
    ];
    let idx = 0;
    const fetchMock = vi.fn(async (_url, init) => {
      expect(init?.redirect).toBe('error');
      const body = responses[idx++];
      return new Response(JSON.stringify(body), { status: 200 });
    });

    const transport = createServerSideSurfSenseReadOnlyTransport({
      getToken: () => token,
      fetchImpl: fetchMock as typeof fetch,
    });

    const first = await transport.fetchJobById('job-001');
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.record.logs[0]).toContain('[REDACTED_SURFSENSE_TOKEN]');
      expect(first.record.logs[0]).not.toContain(token);
      expect(classifySurfSenseJobEvidenceStage(first.record)).toBe('BLOCKED');
    }

    const dup = await transport.fetchJobById('job-001');
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.code).toBe('DUPLICATE_JOB_RESPONSE');

    const stale = await transport.fetchJobById('job-001');
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.code).toBe('STALE_JOB_RESPONSE');

    const wrongWs = await transport.fetchJobById('job-002');
    expect(wrongWs.ok).toBe(false);
    if (!wrongWs.ok) expect(wrongWs.code).toBe('AUTH_NOT_VALIDATED');

    const mapped = mapRawSurfSenseJobToRecord({
      id: 'job-map-1',
      workspace_id: 'uor-offline-foundry',
      status: 'READY',
      created_at: '2026-11-24T09:00:00Z',
    });
    expect(mapped.record.state).toBe('COMPLETED');
    expect(mapped.record.isSyntheticFixture).toBe(false);
  });

  it('fails closed in browser proxy transport and connectivity evaluator when unreachable or unvalidated', async () => {
    const transport = createBrowserProxySurfSenseTransport({
      fetchImpl: vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      }) as typeof fetch,
    });
    const service = new FailClosedLocalSurfSenseService('VITE_AUTHENTICATED_LOCAL_PROXY', transport);
    const health = await service.checkRuntimeHealth();
    const evalState = evaluateSurfSenseReadOnlyConnectivity(health);

    expect(evalState.isReadOnlyConnected).toBe(false);
    expect(evalState.primaryBadge).toBe('NOT CONNECTED');
    expect(evalState.availabilityBadge).toBe('UNAVAILABLE');
    expect(evalState.documentIngestStatus).toBe('DISABLED');
    expect(evalState.ragSynthesisStatus).toBe('DISABLED');
    expect(evalState.compilerExecutionStatus).toBe('DISABLED');
    expect(evalState.releaseAuthorityStatus).toBe('RELEASE BLOCKED');
  });

  it('validates canonical command registry manifest and rejects injection or wrong workspace', () => {
    const manifest = buildCanonicalPrismFlowManifest();
    expect(manifest.workspace).toBe(ALLOWED_LOCAL_WORKSPACE);
    expect(FIXED_COMMAND_REGISTRY).toHaveLength(16);

    expect(
      validateFixedRegistryCommand({
        workspace: 'other-ws',
        commandId: 'prismpm_check',
        projectRelativePath: 'examples/Calculator',
        sourceRevision: 'prismpm/main@6c876017',
      }).allowed
    ).toBe(false);

    expect(
      validateFixedRegistryCommand({
        workspace: ALLOWED_LOCAL_WORKSPACE,
        commandId: 'prismpm_check',
        projectRelativePath: '../etc/passwd',
        sourceRevision: 'prismpm/main@6c876017',
      }).allowed
    ).toBe(false);

    expect(
      validateFixedRegistryCommand({
        workspace: ALLOWED_LOCAL_WORKSPACE,
        commandId: 'prismpm_check',
        rawCommandString: 'prismpm check && whoami',
        projectRelativePath: 'examples/Calculator',
        sourceRevision: 'prismpm/main@6c876017',
      }).allowed
    ).toBe(false);
  });
});
