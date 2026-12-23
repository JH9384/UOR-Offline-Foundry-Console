import '@testing-library/jest-dom/vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EVIDENCE_POLICY_VERSION,
  EVIDENCE_PROTOCOL_SCHEMA,
  type EvidenceReceipt,
  lookupAuthorityTokenSync,
  signReceiptHmac,
  validateReceiptInAuthorityBoundary,
} from '../shared/contracts/evidenceProtocol';
import {
  evaluateExperimentTransition,
  EXPERIMENT_PROTOCOL_SCHEMA,
  type UniversalExperimentRecord,
} from '../shared/contracts/experimentProtocol';
import {
  buildCanonicalFanoGeometryLayout,
  verifyRenderedFanoGeometry,
} from '../shared/instruments/fanoGeometryLayout';
import { runFanoHeawoodFullAnalysis } from '../shared/instruments/fanoHeawoodAutomaton';
import { FANO_SOURCE_PIN } from '../shared/instruments/fanoPlaneInstrument';
import {
  buildFanoQuotientAnalysis,
  queryQuotientReachability,
} from '../shared/instruments/fanoQuotientInstrument';
import {
  runTransformationAlgebraAnalysis,
} from '../shared/instruments/fanoTransformationAlgebra';
import {
  buildCanonicalMazePuzzles,
  buildResearchDynamicsMetrics,
  replayAndVerifyMazeCertificate,
  verifyMazePuzzleBfs,
} from '../shared/instruments/fanoMazeEngine';
import { MathMazeView } from '../shared/components/views/MathMazeView';

const TEST_SECRET = 'phase3c-authority-boundary-test-secret-32b';

function makeSignedReceiptTemplate(): EvidenceReceipt {
  return {
    schema: EVIDENCE_PROTOCOL_SCHEMA,
    receiptId: 'rcpt-3c-001',
    evidenceClass: 'INDEPENDENT_REPLAY',
    experimentId: 'EXP-3C-01',
    capabilityId: 'instrument:fano-quotient-gl32',
    providerId: 'windmill-local',
    providerRole: 'execution',
    sourceRevision: FANO_SOURCE_PIN,
    inputDigest: '1'.repeat(64),
    outputDigest: '2'.repeat(64),
    environment: {
      runtimeId: 'node-22-test',
      platform: 'linux',
      arch: 'x64',
      offlineMode: true,
      airGapped: true,
    },
    toolchainVersions: { python3: '3.11' },
    verificationMethod: 'phase3c-cross-validate',
    issuerId: 'uor-independent-verifier',
    issuerRole: 'verification_authority',
    auth: { mode: 'HMAC_SHA256_DETACHED' },
    policyVersion: DEFAULT_EVIDENCE_POLICY_VERSION,
    replayLineage: {
      parentReceiptId: 'rcpt-parent',
      replayIndex: 1,
      independentImplementation: true,
      implementationId: 'uor-fano-phase3c-py-ref/v1.0.0',
    },
    revocationState: 'ACTIVE',
    issuedAt: '2026-12-22T00:00:00.000Z',
  };
}

describe('WP1 — Sync Authority Token Receipt Canonical Binding', () => {
  it('rejects a mutated receipt clone even synchronously when paired with a genuine WeakMap token', async () => {
    const signed = await signReceiptHmac(
      makeSignedReceiptTemplate(),
      TEST_SECRET,
      'k-3c',
      '2026-12-22T00:00:00.000Z',
      { allowBrowserTestSymmetricSigning: true }
    );
    const { token } = await validateReceiptInAuthorityBoundary({
      receipt: signed,
      subjectId: 'EXP-3C-01',
      expectation: {
        requireAuthenticatedExternal: true,
        nowIso: '2026-12-22T00:00:00.000Z',
        resolveHmacKey: (id) => (id === 'k-3c' ? TEST_SECRET : undefined),
      },
    });
    expect(token).toBeDefined();
    expect(lookupAuthorityTokenSync(token, signed)).toBeDefined();

    const tamperedClone = { ...signed, outputDigest: 'f'.repeat(64) };
    expect(lookupAuthorityTokenSync(token, tamperedClone)).toBeUndefined();

    const exp: UniversalExperimentRecord = {
      schema: EXPERIMENT_PROTOCOL_SCHEMA,
      experimentId: 'EXP-3C-01',
      title: 'Quotient Replay',
      projectId: 'proj-3c',
      sourceRevision: FANO_SOURCE_PIN,
      capabilityIds: ['instrument:fano-quotient-gl32'],
      executionProviderId: 'windmill-local',
      knowledgeProviderIds: ['surfsense-local'],
      verificationAuthorityId: 'uor-independent-verifier',
      state: 'EVALUATED',
      executionEnabled: false,
      isDemoFixture: false,
      inputSpec: 'GF(2)^14',
      oracleSpec: 'scripts/fano_phase3c_reference_engine.py',
      evidence: [],
    };
    const denied = evaluateExperimentTransition({
      record: exp,
      targetState: 'REPRODUCED',
      receipt: tamperedClone,
      authorityToken: token,
      reason: 'Tampered clone replay test',
    });
    expect(denied.allowed).toBe(false);
    expect(denied.refusalCode).toBe('REPRODUCTION_REQUIRES_CLEAN_ROOM_REPLAY');
  });
});

describe('WP2 — Exact Fano Plane Geometric Rendering & Incidence Verification', () => {
  it('renders 6 exact straight lines and 1 exact circle passing through all incident triples and avoiding non-incident points', () => {
    const base = runFanoHeawoodFullAnalysis();
    const layout = buildCanonicalFanoGeometryLayout(base.structure);
    const check = verifyRenderedFanoGeometry(layout, base.structure);

    expect(check.straightLineCount).toBe(6);
    expect(check.circleLineCount).toBe(1);
    expect(check.allValid).toBe(true);
    expect(check.maxIncidentErrorPx).toBeLessThan(1e-9);
    expect(check.minNonIncidentGapPx).toBeGreaterThan(20);
  });
});

describe('WP3 — GL(3,2) Symmetry Quotient Instrument', () => {
  it('verifies 264 classes, orbit-stabilizer identities, well-defined induced evolution, and exhaustive reachability correspondence', () => {
    const base = runFanoHeawoodFullAnalysis();
    const quotient = buildFanoQuotientAnalysis(base);

    expect(quotient.summary.classCount).toBe(264);
    expect(quotient.summary.totalStatesCovered).toBe(16384);
    expect(quotient.summary.allOrbitStabilizerIdentitiesHold).toBe(true);
    expect(quotient.summary.canonicalRepMinimalityHolds).toBe(true);
    expect(quotient.summary.inducedEvolutionWellDefinedAll16384).toBe(true);
    expect(quotient.summary.inducedEvolutionViolations).toBe(0);
    expect(quotient.summary.reachabilityCorrespondenceSampledPairs).toBe(264 * 264);
    expect(quotient.summary.reachabilityCorrespondenceHolds).toBe(true);
    expect(quotient.summary.isLosslessCompression).toBe(false);

    const orb3 = base.orbitIdTable[3];
    const orb1 = base.orbitIdTable[1];
    const orb0 = base.orbitIdTable[0];
    const reachEven = queryQuotientReachability(quotient, orb3, orb0, base);
    expect(reachEven.reachableInQuotient).toBe(true);
    expect(reachEven.liftedExactWitnessExists).toBe(true);
    expect(reachEven.steps).toBe(2);
    const reachOdd = queryQuotientReachability(quotient, orb1, orb0, base);
    expect(reachOdd.reachableInQuotient).toBe(false);
  });
});

describe('WP4 — Transformation Algebra & Finite Operator Monoid', () => {
  it('analyzes all 10 named operators and computes exact closed monoid <A> plus bounded core monoid', async () => {
    const algebra = await runTransformationAlgebraAnalysis();
    expect(algebra.transforms).toHaveLength(10);

    const byId = new Map(algebra.transforms.map((t) => [t.id, t]));
    expect(byId.get('I')?.invertible).toBe(true);
    expect(byId.get('A')?.linearRank).toBe(8);
    expect(byId.get('A')?.equivariantUnderGL32).toBe(true);
    expect(byId.get('P_PTS')?.linearRank).toBe(7);
    expect(byId.get('P_PTS')?.equivariantUnderGL32).toBe(true);
    expect(byId.get('T_P0')?.isAffine).toBe(true);
    expect(byId.get('T_P0')?.invertible).toBe(true);
    expect(byId.get('T_ALL')?.equivariantUnderGL32).toBe(true);

    // Since A^4 = A^2, <A> = {I, A, A^2, A^3} has exact order 4 and closes completely
    expect(algebra.monoidA.complete).toBe(true);
    expect(algebra.monoidA.truncated).toBe(false);
    expect(algebra.monoidA.elementCount).toBe(4);
    expect(algebra.monoidCore.elementCount).toBeGreaterThan(4);
    expect(algebra.monoidCore.elementCount).toBeLessThanOrEqual(algebra.monoidCore.maxElements);
  });
});

describe('WP5 & WP6 — Constrained Math Maze BFS Verification & Research Dynamics', () => {
  it('verifies solvability, minimum path lengths, replay certificates, and impossible Garden-of-Eden obstruction witness', () => {
    const base = runFanoHeawoodFullAnalysis();
    const quotient = buildFanoQuotientAnalysis(base);
    const puzzles = buildCanonicalMazePuzzles(base, quotient);

    for (const p of puzzles) {
      const bfs = verifyMazePuzzleBfs(p, base);
      expect(bfs.solvable).toBe(p.expectSolvable);
      if (p.expectSolvable) {
        expect(bfs.minimumPathLength).not.toBeNull();
        const replay = replayAndVerifyMazeCertificate(
          p,
          bfs.shortestActionSequence,
          base,
          undefined,
          bfs.minimumPathLength
        );
        expect(replay.valid).toBe(true);
        expect(replay.certificate.solved).toBe(true);
      } else {
        expect(bfs.obstructionWitness).toContain('UNREACHABLE');
      }
    }

    const metrics = buildResearchDynamicsMetrics({ state: 1, base });
    expect(metrics.every((m) => m.classification === 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL')).toBe(true);
  });
});

describe('WP7 — Three-Mode Operator UI (Lab, Constrained Maze, Research)', () => {
  it('switches cleanly between Mathematical Laboratory, Constrained Math Maze, and Research & Verification', async () => {
    render(React.createElement(MathMazeView));

    // Mode 1: Laboratory
    expect(screen.getByTestId('mode-panel-lab')).toBeVisible();
    expect(screen.getByTestId('fano-plane-svg')).toBeVisible();
    expect(screen.getByTestId('fano-line-6')).toHaveAttribute('data-line-kind', 'CIRCLE');
    expect(screen.getByTestId('heawood-graph-svg')).toBeVisible();

    // Mode 2: Constrained Math Maze
    fireEvent.click(screen.getByTestId('mode-tab-maze'));
    expect(screen.getByTestId('mode-panel-maze')).toBeVisible();
    fireEvent.click(screen.getByTestId('maze-action-DOOR_A'));
    fireEvent.click(screen.getByTestId('maze-action-DOOR_A'));
    expect(screen.getByText(/GOAL REACHED/i)).toBeVisible();

    // Mode 3: Research & Verification
    fireEvent.click(screen.getByTestId('mode-tab-research'));
    expect(screen.getByTestId('mode-panel-research')).toBeVisible();
    expect(screen.getByText(/6 straight \+ 1 circle/i)).toBeVisible();
    expect(screen.getByText(/WP3 — Symmetry Quotient V \/ GL\(3,2\)/i)).toBeVisible();
    await waitFor(() => {
      expect(screen.getAllByText(/COMPLETE CLOSURE/i).length).toBe(2);
    });
  });
});
