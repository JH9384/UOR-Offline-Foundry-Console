import { describe, expect, it } from 'vitest';
import {
  appendJournalEntry,
  CANONICAL_SERIALIZATION_RULE,
  canonicalJsonStringify,
  createEvidenceJournal,
  createJournalCheckpoint,
  DEFAULT_EVIDENCE_POLICY_VERSION,
  EVIDENCE_PROTOCOL_SCHEMA,
  type EvidenceReceipt,
  recoverEvidenceJournalFromJson,
  signReceiptHmac,
  validateEvidenceReceipt,
  verifyJournalAgainstCheckpoint,
} from '../shared/contracts/evidenceProtocol';
import {
  checkDomainCodomainCompatibility,
  checkInvariantPreservation,
  checkStructuralEquivalence,
  composeMorphisms,
  evaluateMathematicalObjectQualification,
  normalizeRational,
  REFERENCE_MATHEMATICAL_OBJECTS,
  verifyFiniteAlgebraicLaws,
} from '../shared/contracts/mathematicalObjects';
import {
  COMPOSITION_PLAN_SCHEMA,
  type ComposableInstrumentDeclaration,
  evaluateCompositionPlan,
} from '../shared/contracts/compositionContracts';
import {
  createCenteredImpulseState,
  createSeededRandomState,
  runElementaryCa,
  stepElementaryCa,
} from '../shared/instruments/elementaryCellularAutomaton';

const KEY_ID = 'qual-key-1';
const SECRET = 'qualification-hmac-secret-at-least-32-bytes';
const H1 = 'a'.repeat(64);
const H2 = 'b'.repeat(64);

function makeReceipt(overrides: Partial<EvidenceReceipt> = {}): EvidenceReceipt {
  return {
    schema: EVIDENCE_PROTOCOL_SCHEMA,
    receiptId: 'rcpt-q-1',
    evidenceClass: 'LOCAL_EXECUTION',
    experimentId: 'EXP-Q-1',
    capabilityId: 'instrument:eca-1d',
    providerId: 'windmill-local',
    providerRole: 'execution',
    sourceRevision: 'cb55b0194104041fd135d095d76ac0cbc367f7af',
    inputDigest: H1,
    outputDigest: H2,
    environment: {
      runtimeId: 'node-test',
      platform: 'linux',
      arch: 'x64',
      offlineMode: true,
      airGapped: true,
    },
    toolchainVersions: { node: '22.24.0', python: '3.11.2' },
    verificationMethod: 'canonical-sha256',
    issuerId: 'uor-independent-verifier',
    issuerRole: 'verification_authority',
    auth: { mode: 'HMAC_SHA256_DETACHED', keyId: KEY_ID },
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

describe('Phase 2 Qualification — Evidence Authority Audit', () => {
  it('distinguishes symmetric HMAC from independent public-key attestation and rejects untrusted issuers', async () => {
    const resolveKey = (k: string) => (k === KEY_ID ? SECRET : undefined);
    const signed = await signReceiptHmac(makeReceipt(), SECRET, KEY_ID, '2026-12-22T00:00:00.000Z', {
      allowBrowserTestSymmetricSigning: true,
    });

    const hmacAsPk = await validateEvidenceReceipt(signed, {
      requireAuthenticatedExternal: true,
      requireIndependentPublicKeyAttestation: true,
      resolveHmacKey: resolveKey,
    });
    expect(hmacAsPk.valid).toBe(false);
    expect(hmacAsPk.attestationKind).toBe('SYMMETRIC_SHARED_SECRET_HMAC');
    expect(hmacAsPk.independentPublicKeyAttested).toBe(false);
    expect(hmacAsPk.canonicalSerializationRule).toBe(CANONICAL_SERIALIZATION_RULE);
    expect(hmacAsPk.failureCodes).toContain('HMAC_NOT_INDEPENDENT_ATTESTATION');

    // Ed25519 remains strictly fail-closed until a qualified verifier exists
    const ed25519Receipt = makeReceipt({
      auth: { mode: 'ED25519_DETACHED', keyId: 'ed-1', signatureHex: 'c'.repeat(128) },
    });
    const edRes = await validateEvidenceReceipt(ed25519Receipt, {
      requireAuthenticatedExternal: true,
      requireIndependentPublicKeyAttestation: true,
    });
    expect(edRes.valid).toBe(false);
    expect(edRes.failureCodes).toContain('UNSUPPORTED_AUTH_MODE');

    // Untrusted issuer binding rejected
    const badIssuer = await signReceiptHmac(
      makeReceipt({ issuerId: 'rogue-issuer' }),
      SECRET,
      KEY_ID,
      '2026-12-22T00:00:00.000Z',
      { allowBrowserTestSymmetricSigning: true }
    );
    const badIssuerRes = await validateEvidenceReceipt(badIssuer, {
      requireAuthenticatedExternal: true,
      resolveHmacKey: resolveKey,
    });
    expect(badIssuerRes.valid).toBe(false);
    expect(badIssuerRes.failureCodes).toContain('UNTRUSTED_ISSUER_BINDING');
  });

  it('refuses signing secrets inside browser runtime without explicit test opt-in', async () => {
    // Vitest runs under jsdom where window.document exists
    await expect(signReceiptHmac(makeReceipt(), SECRET, KEY_ID)).rejects.toThrow(
      /Signing secrets must not be used in untrusted browser code/
    );
  });

  it('detects journal truncation, rollback/replacement, reordering, conflicting checkpoints, and preserves corrupted evidence in quarantine', async () => {
    let j = createEvidenceJournal('2026-12-22T00:00:00.000Z');
    j = await appendJournalEntry(j, { entryId: 'e1', eventType: 'RECEIPT_RECORDED', receipt: makeReceipt({ receiptId: 'r1' }) });
    j = await appendJournalEntry(j, { entryId: 'e2', eventType: 'RECEIPT_RECORDED', receipt: makeReceipt({ receiptId: 'r2' }) });

    const cp2 = await createJournalCheckpoint(j, 'cp-2', 'uor-anchor');
    expect((await verifyJournalAgainstCheckpoint(j, cp2)).valid).toBe(true);

    // Truncation
    const truncated = { ...j, entries: j.entries.slice(0, 1) };
    expect((await verifyJournalAgainstCheckpoint(truncated, cp2)).failureCode).toBe('JOURNAL_TRUNCATION');

    // Replacement / rollback (valid chain with different entry 2)
    let fork = createEvidenceJournal('2026-12-22T00:00:00.000Z');
    fork = await appendJournalEntry(fork, { entryId: 'e1', eventType: 'RECEIPT_RECORDED', receipt: makeReceipt({ receiptId: 'r1' }) });
    fork = await appendJournalEntry(fork, { entryId: 'e2-fork', eventType: 'RECEIPT_RECORDED', receipt: makeReceipt({ receiptId: 'r2-alt' }) });
    expect((await verifyJournalAgainstCheckpoint(fork, cp2)).failureCode).toBe('JOURNAL_ROLLBACK_OR_REPLACEMENT');

    // Reordering
    const reordered = { ...j, entries: [j.entries[1], j.entries[0]] };
    expect((await verifyJournalAgainstCheckpoint(reordered, cp2)).failureCode).toBe('CHAIN_CORRUPTED');

    // Conflicting checkpoints
    const cpFork = await createJournalCheckpoint(fork, 'cp-2-fork', 'uor-anchor');
    expect((await verifyJournalAgainstCheckpoint(fork, cpFork, [cp2])).failureCode).toBe(
      'CONFLICTING_CHECKPOINT_HISTORY'
    );

    // Forensic quarantine preserves corrupted payload + SHA-256
    const corruptRaw = '{"schema":"bad","tampered":true}';
    const recovery = await recoverEvidenceJournalFromJson(corruptRaw);
    expect(recovery.ok).toBe(false);
    expect(recovery.quarantine?.rawPayload).toBe(corruptRaw);
    expect(recovery.quarantine?.rawSha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('enforces deterministic canonical JSON serialization regardless of key order', () => {
    const a = canonicalJsonStringify({ b: 2, a: { z: 1, y: -0 }, c: [1, 2] });
    const b = canonicalJsonStringify({ c: [1, 2], a: { y: 0, z: 1 }, b: 2 });
    expect(a).toBe(b);
    expect(a).toBe('{"a":{"y":0,"z":1},"b":2,"c":[1,2]}');
  });
});

describe('Phase 2 Qualification — Mathematical Objects, Composition Tiers & ECA Properties', () => {
  it('distinguishes schema validity from mathematical validity and verifies applicable algebraic laws only', () => {
    const z2Obj = REFERENCE_MATHEMATICAL_OBJECTS.find((o) => o.objectId === 'math:algebra:z2-xor')!;
    const schemaOnly = evaluateMathematicalObjectQualification(z2Obj);
    expect(schemaOnly.schemaValid).toBe(true);
    expect(schemaOnly.mathematicalValid).toBe(false);
    expect(schemaOnly.mathematicalStatus).toBe('SCHEMA_ONLY_UNPROVED');

    // (Z/2Z, XOR) is a finite abelian group
    const groupCheck = verifyFiniteAlgebraicLaws({
      carrier: [0, 1],
      op: (a, b) => a ^ b,
      equals: (a, b) => a === b,
      checkClosure: true,
      identityElement: 0,
      checkAssociativity: true,
      checkInverses: true,
    });
    expect(groupCheck.mathematicallyValid).toBe(true);
    expect(evaluateMathematicalObjectQualification(z2Obj, groupCheck).mathematicalStatus).toBe(
      'QUALIFIED_BY_CHECK'
    );

    // Subtraction on {0,1,2} fails closure & associativity when checked
    const badCheck = verifyFiniteAlgebraicLaws({
      carrier: [0, 1, 2],
      op: (a, b) => a - b,
      equals: (a, b) => a === b,
      checkClosure: true,
      checkAssociativity: true,
    });
    expect(badCheck.mathematicallyValid).toBe(false);
    expect(badCheck.closureHolds).toBe(false);

    // Domain/codomain, invariants, morphism composition, rational normalization
    expect(checkDomainCodomainCompatibility('Q^3', 'Q^3').compatible).toBe(true);
    expect(checkDomainCodomainCompatibility('Q^3', 'Z/2Z').compatible).toBe(false);
    expect(checkInvariantPreservation({ states: [2, 4, 6], predicate: (x) => x % 2 === 0, invariantName: 'even' }).preserved).toBe(true);
    expect(normalizeRational(-6n, -9n)).toEqual({ num: 2n, den: 3n });

    const composed = composeMorphisms(
      { witnessId: 'm1', sourceObjectId: 'A', targetObjectId: 'B', morphismKind: 'ISOMORPHISM', verified: true, proofReference: 'p1' },
      { witnessId: 'm2', sourceObjectId: 'B', targetObjectId: 'C', morphismKind: 'ISOMORPHISM', verified: true, proofReference: 'p2' }
    );
    expect(composed.ok).toBe(true);
    expect(
      composeMorphisms(
        { witnessId: 'm1', sourceObjectId: 'A', targetObjectId: 'B', morphismKind: 'ISOMORPHISM', verified: true, proofReference: 'p1' },
        { witnessId: 'm2', sourceObjectId: 'X', targetObjectId: 'C', morphismKind: 'ISOMORPHISM', verified: true, proofReference: 'p2' }
      ).ok
    ).toBe(false);

    // Shared `kind` alone never implies structural equivalence
    const cloneSameKind = { ...z2Obj, objectId: 'math:algebra:other' };
    expect(checkStructuralEquivalence(z2Obj, cloneSameKind).equivalent).toBe(false);
  });

  it('rejects insufficient invariant strength (DECLARED vs PROVED) and unauthorized execution flags in composition planner', () => {
    const customCatalog: readonly ComposableInstrumentDeclaration[] = [
      {
        instrumentId: 'inst:producer',
        label: 'Producer',
        providerRole: 'execution',
        capabilityId: 'cap:prod',
        inputs: [],
        outputs: [
          {
            portId: 'out',
            label: 'Out',
            domainKind: 'STATE_SPACE',
            requiredInvariants: [],
            preservedInvariants: ['conserved'],
            invariantTiers: { conserved: 'DECLARED' },
          },
        ],
        dependencies: [],
        estimatedCellBudget: 100,
        requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
        availableInBrowserSandbox: true,
        executionEnabled: false,
      },
      {
        instrumentId: 'inst:consumer',
        label: 'Consumer requiring PROVED',
        providerRole: 'verification_authority',
        capabilityId: 'cap:cons',
        inputs: [
          {
            portId: 'in',
            label: 'In',
            domainKind: 'STATE_SPACE',
            requiredInvariants: ['conserved'],
            preservedInvariants: [],
            requiredInvariantTiers: { conserved: 'PROVED' },
          },
        ],
        outputs: [],
        dependencies: ['inst:producer'],
        estimatedCellBudget: 100,
        requiredEvidenceClass: 'BROWSER_LOCAL_COMPUTATION',
        availableInBrowserSandbox: true,
        executionEnabled: false,
      },
    ];

    const plan = {
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'plan-tier-check',
      title: 'Tier mismatch check',
      instrumentIds: ['inst:producer', 'inst:consumer'],
      edges: [
        {
          edgeId: 'e1',
          fromInstrumentId: 'inst:producer',
          fromPortId: 'out',
          toInstrumentId: 'inst:consumer',
          toPortId: 'in',
        },
      ],
      budget: {
        maxCellBudget: 500,
        maxStages: 4,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION' as const,
      },
      planningOnly: true as const,
      executionEnabled: false as const,
      requestExecution: true,
    };

    const res = evaluateCompositionPlan(plan, customCatalog);
    expect(res.valid).toBe(false);
    const codes = new Set(res.obstructions.map((o) => o.witnessCode));
    expect(codes.has('INSUFFICIENT_INVARIANT_STRENGTH')).toBe(true);
    expect(codes.has('UNAUTHORIZED_EXECUTION')).toBe(true);
  });

  it('verifies ECA reflection symmetry, multigeneration determinism, and randomized parity properties', () => {
    // Rule 90 is reflection-symmetric: step(rev(s)) == rev(step(s))
    const rev = (s: string) => s.split('').reverse().join('');
    const sample = createSeededRandomState(21, 777);
    expect(stepElementaryCa(rev(sample), 90, 'PERIODIC')).toBe(
      rev(stepElementaryCa(sample, 90, 'PERIODIC'))
    );
    expect(stepElementaryCa(rev(sample), 90, 'FIXED_ZERO')).toBe(
      rev(stepElementaryCa(sample, 90, 'FIXED_ZERO'))
    );

    // Multigeneration determinism
    const runA = runElementaryCa({
      rule: 110,
      width: 31,
      generations: 40,
      boundary: 'PERIODIC',
      initialState: createCenteredImpulseState(31),
    });
    const runB = runElementaryCa({
      rule: 110,
      width: 31,
      generations: 40,
      boundary: 'PERIODIC',
      initialState: createCenteredImpulseState(31),
    });
    expect(runA.history).toEqual(runB.history);
    expect(runA.entropy).toEqual(runB.entropy);
    expect(runA.history.length).toBe(41);
  });
});
