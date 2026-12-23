import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildUniversalCapabilityRegistry,
  CAPABILITY_REGISTRY_SCHEMA,
  analyzeCapabilityCompatibility,
  queryCapabilityRegistry,
} from '../shared/contracts/capabilityRegistry';
import {
  buildDemoExperimentFixtures,
  EXPERIMENT_PROTOCOL_SCHEMA,
  evaluateExperimentTransition,
} from '../shared/contracts/experimentProtocol';
import {
  assertProviderRoleSeparation,
  createKnowledgeExecutionRefusal,
  FOUNDRY_PROVIDER_REGISTRY,
} from '../shared/contracts/foundryProviders';
import { SURFSENSE_TARGET_CONFIG } from '../shared/adapters/surfsenseAdapter';
import { validateServerLoopbackOrigin } from '../shared/adapters/surfsenseLocalReadOnlyAdapter';
import {
  OptionalUnboundWindmillExecutionAdapter,
  validateWindmillLoopbackOrigin,
} from '../shared/adapters/windmillOptionalExecutionAdapter';
import { PINNED_REPOSITORY_MANIFEST } from '../shared/data/toolchainPinManifest';
import {
  INITIAL_APPROVALS,
  INITIAL_ARTIFACTS,
  INITIAL_PROJECTS,
  INITIAL_VERIFICATION_SUITES,
} from '../shared/data/seedFoundryData';
import { migrateWorkspaceSnapshot } from '../shared/services/durableLocalStore';

describe('Modular Foundry Providers, Loopback Port Enforcement, Capability Registry, Experiment Protocol & Offline Qualification', () => {
  it('enforces strict loopback origin, exact port, and rejects credentials/query/hash/path for SurfSense (:8000) and optional Windmill (:8080)', () => {
    // SurfSense (:8000)
    expect(validateServerLoopbackOrigin('http://127.0.0.1:8000')).toBe('http://127.0.0.1:8000');
    expect(validateServerLoopbackOrigin('http://localhost:8000')).toBe('http://localhost:8000');
    expect(() => validateServerLoopbackOrigin('http://127.0.0.1:8080')).toThrow(/unexpected port/);
    expect(() => validateServerLoopbackOrigin('http://127.0.0.1:9999')).toThrow(/unexpected port/);
    expect(() => validateServerLoopbackOrigin('http://127.0.0.1')).toThrow(/unexpected port/);
    expect(() => validateServerLoopbackOrigin('http://user:pass@127.0.0.1:8000')).toThrow(/credential-bearing/);
    expect(() => validateServerLoopbackOrigin('http://127.0.0.1:8000/api')).toThrow(/extra path/);
    expect(() => validateServerLoopbackOrigin('http://127.0.0.1:8000?x=1')).toThrow(/extra path/);
    expect(() => validateServerLoopbackOrigin('http://127.0.0.1:8000#frag')).toThrow(/extra path/);
    expect(() => validateServerLoopbackOrigin('https://127.0.0.1:8000')).toThrow(/non-loopback/);
    expect(() => validateServerLoopbackOrigin('http://[::1]:8000')).toThrow(/non-loopback/);

    // Optional Windmill (:8080)
    expect(validateWindmillLoopbackOrigin('http://127.0.0.1:8080')).toBe('http://127.0.0.1:8080');
    expect(validateWindmillLoopbackOrigin('http://localhost:8080')).toBe('http://localhost:8080');
    expect(() => validateWindmillLoopbackOrigin('http://127.0.0.1:8000')).toThrow(/unexpected port/);
  });

  it('verifies SurfSense upstream contract sources reference real pinned routers (modules/jobs/router.py, not modules/job_runs/router.py)', () => {
    expect(SURFSENSE_TARGET_CONFIG.pinnedCommitSha).toBe(
      '5d9e1294f59d58e8f037072fff5501885380101c'
    );
    expect(SURFSENSE_TARGET_CONFIG.apiContractSources).toContain(
      'MODSetter/SurfSense: surfsense_local/backend/modules/jobs/router.py'
    );
    expect(SURFSENSE_TARGET_CONFIG.apiContractSources).toContain(
      'MODSetter/SurfSense: surfsense_local/backend/modules/health/router.py'
    );
    expect(SURFSENSE_TARGET_CONFIG.apiContractSources.join('\n')).not.toContain('job_runs/router.py');
  });

  it('separates knowledge, execution, advisory AI, and verification authority roles with fail-closed optional Windmill adapter', async () => {
    const check = assertProviderRoleSeparation(FOUNDRY_PROVIDER_REGISTRY);
    expect(check.valid).toBe(true);
    expect(check.violations).toEqual([]);

    const knowledgeRefusal = createKnowledgeExecutionRefusal('surfsense-local', 'prismpm_verify');
    expect(knowledgeRefusal.ok).toBe(false);
    expect(knowledgeRefusal.code).toBe('KNOWLEDGE_PROVIDER_CANNOT_EXECUTE');
    expect(knowledgeRefusal.sideEffectsExecuted).toBe(false);

    const windmill = new OptionalUnboundWindmillExecutionAdapter();
    expect(windmill.descriptor.role).toBe('execution');
    expect(windmill.descriptor.bindingState).toBe('OPTIONAL_UNBOUND');
    expect(windmill.descriptor.guarantees.executionEnabled).toBe(false);

    const health = await windmill.probeHealth();
    expect(health.reachable).toBe(false);
    expect(health.authenticated).toBe(false);
    expect(health.bindingState).toBe('OPTIONAL_UNBOUND');

    const dispatch = await windmill.dispatchExecution({
      workspace: 'uor-offline-foundry',
      operationId: 'prismpm_build_locked',
      projectId: 'proj-prism-calc',
      sourceRevision: 'prismpm/main@6c876017',
      args: ['examples/Calculator'],
    });
    expect(dispatch.ok).toBe(false);
    expect(dispatch.code).toBe('EXECUTION_DISABLED_OPTIONAL_ADAPTER');
    expect(dispatch.sideEffectsExecuted).toBe(false);

    const wrongWs = await windmill.listJobs('other-workspace');
    expect(wrongWs.ok).toBe(false);
    if (!wrongWs.ok) expect(wrongWs.code).toBe('WRONG_WORKSPACE');
  });

  it('builds Universal Capability Registry covering all 10 pinned repos, optional Windmill, and migrated Verdant AQM AQ-01..AQ-23 with exact discrepancy flags', () => {
    expect(CAPABILITY_REGISTRY_SCHEMA).toBe('uor.foundry.capability-registry.v1');
    const registry = buildUniversalCapabilityRegistry();

    const pinnedEntries = queryCapabilityRegistry(registry, { family: 'pinned-source-engine' });
    expect(pinnedEntries).toHaveLength(PINNED_REPOSITORY_MANIFEST.length);

    const windmillEntries = queryCapabilityRegistry(registry, {
      providerRole: 'execution',
      sourceId: 'windmill-local',
    });
    expect(windmillEntries).toHaveLength(1);
    expect(windmillEntries[0].maturity).toBe('registered');
    expect(windmillEntries[0].executionEnabled).toBe(false);

    const verdantFlagged = queryCapabilityRegistry(registry, {
      family: 'verdant-aqm',
      discrepancyOnly: true,
    });
    expect(verdantFlagged).toHaveLength(14);

    // No entry falsely marked qualified or released
    expect(registry.some((e) => e.maturity === 'qualified' || e.maturity === 'released')).toBe(false);

    const compat = analyzeCapabilityCompatibility(registry, 'verdant-aqm:AQ-07');
    expect(compat.found).toBe(true);
    expect(compat.hasDiscrepancy).toBe(true);
    expect(compat.missingDependencies).toEqual([]);
    expect(compat.canExecuteInBrowser).toBe(false);
    expect(compat.qualifiedForRelease).toBe(false);
  });

  it('enforces Universal Experiment Protocol lifecycle, rejects knowledge execution & demo qualification, and preserves evidence on negative outcomes', () => {
    expect(EXPERIMENT_PROTOCOL_SCHEMA).toBe('uor.foundry.experiment-protocol.v1');
    const fixtures = buildDemoExperimentFixtures();
    expect(fixtures.length).toBe(6);

    const exp = fixtures[0];
    // Cannot jump straight from SPECIFIED to EXECUTED
    const jump = evaluateExperimentTransition({
      record: exp,
      targetState: 'EXECUTED',
      executionProviderQualified: true,
      hasIndependentVerificationReceipt: false,
      hasCleanRoomReplayReceipt: false,
      reason: 'skip attempt',
    });
    expect(jump.allowed).toBe(false);
    expect(jump.refusalCode).toBe('INVALID_LIFECYCLE_JUMP');

    // SurfSense (knowledge provider) refused as execution provider
    const surfExec = evaluateExperimentTransition({
      record: { ...exp, state: 'READY', executionProviderId: 'surfsense-local' },
      targetState: 'EXECUTED',
      executionProviderQualified: true,
      hasIndependentVerificationReceipt: false,
      hasCleanRoomReplayReceipt: false,
      reason: 'bad provider',
    });
    expect(surfExec.allowed).toBe(false);
    expect(surfExec.refusalCode).toBe('KNOWLEDGE_CANNOT_EXECUTE');

    // Execution disabled while executionEnabled === false
    const disabledExec = evaluateExperimentTransition({
      record: { ...exp, state: 'READY' },
      targetState: 'EXECUTED',
      executionProviderQualified: true,
      hasIndependentVerificationReceipt: false,
      hasCleanRoomReplayReceipt: false,
      reason: 'attempt exec',
    });
    expect(disabledExec.allowed).toBe(false);
    expect(disabledExec.refusalCode).toBe('EXECUTION_PROVIDER_DISABLED');

    // Demo fixture can never qualify
    const demoQual = evaluateExperimentTransition({
      record: { ...exp, state: 'REPRODUCED' },
      targetState: 'QUALIFIED',
      executionProviderQualified: true,
      hasIndependentVerificationReceipt: true,
      hasCleanRoomReplayReceipt: true,
      reason: 'demo qualify attempt',
    });
    expect(demoQual.allowed).toBe(false);
    expect(demoQual.refusalCode).toBe('DEMO_FIXTURE_CANNOT_QUALIFY');

    // Non-destructive REFUTED preserves all attached evidence records
    const withEvidence = {
      ...exp,
      state: 'EVALUATED' as const,
      evidence: [
        {
          evidenceId: 'ev-1',
          sha256Digest: 'a'.repeat(64),
          origin: 'DEMO_FIXTURE' as const,
          recordedAt: '2026-12-22T00:00:00Z',
          note: 'Synthetic fixture observation',
        },
      ],
    };
    const refuted = evaluateExperimentTransition({
      record: withEvidence,
      targetState: 'REFUTED',
      executionProviderQualified: false,
      hasIndependentVerificationReceipt: false,
      hasCleanRoomReplayReceipt: false,
      reason: 'Hypothesis falsified',
    });
    expect(refuted.allowed).toBe(true);
    expect(refuted.resultingState).toBe('REFUTED');
    expect(refuted.preservedEvidenceCount).toBe(1);
  });

  it('maintains backwards compatibility with legacy persisted snapshots including prior Windmill metadata', () => {
    const legacySnapshot = {
      schemaVersion: 1,
      projects: INITIAL_PROJECTS.map((p) => ({
        ...p,
        legacyWindmillJobId: 'wm-legacy-001',
      })),
      conversations: [],
      previews: {},
      checkpoints: [],
      activeProjectId: INITIAL_PROJECTS[0].id,
      artifacts: INITIAL_ARTIFACTS,
      verifications: INITIAL_VERIFICATION_SUITES,
      approvals: INITIAL_APPROVALS,
    };

    const migrated = migrateWorkspaceSnapshot(legacySnapshot);
    expect(migrated.snapshot).not.toBeNull();
    if (!migrated.snapshot) {
      throw new Error('Expected migrated snapshot to be non-null');
    }
    expect(migrated.snapshot.schemaVersion).toBe(2);
    expect(Array.isArray(migrated.snapshot.projects)).toBe(true);
    const projects = migrated.snapshot.projects ?? [];
    expect(projects.length).toBeGreaterThanOrEqual(INITIAL_PROJECTS.length);
    expect(projects.some((p) => p.id === 'proj-verdant-aqm')).toBe(true);
    expect(projects.some((p) => p.id === 'proj-prism-calc')).toBe(true);
  });

  it('contains zero external Google Fonts dependencies for offline rendering qualification', () => {
    const root = process.cwd();
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const indexCss = fs.readFileSync(path.join(root, 'src/shared/index.css'), 'utf8');
    const dagSvg = fs.readFileSync(
      path.join(root, 'src/shared/components/ArtifactDependencyDag.tsx'),
      'utf8',
    );
    expect(indexHtml).not.toContain('fonts.googleapis.com');
    expect(indexHtml).not.toContain('fonts.gstatic.com');
    expect(indexCss).not.toContain('fonts.googleapis.com');
    expect(indexCss).not.toContain('Plus Jakarta Sans');
    expect(indexCss).not.toContain('JetBrains Mono');
    expect(dagSvg).not.toContain('Plus Jakarta Sans');
    expect(dagSvg).not.toContain('JetBrains Mono');
  });
});
