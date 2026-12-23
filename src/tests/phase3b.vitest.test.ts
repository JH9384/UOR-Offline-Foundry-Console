import '@testing-library/jest-dom/vitest';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EVIDENCE_POLICY_VERSION,
  EVIDENCE_PROTOCOL_SCHEMA,
  type EvidenceReceipt,
  signReceiptHmac,
  validateReceiptInAuthorityBoundary,
  verifyAuthorityValidationToken,
} from '../shared/contracts/evidenceProtocol';
import {
  evaluateExperimentTransition,
  evaluateExperimentTransitionAuthorized,
  EXPERIMENT_PROTOCOL_SCHEMA,
  type UniversalExperimentRecord,
} from '../shared/contracts/experimentProtocol';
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
  buildFanoHeawoodEvidenceManifest,
  buildFanoHeawoodInteropChain,
  findForwardPathCertificate,
  getPredecessors,
  inspectState,
  runFanoHeawoodFullAnalysis,
} from '../shared/instruments/fanoHeawoodAutomaton';
import {
  FANO_PLANE_OBJECT_DESCRIPTOR,
  FANO_SOURCE_PIN,
} from '../shared/instruments/fanoPlaneInstrument';
import { MathMazeView } from '../shared/components/views/MathMazeView';

const TEST_SECRET = 'phase3b-authority-boundary-test-secret-32b';
const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);

function makeReceipt(overrides: Partial<EvidenceReceipt> = {}): EvidenceReceipt {
  return {
    schema: EVIDENCE_PROTOCOL_SCHEMA,
    receiptId: 'rcpt-3b-001',
    evidenceClass: 'INDEPENDENT_REPLAY',
    experimentId: 'EXP-3B-01',
    capabilityId: 'instrument:fano-heawood-parity-automaton',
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
    toolchainVersions: { 'uor-fano-heawood-ts-ref': '1.0.0', python3: '3.11' },
    verificationMethod: 'gf2-exhaustive-16384',
    issuerId: 'uor-independent-verifier',
    issuerRole: 'verification_authority',
    auth: { mode: 'HMAC_SHA256_DETACHED' },
    policyVersion: DEFAULT_EVIDENCE_POLICY_VERSION,
    replayLineage: {
      parentReceiptId: 'rcpt-parent-0',
      replayIndex: 1,
      independentImplementation: true,
      implementationId: 'uor-fano-heawood-py-ref/v1.0.0',
    },
    revocationState: 'ACTIVE',
    issuedAt: '2026-12-22T00:00:00.000Z',
    ...overrides,
  };
}

describe('WP2 — Evidence Authority Correction (Unforgeable Token Boundary)', () => {
  it('rejects fabricated validation results, cloned tokens, substituted subjects, tampered digests, stale tokens, and revoked receipts', async () => {
    const signed = await signReceiptHmac(
      makeReceipt(),
      TEST_SECRET,
      'k-3b',
      '2026-12-22T00:00:00.000Z',
      { allowBrowserTestSymmetricSigning: true }
    );
    const issuedAt = '2026-12-22T00:00:00.000Z';
    const { token } = await validateReceiptInAuthorityBoundary({
      receipt: signed,
      subjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      expectation: {
        requireAuthenticatedExternal: true,
        nowIso: issuedAt,
        resolveHmacKey: (id) => (id === 'k-3b' ? TEST_SECRET : undefined),
      },
    });
    expect(token).toBeDefined();

    // 1. Fabricated plain object token rejected
    const fakeRes = await verifyAuthorityValidationToken({
      token: { ...token },
      receipt: signed,
      expectedSubjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      nowIso: issuedAt,
    });
    expect(fakeRes.ok).toBe(false);
    expect(fakeRes.failureCode).toBe('FORGED_OR_UNISSUED_TOKEN');

    // 2. Substituted mathematical descriptor / subject rejected
    const wrongSubject = await verifyAuthorityValidationToken({
      token,
      receipt: signed,
      expectedSubjectId: REFERENCE_MATHEMATICAL_OBJECTS[0].objectId,
      nowIso: issuedAt,
    });
    expect(wrongSubject.ok).toBe(false);
    expect(wrongSubject.failureCode).toBe('SUBJECT_BINDING_MISMATCH');

    // 3. Modified receipt digest rejected
    const tamperedReceipt = { ...signed, outputDigest: 'c'.repeat(64) };
    const digestMismatch = await verifyAuthorityValidationToken({
      token,
      receipt: tamperedReceipt,
      expectedSubjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      nowIso: issuedAt,
    });
    expect(digestMismatch.ok).toBe(false);
    expect(digestMismatch.failureCode).toBe('RECEIPT_DIGEST_MISMATCH');

    // 4. Stale validation token rejected
    const stale = await verifyAuthorityValidationToken({
      token,
      receipt: signed,
      expectedSubjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      nowIso: '2026-12-22T01:00:00.000Z',
    });
    expect(stale.ok).toBe(false);
    expect(stale.failureCode).toBe('STALE_VALIDATION_TOKEN');

    // 5. Revoked receipt rejected even with genuine token
    const revoked = await verifyAuthorityValidationToken({
      token,
      receipt: signed,
      expectedSubjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      revokedReceiptIds: new Set([signed.receiptId]),
      nowIso: issuedAt,
    });
    expect(revoked.ok).toBe(false);
    expect(revoked.failureCode).toBe('RECEIPT_REVOKED');

    // 6. Policy & issuer binding mismatches rejected
    const wrongPolicy = await verifyAuthorityValidationToken({
      token,
      receipt: signed,
      expectedSubjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      expectedPolicyVersion: 'uor.policy.v999',
      nowIso: issuedAt,
    });
    expect(wrongPolicy.ok).toBe(false);
    expect(wrongPolicy.failureCode).toBe('POLICY_VERSION_MISMATCH');

    const wrongIssuer = await verifyAuthorityValidationToken({
      token,
      receipt: signed,
      expectedSubjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
      expectedIssuerId: 'other-issuer',
      nowIso: issuedAt,
    });
    expect(wrongIssuer.ok).toBe(false);
    expect(wrongIssuer.failureCode).toBe('ISSUER_BINDING_MISMATCH');

    // 7. Substituted descriptor rejected inside evaluateAuthenticatedMathQualification
    const substitutedQual = await evaluateAuthenticatedMathQualification({
      descriptor: REFERENCE_MATHEMATICAL_OBJECTS[0],
      receipt: signed,
      authorityToken: token,
      expectation: { nowIso: issuedAt },
    });
    expect(substitutedQual.failureCode).toBe('SUBJECT_BINDING_MISMATCH');
    expect(substitutedQual.tier).toBe('DECLARED');

    // 8. Forged plain token rejected by morphism witness verification
    const forgedWitness = await verifyEvidenceBoundMorphismWitness({
      source: FANO_PLANE_OBJECT_DESCRIPTOR,
      target: REFERENCE_MATHEMATICAL_OBJECTS[0],
      witness: {
        witnessId: 'w-forged',
        sourceObjectId: FANO_PLANE_OBJECT_DESCRIPTOR.objectId,
        targetObjectId: REFERENCE_MATHEMATICAL_OBJECTS[0].objectId,
        morphismKind: 'ISOMORPHISM',
        verified: true,
        proofReference: 'spoofed',
      },
      receipt: signed,
      authorityToken: { ...token! },
    });
    expect(forgedWitness.equivalent).toBe(false);
    expect(forgedWitness.failureCode).toBe('FORGED_OR_UNISSUED_TOKEN');

    // 9. Experiment transition rejects unrelated receipt & forged token
    const expRecord: UniversalExperimentRecord = {
      schema: EXPERIMENT_PROTOCOL_SCHEMA,
      experimentId: 'EXP-DIFFERENT-99',
      title: 'Unrelated Experiment',
      projectId: 'proj-3b',
      sourceRevision: FANO_SOURCE_PIN,
      capabilityIds: ['instrument:fano-heawood-parity-automaton'],
      executionProviderId: 'windmill-local',
      knowledgeProviderIds: ['surfsense-local'],
      verificationAuthorityId: 'uor-independent-verifier',
      state: 'EVALUATED',
      executionEnabled: false,
      isDemoFixture: false,
      inputSpec: 'GF(2)^14',
      oracleSpec: 'scripts/fano_heawood_reference_engine.py',
      evidence: [],
    };
    const syncSpoof = evaluateExperimentTransition({
      record: expRecord,
      targetState: 'REPRODUCED',
      receipt: signed,
      authorityToken: { ...token! },
      reason: 'Attempt spoof',
    });
    expect(syncSpoof.allowed).toBe(false);
    expect(syncSpoof.refusalCode).toBe('REPRODUCTION_REQUIRES_CLEAN_ROOM_REPLAY');

    const authUnrelated = await evaluateExperimentTransitionAuthorized({
      record: expRecord,
      targetState: 'REPRODUCED',
      receipt: signed,
      expectation: {
        nowIso: issuedAt,
        resolveHmacKey: (id) => (id === 'k-3b' ? TEST_SECRET : undefined),
      },
      reason: 'Attempt unrelated receipt',
    });
    expect(authUnrelated.allowed).toBe(false);
    expect(authUnrelated.refusalCode).toBe('REPRODUCTION_REQUIRES_CLEAN_ROOM_REPLAY');
  });
});

describe('WP3, WP4 & WP5 — Fano-Heawood Parity Automaton, Symmetry & Interop', () => {
  it('exhaustively verifies all 14 analytical hypotheses across 16,384 states and 168 automorphisms', async () => {
    const analysis = runFanoHeawoodFullAnalysis();
    expect(analysis.allHypothesesHold).toBe(true);
    expect(analysis.obstructions).toHaveLength(0);
    expect(analysis.matrices).toEqual({
      rankB: 4,
      rankA: 8,
      rankA2: 2,
      a4EqualsA2: true,
    });
    expect(analysis.dynamics.imageSize).toBe(256);
    expect(analysis.dynamics.kernelSize).toBe(64);
    expect(analysis.dynamics.gardenOfEdenCount).toBe(16128);
    expect(analysis.dynamics.recurrentStateCount).toBe(4);
    expect(analysis.dynamics.fixedPoints.length).toBe(2);
    expect(analysis.dynamics.periodTwoCycles.length).toBe(1);
    expect(analysis.dynamics.maxTransientLength).toBe(2);
    expect(analysis.dynamics.transientDistribution).toEqual({ '0': 4, '1': 252, '2': 16128 });

    // WP4: Equivariance, orbits, orbit-stabilizer theorem, separation from trajectories
    expect(analysis.symmetry.automorphismCount).toBe(168);
    expect(analysis.symmetry.equivarianceAll14BasisHolds).toBe(true);
    expect(analysis.symmetry.equivarianceAll16384Holds).toBe(true);
    expect(analysis.symmetry.equivarianceViolations).toBe(0);
    expect(analysis.symmetry.orbitsAreDynamicalTrajectories).toBe(false);
    const orbitSum = analysis.orbitSizes.reduce((acc, s) => acc + s, 0);
    expect(orbitSum).toBe(16384);

    // State inspection & stabilizer theorem |Orb| * |Stab| = 168
    const info = inspectState(analysis, 1);
    expect(info.orbitSize * info.stabilizerSize).toBe(168);
    expect(info.isGardenOfEden).toBe(true);
    expect(getPredecessors(analysis, 1)).toHaveLength(0);
    expect(getPredecessors(analysis, 0)).toHaveLength(64);

    // Path certificate & obstruction witness
    const okCert = findForwardPathCertificate(analysis, 1, info.trajectory[info.trajectory.length - 1]);
    expect(okCert.reachable).toBe(true);
    expect(okCert.certificateKind).toBe('DETERMINISTIC_FORWARD_PATH');
    const goeCert = findForwardPathCertificate(analysis, 0, 1);
    expect(goeCert.reachable).toBe(false);
    expect(goeCert.certificateKind).toBe('NO_PATH_OBSTRUCTION');

    const manifest = await buildFanoHeawoodEvidenceManifest(analysis);
    expect(manifest.origin).toBe('BROWSER_LOCAL_COMPUTATION');
    expect(manifest.transitionsDigestSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(manifest.orbitsDigestSha256).toMatch(/^[0-9a-f]{64}$/);

    // WP5: Full typed mathematical interop chain & planning-only composition
    const chain = buildFanoHeawoodInteropChain();
    expect(chain.length).toBe(5);
    for (const desc of chain) {
      expect(validateMathematicalObjectDescriptor(desc).valid).toBe(true);
    }

    const plan = evaluateCompositionPlan({
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'plan-fano-heawood-chain',
      title: 'Fano PG(2,2) -> Heawood Parity Automaton (Planning-Only)',
      instrumentIds: ['inst:fano-pg22-ref', 'inst:fano-heawood-automaton'],
      edges: [
        {
          edgeId: 'e-fano-to-heawood',
          fromInstrumentId: 'inst:fano-pg22-ref',
          fromPortId: 'incidence-out',
          toInstrumentId: 'inst:fano-heawood-automaton',
          toPortId: 'incidence-in',
        },
      ],
      budget: {
        maxCellBudget: 32768,
        maxStages: 4,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION',
      },
      planningOnly: true,
      executionEnabled: false,
    });
    expect(plan.valid).toBe(true);
    expect(plan.executionEnabled).toBe(false);
  });
});

describe('WP6 — MathMazeView Interactive Traversal UI', () => {
  it('renders dual visualizations, separates deterministic step from player symmetry edit, and surfaces Garden-of-Eden & path certificates', () => {
    render(React.createElement(MathMazeView));
    expect(screen.getByTestId('math-maze-view')).toBeVisible();
    expect(screen.getByTestId('maze-current-state')).toHaveTextContent('1');
    expect(screen.getByTestId('maze-goe-notice')).toBeVisible();
    expect(screen.getByTestId('maze-path-certificate')).toBeVisible();
    expect(screen.getByText(/14\/14 PASS/i)).toBeVisible();

    // Player-selected automorphism transform
    fireEvent.click(screen.getByTestId('maze-apply-symmetry-btn'));
    // Deterministic evolution step A*x
    fireEvent.click(screen.getByTestId('maze-step-forward-btn'));
    // Toggle bit p0 manually
    fireEvent.click(screen.getByTestId('maze-bit-btn-0'));
    expect(screen.getByText(/ORBIT ≠ TRAJECTORY/i)).toBeVisible();
  });
});
