import { describe, expect, it } from 'vitest';
import {
  appendJournalEntry,
  createEvidenceJournal,
  DEFAULT_EVIDENCE_POLICY_VERSION,
  EVIDENCE_PROTOCOL_SCHEMA,
  type EvidenceReceipt,
  recoverEvidenceJournalFromJson,
  signReceiptHmac,
  validateEvidenceReceipt,
  verifyEvidenceJournalIntegrity,
} from '../shared/contracts/evidenceProtocol';
import {
  assertProviderRoleSeparation,
  authorizeProviderForOperation,
  evaluateClientFlagExecutionAttempt,
  FOUNDRY_PROVIDER_REGISTRY,
  type FoundryProviderDescriptor,
} from '../shared/contracts/foundryProviders';
import { evaluateExperimentTransition, buildDemoExperimentFixtures } from '../shared/contracts/experimentProtocol';
import {
  addRational,
  checkStructuralEquivalence,
  equalRational,
  formatRational,
  mulRational,
  normalizeRational,
  REFERENCE_MATHEMATICAL_OBJECTS,
  validateMathematicalObjectDescriptor,
} from '../shared/contracts/mathematicalObjects';
import {
  buildEcaEvidenceManifest,
  compareEcaEngineManifests,
  createCenteredImpulseState,
  createSeededRandomState,
  runElementaryCa,
  validateEcaConfig,
} from '../shared/instruments/elementaryCellularAutomaton';
import {
  computeEcaDynamicsDescriptor,
  validateResearchDynamicsDescriptor,
} from '../shared/contracts/researchDynamics';
import {
  COMPOSITION_PLAN_SCHEMA,
  evaluateCompositionPlan,
} from '../shared/contracts/compositionContracts';

const TEST_HMAC_KEY = 'uor-test-secret-key-at-least-32-chars!!';
const TEST_KEY_ID = 'test-key-v1';
const DIGEST_A = '1'.repeat(64);
const DIGEST_B = '2'.repeat(64);
const DIGEST_C = '3'.repeat(64);

function makeBaseReceipt(overrides: Partial<EvidenceReceipt> = {}): EvidenceReceipt {
  return {
    schema: EVIDENCE_PROTOCOL_SCHEMA,
    receiptId: 'rcpt-exec-001',
    evidenceClass: 'LOCAL_EXECUTION',
    experimentId: 'EXP-TEST-01',
    capabilityId: 'instrument:eca-1d',
    providerId: 'windmill-local',
    providerRole: 'execution',
    sourceRevision: 'cb55b0194104041fd135d095d76ac0cbc367f7af',
    inputDigest: DIGEST_A,
    outputDigest: DIGEST_B,
    environment: {
      runtimeId: 'mac-studio-local-test',
      platform: 'darwin',
      arch: 'arm64',
      offlineMode: true,
      airGapped: true,
    },
    toolchainVersions: { python: '3.11.2', node: '22.24.0' },
    verificationMethod: 'sha256-canonical-compare',
    issuerId: 'uor-independent-verifier',
    issuerRole: 'verification_authority',
    auth: { mode: 'HMAC_SHA256_DETACHED', keyId: TEST_KEY_ID },
    policyVersion: DEFAULT_EVIDENCE_POLICY_VERSION,
    replayLineage: {
      replayIndex: 0,
      independentImplementation: false,
      implementationId: 'uor-eca-ts-ref/v1.0.0',
    },
    revocationState: 'ACTIVE',
    issuedAt: '2026-12-22T00:00:00.000Z',
    expiresAt: '2028-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Phase 2 — Universal Evidence Protocol & Adversarial Authority Tests', () => {
  const signTestReceipt = (r: EvidenceReceipt) =>
    signReceiptHmac(r, TEST_HMAC_KEY, TEST_KEY_ID, '2026-12-22T00:00:00.000Z', {
      allowBrowserTestSymmetricSigning: true,
    });

  it('accepts a properly signed, bound, active receipt and rejects forged/tampered/expired/revoked/superseded/mismatched receipts', async () => {
    const signed = await signTestReceipt(makeBaseReceipt());
    const resolveKey = (k: string) => (k === TEST_KEY_ID ? TEST_HMAC_KEY : undefined);

    // Valid authenticated external receipt
    const okRes = await validateEvidenceReceipt(signed, {
      experimentId: 'EXP-TEST-01',
      capabilityId: 'instrument:eca-1d',
      sourceRevision: 'cb55b0194104041fd135d095d76ac0cbc367f7af',
      inputDigest: DIGEST_A,
      outputDigest: DIGEST_B,
      policyVersion: DEFAULT_EVIDENCE_POLICY_VERSION,
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
      nowIso: '2026-12-23T00:00:00.000Z',
    });
    expect(okRes.valid).toBe(true);
    expect(okRes.authenticatedExternal).toBe(true);

    // Forged signature (tampered outputDigest after signing)
    const tampered = { ...signed, outputDigest: DIGEST_C };
    const forgedRes = await validateEvidenceReceipt(tampered, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
    });
    expect(forgedRes.valid).toBe(false);
    expect(forgedRes.failureCodes).toContain('SIGNATURE_INVALID');

    // Mismatched experiment, capability, sourceRevision, policyVersion
    const mismatchRes = await validateEvidenceReceipt(signed, {
      experimentId: 'OTHER-EXP',
      capabilityId: 'OTHER-CAP',
      sourceRevision: 'deadbeef',
      policyVersion: 'uor.policy.v99',
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
    });
    expect(mismatchRes.valid).toBe(false);
    expect(mismatchRes.failureCodes).toContain('EXPERIMENT_BINDING_MISMATCH');
    expect(mismatchRes.failureCodes).toContain('CAPABILITY_BINDING_MISMATCH');
    expect(mismatchRes.failureCodes).toContain('SOURCE_REVISION_MISMATCH');
    expect(mismatchRes.failureCodes).toContain('POLICY_VERSION_MISMATCH');

    // Stale / expired
    const expiredRes = await validateEvidenceReceipt(signed, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
      nowIso: '2030-01-01T00:00:00.000Z',
    });
    expect(expiredRes.valid).toBe(false);
    expect(expiredRes.failureCodes).toContain('RECEIPT_EXPIRED');

    // Revoked via state and via external revocation list
    const revokedSigned = await signTestReceipt(
      makeBaseReceipt({ revocationState: 'REVOKED', revokedReason: 'Drift' })
    );
    const revokedRes = await validateEvidenceReceipt(revokedSigned, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
    });
    expect(revokedRes.failureCodes).toContain('RECEIPT_REVOKED');

    const revokedListRes = await validateEvidenceReceipt(signed, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
      revokedReceiptIds: new Set([signed.receiptId]),
    });
    expect(revokedListRes.failureCodes).toContain('RECEIPT_REVOKED');

    // Superseded
    const supersededSigned = await signTestReceipt(
      makeBaseReceipt({ revocationState: 'SUPERSEDED', supersededByReceiptId: 'rcpt-exec-002' })
    );
    const supersededRes = await validateEvidenceReceipt(supersededSigned, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
    });
    expect(supersededRes.failureCodes).toContain('RECEIPT_SUPERSEDED');
  });

  it('rejects simulation and browser-local receipts as external qualification evidence and enforces independent replay lineage', async () => {
    const resolveKey = (k: string) => (k === TEST_KEY_ID ? TEST_HMAC_KEY : undefined);
    const sim = makeBaseReceipt({
      evidenceClass: 'SIMULATION',
      auth: { mode: 'UNSIGNED_SIMULATION' },
    });
    const simRes = await validateEvidenceReceipt(sim, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
    });
    expect(simRes.valid).toBe(false);
    expect(simRes.failureCodes).toContain('SIMULATION_NOT_AUTHENTICATED');

    const browser = makeBaseReceipt({
      evidenceClass: 'BROWSER_LOCAL_COMPUTATION',
      auth: { mode: 'BROWSER_LOCAL_SHA256' },
    });
    const browserRes = await validateEvidenceReceipt(browser, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
    });
    expect(browserRes.valid).toBe(false);
    expect(browserRes.failureCodes).toContain('BROWSER_LOCAL_NOT_EXTERNAL_QUALIFIED');

    const parent = await signTestReceipt(makeBaseReceipt());

    // Same implementationId replay must be rejected
    const selfReplay = await signTestReceipt(
      makeBaseReceipt({
        receiptId: 'rcpt-replay-bad',
        evidenceClass: 'INDEPENDENT_REPLAY',
        replayLineage: {
          parentReceiptId: parent.receiptId,
          replayIndex: 1,
          independentImplementation: true,
          implementationId: 'uor-eca-ts-ref/v1.0.0', // SAME as parent!
        },
      })
    );
    const badReplayRes = await validateEvidenceReceipt(selfReplay, {
      requireAuthenticatedExternal: true,
      requireIndependentReplay: true,
      parentReceipt: parent,
      resolveHmacKey: resolveKey,
    });
    expect(badReplayRes.valid).toBe(false);
    expect(badReplayRes.failureCodes).toContain('INVALID_REPLAY_LINEAGE');

    // Genuine independent replay passes
    const goodReplay = await signTestReceipt(
      makeBaseReceipt({
        receiptId: 'rcpt-replay-good',
        evidenceClass: 'INDEPENDENT_REPLAY',
        replayLineage: {
          parentReceiptId: parent.receiptId,
          replayIndex: 1,
          independentImplementation: true,
          implementationId: 'uor-eca-python-ref/v1.0.0',
        },
      })
    );
    const goodReplayRes = await validateEvidenceReceipt(goodReplay, {
      requireAuthenticatedExternal: true,
      requireIndependentReplay: true,
      parentReceipt: parent,
      resolveHmacKey: resolveKey,
    });
    expect(goodReplayRes.valid).toBe(true);
    expect(goodReplayRes.authenticatedExternal).toBe(true);
  });

  it('enforces append-only hash-chained Evidence Journal integrity and safe corruption recovery', async () => {
    const r1 = makeBaseReceipt({ receiptId: 'rcpt-j1' });
    const r2 = makeBaseReceipt({ receiptId: 'rcpt-j2' });
    let journal = createEvidenceJournal('2026-12-22T00:00:00.000Z');
    journal = await appendJournalEntry(journal, {
      entryId: 'e1',
      eventType: 'RECEIPT_RECORDED',
      receipt: r1,
    });
    journal = await appendJournalEntry(journal, {
      entryId: 'e2',
      eventType: 'RECEIPT_RECORDED',
      receipt: r2,
    });

    expect((await verifyEvidenceJournalIntegrity(journal)).valid).toBe(true);

    // Duplicate entryId rejected
    await expect(
      appendJournalEntry(journal, { entryId: 'e1', eventType: 'RECEIPT_RECORDED', receipt: r1 })
    ).rejects.toThrow(/Duplicate journal entryId/);

    // Tampered entry breaks chain
    const tampered = {
      ...journal,
      entries: journal.entries.map((e, i) =>
        i === 0 ? { ...e, note: 'tampered' } : e
      ),
    };
    const tamperedCheck = await verifyEvidenceJournalIntegrity(tampered);
    expect(tamperedCheck.valid).toBe(false);
    expect(tamperedCheck.brokenAtIndex).toBe(0);

    // Recovery handles malformed JSON safely
    const recovered = await recoverEvidenceJournalFromJson('{broken-json');
    expect(recovered.ok).toBe(false);
    expect(recovered.recovered).toBe(true);
    expect(recovered.journal.entries.length).toBe(0);
  });
});

describe('Phase 2 — Generic Provider Separation & Receipt-Gated Experiment Transitions', () => {
  it('enforces provider separation generically by role and rejects unknown/client-flag execution attempts', () => {
    expect(assertProviderRoleSeparation(FOUNDRY_PROVIDER_REGISTRY).valid).toBe(true);

    // Unknown provider always rejected
    const unknown = authorizeProviderForOperation({
      providerId: 'unregistered-runner',
      operation: 'EXECUTE_COMPUTATION',
    });
    expect(unknown.allowed).toBe(false);
    if (!unknown.allowed) expect(unknown.code).toBe('UNKNOWN_PROVIDER');

    // Custom non-execution providers with arbitrary names blocked generically
    const customProviders: FoundryProviderDescriptor[] = [
      {
        id: 'alt-wiki',
        label: 'Alternate Knowledge Base',
        role: 'knowledge',
        bindingState: 'NOT_CONNECTED',
        capabilities: [],
        guarantees: {
          executionEnabled: false,
          compilerDispatchEnabled: false,
          releaseAuthorityDelegated: false,
          knowledgeEstablishesTruth: false,
          advisoryAiCanMutateState: false,
        },
        limitationNote: 'test',
      },
      {
        id: 'alt-llm',
        label: 'Alternate LLM',
        role: 'advisory_ai',
        bindingState: 'NOT_CONNECTED',
        capabilities: [],
        guarantees: {
          executionEnabled: false,
          compilerDispatchEnabled: false,
          releaseAuthorityDelegated: false,
          knowledgeEstablishesTruth: false,
          advisoryAiCanMutateState: false,
        },
        limitationNote: 'test',
      },
    ];
    expect(
      authorizeProviderForOperation({
        providerId: 'alt-wiki',
        operation: 'EXECUTE_COMPUTATION',
        providers: customProviders,
      }).allowed
    ).toBe(false);
    expect(
      authorizeProviderForOperation({
        providerId: 'alt-llm',
        operation: 'ISSUE_VERIFICATION_DECISION',
        providers: customProviders,
      }).allowed
    ).toBe(false);
    expect(
      authorizeProviderForOperation({
        providerId: 'uor-independent-verifier',
        operation: 'EXECUTE_COMPUTATION',
      }).allowed
    ).toBe(false);

    // Client flags & imported JSON never enable execution
    expect(
      evaluateClientFlagExecutionAttempt({
        providerId: 'windmill-local',
        source: 'BROWSER_STATE',
        executionEnabled: true,
      }).executionEnabled
    ).toBe(false);
    expect(
      evaluateClientFlagExecutionAttempt({
        providerId: 'windmill-local',
        source: 'IMPORTED_JSON',
        executionEnabled: true,
      }).code
    ).toBe('UNTRUSTED_IMPORTED_AUTHORIZATION');
  });

  it('ignores caller-supplied booleans when transitioning experiments to REPRODUCED or QUALIFIED without validated receipts', () => {
    const [fixture] = buildDemoExperimentFixtures();
    const evalRec = { ...fixture, state: 'EVALUATED' as const, isDemoFixture: false };

    const spoofedReplay = evaluateExperimentTransition({
      record: evalRec,
      targetState: 'REPRODUCED',
      hasCleanRoomReplayReceipt: true, // boolean shortcut MUST fail closed
      reason: 'Spoof attempt',
    });
    expect(spoofedReplay.allowed).toBe(false);
    expect(spoofedReplay.refusalCode).toBe('REPRODUCTION_REQUIRES_CLEAN_ROOM_REPLAY');

    const reproRec = { ...fixture, state: 'REPRODUCED' as const, isDemoFixture: false };
    const spoofedQualify = evaluateExperimentTransition({
      record: reproRec,
      targetState: 'QUALIFIED',
      hasIndependentVerificationReceipt: true, // boolean shortcut MUST fail closed
      reason: 'Spoof attempt',
    });
    expect(spoofedQualify.allowed).toBe(false);
    expect(spoofedQualify.refusalCode).toBe('QUALIFICATION_REQUIRES_INDEPENDENT_RECEIPT');
  });
});

describe('Phase 2 — Mathematical Objects, ECA Instrument, Research Dynamics & Composition Planner', () => {
  it('validates all 12 mathematical object families, exact rational arithmetic, and explicit morphism-only equivalence', () => {
    expect(REFERENCE_MATHEMATICAL_OBJECTS.length).toBe(12);
    for (const obj of REFERENCE_MATHEMATICAL_OBJECTS) {
      expect(validateMathematicalObjectDescriptor(obj).valid).toBe(true);
    }

    const r1 = normalizeRational(2n, 4n);
    const r2 = normalizeRational(1n, 3n);
    expect(formatRational(addRational(r1, r2))).toBe('5/6');
    expect(equalRational(mulRational(r1, r2), { num: 1n, den: 6n })).toBe(true);
    expect(() => normalizeRational(1n, 0n)).toThrow();

    const a = REFERENCE_MATHEMATICAL_OBJECTS[0];
    const b = REFERENCE_MATHEMATICAL_OBJECTS[1];
    expect(checkStructuralEquivalence(a, b).equivalent).toBe(false);
    expect(
      checkStructuralEquivalence(a, b, {
        witnessId: 'w-unverified',
        sourceObjectId: a.objectId,
        targetObjectId: b.objectId,
        morphismKind: 'ISOMORPHISM',
        verified: false,
        proofReference: 'draft',
      }).equivalent
    ).toBe(false);
  });

  it('runs deterministic ECA across boundary, conservation, randomized, and negative cases with manifest hashing', async () => {
    // Negative cases
    expect(validateEcaConfig({ rule: 256, width: 8, generations: 4, boundary: 'FIXED_ZERO', initialState: '00000000' }).valid).toBe(false);
    expect(validateEcaConfig({ rule: 30, width: 4, generations: 4, boundary: 'FIXED_ZERO', initialState: '01a0' }).valid).toBe(false);
    expect(validateEcaConfig({ rule: 30, width: 5, generations: 4, boundary: 'FIXED_ZERO', initialState: '01' }).valid).toBe(false);

    // Conservation property for Rule 184 periodic
    const r184 = runElementaryCa({
      rule: 184,
      width: 24,
      generations: 15,
      boundary: 'PERIODIC',
      initialState: '101100100111000101010010',
    });
    expect(new Set(r184.activeCounts).size).toBe(1);

    // Deterministic randomized state
    const rand1 = createSeededRandomState(32, 42);
    const rand2 = createSeededRandomState(32, 42);
    expect(rand1).toBe(rand2);

    // Manifest comparison rejects same implementationId
    const res30 = runElementaryCa({
      rule: 30,
      width: 15,
      generations: 10,
      boundary: 'FIXED_ZERO',
      initialState: createCenteredImpulseState(15),
    });
    const m1 = await buildEcaEvidenceManifest(res30);
    expect(m1.qualifiedExternalExecution).toBe(false);
    expect(compareEcaEngineManifests(m1, m1).reproduced).toBe(false);

    // Research Dynamics extraction & validation
    const dyn = computeEcaDynamicsDescriptor(res30);
    expect(validateResearchDynamicsDescriptor(dyn).valid).toBe(true);
    expect(dyn.discreteVelocity.quantityKind).toBe('ABSTRACT_RESEARCH_METRIC');
    expect(dyn.counterexamplesAndObstructions.length).toBeGreaterThan(0);
  });

  it('validates planning-only compositions and rejects incompatible plans with explicit obstruction witnesses', () => {
    const validPlan = evaluateCompositionPlan({
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'p-ok',
      title: 'Valid ECA pipeline',
      instrumentIds: ['inst:eca-ts-ref', 'inst:dynamics-extractor', 'inst:evidence-manifest'],
      edges: [
        {
          edgeId: 'e1',
          fromInstrumentId: 'inst:eca-ts-ref',
          fromPortId: 'history',
          toInstrumentId: 'inst:dynamics-extractor',
          toPortId: 'history-in',
        },
        {
          edgeId: 'e2',
          fromInstrumentId: 'inst:eca-ts-ref',
          fromPortId: 'history',
          toInstrumentId: 'inst:evidence-manifest',
          toPortId: 'state-in',
        },
      ],
      budget: {
        maxCellBudget: 20000,
        maxStages: 5,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION',
      },
      planningOnly: true,
      executionEnabled: false,
    });
    expect(validPlan.valid).toBe(true);
    expect(validPlan.executionEnabled).toBe(false);

    const badPlan = evaluateCompositionPlan({
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'p-bad',
      title: 'Invalid wiring',
      instrumentIds: ['inst:surfsense-citations', 'inst:eca-ts-ref', 'inst:conservation-checker'],
      edges: [
        {
          edgeId: 'e-k2e',
          fromInstrumentId: 'inst:surfsense-citations',
          fromPortId: 'doc-out',
          toInstrumentId: 'inst:eca-ts-ref',
          toPortId: 'ca-spec',
        },
        {
          edgeId: 'e-inv',
          fromInstrumentId: 'inst:eca-ts-ref',
          fromPortId: 'history',
          toInstrumentId: 'inst:conservation-checker',
          toPortId: 'history-in',
        },
      ],
      budget: {
        maxCellBudget: 5000,
        maxStages: 3,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION',
      },
      planningOnly: true,
      executionEnabled: false,
    });
    expect(badPlan.valid).toBe(false);
    const codes = new Set(badPlan.obstructions.map((o) => o.witnessCode));
    expect(codes.has('KNOWLEDGE_TO_EXECUTION_FORBIDDEN')).toBe(true);
    expect(codes.has('DOMAIN_MISMATCH')).toBe(true);
    expect(codes.has('INVARIANT_DROPPED')).toBe(true);
    expect(codes.has('BUDGET_EXCEEDED')).toBe(true);
  });
});
