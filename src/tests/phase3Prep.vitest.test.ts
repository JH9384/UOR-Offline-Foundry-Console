import { describe, expect, it } from 'vitest';
import {
  appendJournalEntry,
  canonicalJsonStringify,
  canonicalJsonStringifyStrict,
  createEvidenceJournal,
  createJournalCheckpoint,
  DEFAULT_EVIDENCE_POLICY_VERSION,
  DEFAULT_TRUSTED_ISSUER_BINDINGS,
  EVIDENCE_PROTOCOL_SCHEMA,
  type EvidenceReceipt,
  signReceiptHmac,
  validateEvidenceReceipt,
} from '../shared/contracts/evidenceProtocol';
import {
  evaluateAuthenticatedMathQualification,
  REFERENCE_MATHEMATICAL_OBJECTS,
  validateMathematicalObjectDescriptor,
  verifyEvidenceBoundMorphismWitness,
} from '../shared/contracts/mathematicalObjects';
import {
  COMPOSITION_PLAN_SCHEMA,
  evaluateCompositionPlan,
} from '../shared/contracts/compositionContracts';
import {
  EXPERIMENT_PROTOCOL_SCHEMA,
  evaluateExperimentTransition,
  type UniversalExperimentRecord,
} from '../shared/contracts/experimentProtocol';
import {
  AUTHORIZED_DISCOVERY_NAMESPACES,
  getRecoveryRegistrySummary,
  RESEARCH_INSTRUMENT_RECOVERY_REGISTRY,
} from '../shared/contracts/instrumentRecoveryRegistry';
import {
  buildCanonicalFanoPlane,
  buildFanoEvidenceManifest,
  computeFanoAutomorphisms,
  FANO_PLANE_OBJECT_DESCRIPTOR,
  FANO_SOURCE_PIN,
  verifyFanoAxioms,
} from '../shared/instruments/fanoPlaneInstrument';

const TEST_HMAC_SECRET = 'phase3-test-only-hmac-secret-key-32bytes';
const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);

function makeActiveReceipt(overrides: Partial<EvidenceReceipt> = {}): EvidenceReceipt {
  return {
    schema: EVIDENCE_PROTOCOL_SCHEMA,
    receiptId: 'rcpt-phase3-001',
    evidenceClass: 'LOCAL_EXECUTION',
    experimentId: 'EXP-FANO-PG22-01',
    capabilityId: 'instrument:fano-pg22',
    providerId: 'windmill-local',
    providerRole: 'execution',
    sourceRevision: FANO_SOURCE_PIN,
    inputDigest: SHA_A,
    outputDigest: SHA_B,
    environment: {
      runtimeId: 'node-22-test',
      platform: 'linux',
      arch: 'x64',
      offlineMode: true,
      airGapped: true,
    },
    toolchainVersions: { 'uor-fano-ts-ref': '1.0.0', python3: '3.11' },
    verificationMethod: 'gf2-exact-cross-validation',
    issuerId: 'uor-independent-verifier',
    issuerRole: 'verification_authority',
    auth: { mode: 'HMAC_SHA256_DETACHED' },
    policyVersion: DEFAULT_EVIDENCE_POLICY_VERSION,
    replayLineage: {
      replayIndex: 0,
      independentImplementation: true,
      implementationId: 'uor-fano-ts-ref/v1.0.0',
    },
    revocationState: 'ACTIVE',
    issuedAt: '2026-12-22T00:00:00.000Z',
    ...overrides,
  };
}

describe('Phase 3 Preparation — Research Recovery Registry', () => {
  it('covers all 11 initial research families with expanded JH9384 discovery and zero executionEnabled', () => {
    expect(AUTHORIZED_DISCOVERY_NAMESPACES).toContain('JH9384');
    expect(AUTHORIZED_DISCOVERY_NAMESPACES).toContain('historical_archive');
    expect(AUTHORIZED_DISCOVERY_NAMESPACES).toContain('owner_source_manifest');

    const summary = getRecoveryRegistrySummary();
    expect(summary.totalFamilies).toBe(11);
    expect(summary.executionEnabledCount).toBe(0);
    expect(summary.driftFlaggedCount).toBeGreaterThanOrEqual(1);

    const familyKeys = RESEARCH_INSTRUMENT_RECOVERY_REGISTRY.map((r) => r.familyKey);
    expect(familyKeys).toEqual([
      'prime-engine-modular-arithmetic',
      'fano-plane-finite-projective-geometry',
      'octonion-algebra',
      'shape-computation',
      'field-computation',
      'shannon-capacity-zero-error-info-theory',
      'obstruction-algebra',
      'invariant-escalation-engine',
      'uor-artifact-integrity-framework',
      'verdant-aqm',
      'math-maze',
    ]);

    const verdant = RESEARCH_INSTRUMENT_RECOVERY_REGISTRY.find((r) => r.familyKey === 'verdant-aqm');
    expect(verdant?.driftFlagged).toBe(true);
    expect(verdant?.exactSourceRevisionOrSha256).toBe('14894d5ade9e6d8bb75d6be1efecaf0d27853a8d');
    expect(verdant?.driftNote).toContain('6dff9940b60d3a582164f824214bc6b8af74963b');

    const missing = RESEARCH_INSTRUMENT_RECOVERY_REGISTRY.filter(
      (r) => r.recoveryStatus === 'PENDING_ARCHIVE_OR_MANIFEST'
    );
    expect(missing.length).toBe(4);
    for (const rec of missing) {
      expect(rec.counterexamplesAndKnownLimitations.join(' ')).toMatch(/does NOT imply non-existence|Does NOT imply non-existence/);
    }
  });
});

describe('Phase 3 Preparation — Canonicalization, Protected Trust Bindings & Checkpoints', () => {
  it('rejects ambiguous canonical serialization inputs', () => {
    const circ: Record<string, unknown> = { a: 1 };
    circ.self = circ;
    expect(() => canonicalJsonStringify(circ)).toThrow(/Circular/i);

    const sparse = [1, , 3]; // eslint-disable-line no-sparse-arrays
    expect(() => canonicalJsonStringify(sparse)).toThrow(/Sparse array|undefined/i);
    expect(() => canonicalJsonStringify([1, undefined, 3])).toThrow(/undefined/i);
    expect(() => canonicalJsonStringify(Number.NaN)).toThrow(/Non-finite/i);
    expect(() => canonicalJsonStringify(Number.POSITIVE_INFINITY)).toThrow(/Non-finite/i);
    expect(() => canonicalJsonStringify(() => 1)).toThrow(/function/i);
    expect(() => canonicalJsonStringify(Symbol('x'))).toThrow(/symbol/i);
    expect(() => canonicalJsonStringify(new Date())).toThrow(/Non-plain/i);
    expect(() => canonicalJsonStringify(new Map())).toThrow(/Non-plain/i);
    expect(() => canonicalJsonStringify('\uD800')).toThrow(/surrogate/i);
    expect(() => canonicalJsonStringify({ ['constructor']: 1 })).toThrow(/prototype-pollution/i);
    expect(() => canonicalJsonStringify({ ['e\u0301']: 1, ['\u00e9']: 2 })).toThrow(/collision/i);

    // Strict mode additionally rejects -0, raw BigInt, and undefined object properties
    expect(() => canonicalJsonStringifyStrict({ z: -0 })).toThrow(/Negative zero/i);
    expect(() => canonicalJsonStringifyStrict({ n: 42n })).toThrow(/BigInt/i);
    expect(() => canonicalJsonStringifyStrict({ a: undefined })).toThrow(/Undefined property/i);
  });

  it('keeps DEFAULT_TRUSTED_ISSUER_BINDINGS deeply frozen', () => {
    expect(Object.isFrozen(DEFAULT_TRUSTED_ISSUER_BINDINGS)).toBe(true);
    for (const binding of DEFAULT_TRUSTED_ISSUER_BINDINGS) {
      expect(Object.isFrozen(binding)).toBe(true);
      expect(Object.isFrozen(binding.allowedAuthModes)).toBe(true);
    }
  });

  it('enforces anchored journal checkpoint presence and inclusion when required', async () => {
    const signed = await signReceiptHmac(
      makeActiveReceipt(),
      TEST_HMAC_SECRET,
      'k-test-1',
      '2026-12-22T00:00:00.000Z',
      { allowBrowserTestSymmetricSigning: true }
    );

    const missingAnchor = await validateEvidenceReceipt(signed, {
      requireAuthenticatedExternal: true,
      requireAnchoredCheckpoint: true,
      resolveHmacKey: (id) => (id === 'k-test-1' ? TEST_HMAC_SECRET : undefined),
    });
    expect(missingAnchor.valid).toBe(false);
    expect(missingAnchor.failureCodes).toContain('CHECKPOINT_ANCHOR_REQUIRED');

    let journal = createEvidenceJournal('2026-12-22T00:00:00.000Z');
    const emptyCp = await createJournalCheckpoint(journal, 'cp-0', 'anchor-local', '2026-12-22T00:00:00.000Z');

    journal = await appendJournalEntry(journal, {
      entryId: 'e-1',
      eventType: 'RECEIPT_RECORDED',
      receipt: signed,
      recordedAt: '2026-12-22T00:01:00.000Z',
    });

    const excludedCheck = await validateEvidenceReceipt(signed, {
      requireAuthenticatedExternal: true,
      requireAnchoredCheckpoint: true,
      anchoredCheckpoint: emptyCp,
      journalForCheckpoint: journal,
      resolveHmacKey: (id) => (id === 'k-test-1' ? TEST_HMAC_SECRET : undefined),
    });
    expect(excludedCheck.valid).toBe(false);
    expect(excludedCheck.failureCodes).toContain('CHECKPOINT_ANCHOR_INVALID');

    const cp1 = await createJournalCheckpoint(journal, 'cp-1', 'anchor-local', '2026-12-22T00:02:00.000Z');
    const validAnchored = await validateEvidenceReceipt(signed, {
      requireAuthenticatedExternal: true,
      requireAnchoredCheckpoint: true,
      anchoredCheckpoint: cp1,
      journalForCheckpoint: journal,
      resolveHmacKey: (id) => (id === 'k-test-1' ? TEST_HMAC_SECRET : undefined),
    });
    expect(validAnchored.valid).toBe(true);
    expect(validAnchored.authenticatedExternal).toBe(true);
  });

  it('binds morphism witnesses and math qualification to authenticated evidence instead of caller booleans', async () => {
    const target = REFERENCE_MATHEMATICAL_OBJECTS[0];
    const witness = {
      witnessId: 'w-fano-dual',
      sourceObjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      targetObjectId: target.objectId,
      morphismKind: 'ISOMORPHISM' as const,
      verified: true,
      proofReference: 'caller-boolean-only',
    };

    const unbacked = verifyEvidenceBoundMorphismWitness({
      source: FANO_PLANE_OBJECT_DESCRIPTOR,
      target,
      witness,
    });
    expect(unbacked.equivalent).toBe(false);
    expect(unbacked.tier).toBe('DECLARED');

    const qualDeclared = evaluateAuthenticatedMathQualification({
      descriptor: FANO_PLANE_OBJECT_DESCRIPTOR,
    });
    expect(qualDeclared.tier).toBe('DECLARED');

    const signedReplay = await signReceiptHmac(
      makeActiveReceipt({ evidenceClass: 'INDEPENDENT_REPLAY', replayLineage: { parentReceiptId: 'p0', replayIndex: 1, independentImplementation: true, implementationId: 'uor-fano-py-ref/v1.0.0' } }),
      TEST_HMAC_SECRET,
      'k-test-1',
      '2026-12-22T00:00:00.000Z',
      { allowBrowserTestSymmetricSigning: true }
    );
    const replayValidation = await validateEvidenceReceipt(signedReplay, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: (id) => (id === 'k-test-1' ? TEST_HMAC_SECRET : undefined),
    });
    const backed = verifyEvidenceBoundMorphismWitness({
      source: FANO_PLANE_OBJECT_DESCRIPTOR,
      target,
      witness,
      receipt: signedReplay,
      receiptValidation: replayValidation,
    });
    expect(backed.equivalent).toBe(true);
    expect(backed.tier).toBe('REPRODUCED');
  });
});

describe('Phase 3 Preparation — Fano Plane PG(2,2) Instrument & Contract Interop', () => {
  it('satisfies all projective geometry axioms, Heawood 14/21 girth-6 graph, and |GL(3,2)| = 168', async () => {
    expect(validateMathematicalObjectDescriptor(FANO_PLANE_OBJECT_DESCRIPTOR).valid).toBe(true);

    const structure = buildCanonicalFanoPlane();
    const axioms = verifyFanoAxioms(structure);
    expect(axioms.allAxiomsHold).toBe(true);
    expect(axioms.pointCount).toBe(7);
    expect(axioms.lineCount).toBe(7);
    expect(axioms.heawoodNodes).toBe(14);
    expect(axioms.heawoodEdges).toBe(21);
    expect(axioms.heawoodGirth).toBe(6);
    expect(axioms.selfDualSymmetricIncidence).toBe(true);

    const autos = computeFanoAutomorphisms(structure);
    expect(autos.totalPermutationsChecked).toBe(5040);
    expect(autos.automorphismCount).toBe(168);
    expect(autos.distinctFanoLabelings).toBe(30);
    expect(autos.matchesGl32).toBe(true);

    // Negative check: corrupting a single incidence entry must fail projective axioms
    const corrupted = {
      ...structure,
      incidenceMatrix: structure.incidenceMatrix.map((row, r) =>
        r === 0 ? row.map((v, c) => (c === 0 ? ((v ^ 1) as 0 | 1) : v)) : row
      ),
    };
    expect(verifyFanoAxioms(corrupted).allAxiomsHold).toBe(false);

    const manifest = await buildFanoEvidenceManifest();
    expect(manifest.origin).toBe('BROWSER_LOCAL_COMPUTATION');
    expect(manifest.inputDigestSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.outputDigestSha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('interoperates with ExperimentProtocol and CompositionContracts while keeping execution disabled', () => {
    const comp = evaluateCompositionPlan({
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'plan-fano-planning-only',
      title: 'Fano PG(2,2) Planning-Only Verification',
      instrumentIds: ['inst:fano-pg22-ref'],
      edges: [],
      budget: {
        maxCellBudget: 8192,
        maxStages: 2,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION',
      },
      planningOnly: true,
      executionEnabled: false,
    });
    expect(comp.valid).toBe(true);
    expect(comp.executionEnabled).toBe(false);

    const exp: UniversalExperimentRecord = {
      schema: EXPERIMENT_PROTOCOL_SCHEMA,
      experimentId: 'EXP-FANO-PG22-01',
      title: 'Fano Plane PG(2,2) Exact Incidence & GL(3,2) Check',
      projectId: 'proj-fano-pg22',
      sourceRevision: FANO_SOURCE_PIN,
      capabilityIds: ['instrument:fano-pg22'],
      executionProviderId: 'windmill-local',
      knowledgeProviderIds: ['surfsense-local'],
      verificationAuthorityId: 'uor-independent-verifier',
      state: 'READY',
      executionEnabled: false,
      isDemoFixture: true,
      inputSpec: 'GF(2)^3 \\ {0}',
      oracleSpec: 'scripts/fano_plane_reference_engine.py',
      evidence: [],
    };
    const execAttempt = evaluateExperimentTransition({
      record: exp,
      targetState: 'EXECUTED',
      executionProviderQualified: true,
      reason: 'Attempt unauthorized execution',
    });
    expect(execAttempt.allowed).toBe(false);
    expect(execAttempt.refusalCode).toBe('EXECUTION_PROVIDER_DISABLED');
  });
});
