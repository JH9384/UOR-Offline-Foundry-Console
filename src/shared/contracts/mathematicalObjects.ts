/**
 * Universal Mathematical Object Model (v1)
 *
 * Versioned, machine-readable descriptors for formal mathematical objects.
 * Supports exact integer, rational, finite-field, symbolic, and discrete-binary
 * arithmetic representations. Strictly forbids inventing equivalences between
 * unrelated structures without an explicit morphism witness.
 */

import {
  type AuthorityValidatedReceiptToken,
  DEFAULT_EVIDENCE_POLICY_VERSION,
  type EvidenceReceipt,
  type ReceiptValidationExpectation,
  validateReceiptInAuthorityBoundary,
  verifyAuthorityValidationToken,
} from './evidenceProtocol.ts';

export const MATH_OBJECT_SCHEMA = 'uor.foundry.math-object.v1' as const;

export type MathQualificationTier =
  | 'DECLARED'
  | 'TESTED'
  | 'REPRODUCED'
  | 'PROVED'
  | 'QUALIFIED';

export type MathematicalObjectKind =
  | 'FINITE_SET'
  | 'GRAPH'
  | 'ALGEBRAIC_STRUCTURE'
  | 'VECTOR_SPACE'
  | 'GEOMETRIC_OBJECT'
  | 'CELLULAR_AUTOMATON'
  | 'STATE_SPACE'
  | 'TRANSFORMATION'
  | 'SYMMETRY'
  | 'INVARIANT'
  | 'CONSTRAINT'
  | 'OBSTRUCTION_WITNESS';

export type ArithmeticMode =
  | 'EXACT_INTEGER'
  | 'EXACT_RATIONAL'
  | 'EXACT_FINITE_FIELD'
  | 'DISCRETE_BINARY'
  | 'SYMBOLIC'
  | 'FLOATING_POINT_DIAGNOSTIC';

export interface MathematicalObjectDescriptor {
  schema: typeof MATH_OBJECT_SCHEMA;
  objectId: string;
  kind: MathematicalObjectKind;
  name: string;
  domain: string;
  representation: string;
  arithmeticMode: ArithmeticMode;
  admissibilityRules: readonly string[];
  supportedOperations: readonly string[];
  structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY';
  metadata: Readonly<Record<string, string | number | boolean>>;
}

export interface ExplicitMorphismWitness {
  witnessId: string;
  sourceObjectId: string;
  targetObjectId: string;
  morphismKind: 'ISOMORPHISM' | 'BIJECTION' | 'HOMOMORPHISM' | 'EMBEDDING';
  verified: boolean;
  proofReference: string;
}

/**
 * Exact rational arithmetic using arbitrary-precision BigInt.
 */
export interface Rational {
  readonly num: bigint;
  readonly den: bigint;
}

export function gcdBigInt(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0n ? 1n : x;
}

export function normalizeRational(num: bigint, den: bigint): Rational {
  if (den === 0n) {
    throw new Error('Division by zero in exact rational construction.');
  }
  if (num === 0n) return { num: 0n, den: 1n };
  const sign = den < 0n ? -1n : 1n;
  const g = gcdBigInt(num, den);
  return {
    num: (sign * num) / g,
    den: (sign * den) / g,
  };
}

export function addRational(a: Rational, b: Rational): Rational {
  return normalizeRational(a.num * b.den + b.num * a.den, a.den * b.den);
}

export function mulRational(a: Rational, b: Rational): Rational {
  return normalizeRational(a.num * b.num, a.den * b.den);
}

export function equalRational(a: Rational, b: Rational): boolean {
  const na = normalizeRational(a.num, a.den);
  const nb = normalizeRational(b.num, b.den);
  return na.num === nb.num && na.den === nb.den;
}

export function formatRational(r: Rational): string {
  const n = normalizeRational(r.num, r.den);
  return n.den === 1n ? n.num.toString(10) : `${n.num.toString(10)}/${n.den.toString(10)}`;
}

/**
 * Exact finite-field addition & multiplication modulo a prime p.
 */
export function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  if (mod <= 1n) throw new Error('Modulus must be > 1.');
  if (exp < 0n) throw new Error('Exponent must be non-negative.');
  let result = 1n;
  let b = ((base % mod) + mod) % mod;
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod;
    e >>= 1n;
    b = (b * b) % mod;
  }
  return result;
}

const VALID_KINDS: ReadonlySet<MathematicalObjectKind> = new Set([
  'FINITE_SET',
  'GRAPH',
  'ALGEBRAIC_STRUCTURE',
  'VECTOR_SPACE',
  'GEOMETRIC_OBJECT',
  'CELLULAR_AUTOMATON',
  'STATE_SPACE',
  'TRANSFORMATION',
  'SYMMETRY',
  'INVARIANT',
  'CONSTRAINT',
  'OBSTRUCTION_WITNESS',
]);

export function validateMathematicalObjectDescriptor(
  descriptor: MathematicalObjectDescriptor
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (descriptor.schema !== MATH_OBJECT_SCHEMA) {
    errors.push(`Expected schema "${MATH_OBJECT_SCHEMA}", got "${descriptor.schema}".`);
  }
  if (!descriptor.objectId.trim()) errors.push('objectId must be non-empty.');
  if (!VALID_KINDS.has(descriptor.kind)) {
    errors.push(`Unsupported mathematical object kind "${descriptor.kind}".`);
  }
  if (!descriptor.domain.trim()) errors.push('domain must be explicitly declared.');
  if (!descriptor.representation.trim()) errors.push('representation must be explicitly declared.');
  if (descriptor.admissibilityRules.length === 0) {
    errors.push('At least one admissibilityRule must be declared.');
  }
  if (descriptor.supportedOperations.length === 0) {
    errors.push('At least one supportedOperation must be declared.');
  }
  if (descriptor.structuralEquivalencePolicy !== 'EXPLICIT_MORPHISM_ONLY') {
    errors.push('structuralEquivalencePolicy must remain "EXPLICIT_MORPHISM_ONLY".');
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Strictly refuses to invent equivalences between unrelated mathematical
 * structures. Equivalence holds ONLY for identical objectId or a verified
 * explicit isomorphism/bijection witness matching both endpoints.
 */
export function checkStructuralEquivalence(
  a: MathematicalObjectDescriptor,
  b: MathematicalObjectDescriptor,
  witness?: ExplicitMorphismWitness
): {
  equivalent: boolean;
  reason: string;
} {
  if (a.objectId === b.objectId) {
    return {
      equivalent: true,
      reason: `Identity equivalence: both descriptors reference "${a.objectId}".`,
    };
  }
  if (!witness) {
    return {
      equivalent: false,
      reason: `No explicit morphism witness provided between "${a.objectId}" (${a.kind}) and "${b.objectId}" (${b.kind}). Implicit equivalences are forbidden.`,
    };
  }
  if (
    witness.sourceObjectId !== a.objectId ||
    witness.targetObjectId !== b.objectId
  ) {
    return {
      equivalent: false,
      reason: `Morphism witness "${witness.witnessId}" does not bind "${a.objectId}" -> "${b.objectId}".`,
    };
  }
  if (!witness.verified) {
    return {
      equivalent: false,
      reason: `Morphism witness "${witness.witnessId}" is not independently verified.`,
    };
  }
  if (witness.morphismKind !== 'ISOMORPHISM' && witness.morphismKind !== 'BIJECTION') {
    return {
      equivalent: false,
      reason: `Morphism kind "${witness.morphismKind}" does not establish structural equivalence.`,
    };
  }
  return {
    equivalent: true,
    reason: `Verified explicit ${witness.morphismKind} witness "${witness.witnessId}" (${witness.proofReference}).`,
  };
}

export interface AlgebraicLawCheckResult {
  applicableLaws: readonly string[];
  closureHolds?: boolean;
  identityHolds?: boolean;
  associativityHolds?: boolean;
  inversesHold?: boolean;
  violations: string[];
  mathematicallyValid: boolean;
}

/**
 * Checks only the algebraic laws explicitly declared as applicable for a finite
 * carrier set and binary operation — never forces non-applicable axioms (e.g.,
 * associativity on octonions or inverses on a monoid).
 */
export function verifyFiniteAlgebraicLaws<T>(params: {
  carrier: readonly T[];
  op: (a: T, b: T) => T;
  equals: (a: T, b: T) => boolean;
  checkClosure?: boolean;
  identityElement?: T;
  checkAssociativity?: boolean;
  checkInverses?: boolean;
}): AlgebraicLawCheckResult {
  const { carrier, op, equals } = params;
  const applicableLaws: string[] = [];
  const violations: string[] = [];
  const inCarrier = (x: T) => carrier.some((c) => equals(c, x));

  let closureHolds: boolean | undefined;
  if (params.checkClosure) {
    applicableLaws.push('closure');
    closureHolds = true;
    for (const a of carrier) {
      for (const b of carrier) {
        const res = op(a, b);
        if (!inCarrier(res)) {
          closureHolds = false;
          violations.push(`Closure violated for (${String(a)}, ${String(b)}) -> ${String(res)}.`);
          break;
        }
      }
      if (!closureHolds) break;
    }
  }

  let identityHolds: boolean | undefined;
  if (params.identityElement !== undefined) {
    applicableLaws.push('identity');
    const e = params.identityElement;
    identityHolds = inCarrier(e);
    if (!identityHolds) {
      violations.push(`Identity element ${String(e)} is not in carrier set.`);
    } else {
      for (const a of carrier) {
        if (!equals(op(e, a), a) || !equals(op(a, e), a)) {
          identityHolds = false;
          violations.push(`Identity violated for element ${String(a)}.`);
          break;
        }
      }
    }
  }

  let associativityHolds: boolean | undefined;
  if (params.checkAssociativity) {
    applicableLaws.push('associativity');
    associativityHolds = true;
    for (const a of carrier) {
      for (const b of carrier) {
        for (const c of carrier) {
          const lhs = op(op(a, b), c);
          const rhs = op(a, op(b, c));
          if (!equals(lhs, rhs)) {
            associativityHolds = false;
            violations.push(
              `Associativity violated for (${String(a)}, ${String(b)}, ${String(c)}): lhs=${String(lhs)} rhs=${String(rhs)}.`
            );
            break;
          }
        }
        if (!associativityHolds) break;
      }
      if (!associativityHolds) break;
    }
  }

  let inversesHold: boolean | undefined;
  if (params.checkInverses && params.identityElement !== undefined) {
    applicableLaws.push('inverses');
    const e = params.identityElement;
    inversesHold = true;
    for (const a of carrier) {
      const hasInv = carrier.some((b) => equals(op(a, b), e) && equals(op(b, a), e));
      if (!hasInv) {
        inversesHold = false;
        violations.push(`Inverse missing for element ${String(a)}.`);
        break;
      }
    }
  }

  return {
    applicableLaws,
    closureHolds,
    identityHolds,
    associativityHolds,
    inversesHold,
    violations,
    mathematicallyValid: violations.length === 0,
  };
}

export function checkDomainCodomainCompatibility(
  codomainOfFirst: string,
  domainOfSecond: string
): { compatible: boolean; reason: string } {
  if (!codomainOfFirst.trim() || !domainOfSecond.trim()) {
    return { compatible: false, reason: 'Domain and codomain identifiers must be non-empty.' };
  }
  if (codomainOfFirst !== domainOfSecond) {
    return {
      compatible: false,
      reason: `Codomain "${codomainOfFirst}" is incompatible with domain "${domainOfSecond}".`,
    };
  }
  return {
    compatible: true,
    reason: `Exact domain/codomain match on "${codomainOfFirst}".`,
  };
}

export function checkInvariantPreservation<T>(params: {
  states: readonly T[];
  predicate: (state: T) => boolean;
  invariantName: string;
}): { preserved: boolean; firstViolationIndex?: number; reason: string } {
  for (let i = 0; i < params.states.length; i += 1) {
    if (!params.predicate(params.states[i])) {
      return {
        preserved: false,
        firstViolationIndex: i,
        reason: `Invariant "${params.invariantName}" violated at state index ${i}.`,
      };
    }
  }
  return {
    preserved: true,
    reason: `Invariant "${params.invariantName}" preserved across all ${params.states.length} tested state(s).`,
  };
}

export function composeMorphisms(
  first: ExplicitMorphismWitness,
  second: ExplicitMorphismWitness
): { ok: true; composed: ExplicitMorphismWitness } | { ok: false; reason: string } {
  if (first.targetObjectId !== second.sourceObjectId) {
    return {
      ok: false,
      reason: `Cannot compose morphisms: target "${first.targetObjectId}" != source "${second.sourceObjectId}".`,
    };
  }
  const composedKind: ExplicitMorphismWitness['morphismKind'] =
    first.morphismKind === 'ISOMORPHISM' && second.morphismKind === 'ISOMORPHISM'
      ? 'ISOMORPHISM'
      : first.morphismKind === 'BIJECTION' && second.morphismKind === 'BIJECTION'
        ? 'BIJECTION'
        : first.morphismKind === 'EMBEDDING' && second.morphismKind === 'EMBEDDING'
          ? 'EMBEDDING'
          : 'HOMOMORPHISM';
  return {
    ok: true,
    composed: {
      witnessId: `compose(${first.witnessId},${second.witnessId})`,
      sourceObjectId: first.sourceObjectId,
      targetObjectId: second.targetObjectId,
      morphismKind: composedKind,
      verified: first.verified && second.verified,
      proofReference: `${first.proofReference} ; ${second.proofReference}`,
    },
  };
}

/**
 * Explicitly distinguishes schema validity from mathematical validity.
 */
export function evaluateMathematicalObjectQualification(
  descriptor: MathematicalObjectDescriptor,
  algebraicCheck?: AlgebraicLawCheckResult
): {
  schemaValid: boolean;
  mathematicalValid: boolean;
  schemaErrors: string[];
  mathematicalStatus: 'QUALIFIED_BY_CHECK' | 'SCHEMA_ONLY_UNPROVED' | 'MATHEMATICALLY_INVALID';
} {
  const schemaCheck = validateMathematicalObjectDescriptor(descriptor);
  if (!schemaCheck.valid) {
    return {
      schemaValid: false,
      mathematicalValid: false,
      schemaErrors: schemaCheck.errors,
      mathematicalStatus: 'MATHEMATICALLY_INVALID',
    };
  }
  if (!algebraicCheck) {
    return {
      schemaValid: true,
      mathematicalValid: false,
      schemaErrors: [],
      mathematicalStatus: 'SCHEMA_ONLY_UNPROVED',
    };
  }
  return {
    schemaValid: true,
    mathematicalValid: algebraicCheck.mathematicallyValid,
    schemaErrors: [],
    mathematicalStatus: algebraicCheck.mathematicallyValid
      ? 'QUALIFIED_BY_CHECK'
      : 'MATHEMATICALLY_INVALID',
  };
}

/**
 * Evidence-bound morphism witness verification (Phase 3B hardened).
 * Eliminates authoritative reliance on caller-supplied `witness.verified` or
 * plain `ReceiptValidationResult` objects. Always validates directly inside
 * the protected evidence authority boundary and binds receipt digest,
 * mathematical subject (`source->target:witnessId`), policy version, issuer
 * identity, and current revocation state.
 */
export async function verifyEvidenceBoundMorphismWitness(params: {
  source: MathematicalObjectDescriptor;
  target: MathematicalObjectDescriptor;
  witness: ExplicitMorphismWitness;
  receipt?: EvidenceReceipt;
  authorityToken?: AuthorityValidatedReceiptToken;
  expectation?: ReceiptValidationExpectation;
  requireIndependentExternal?: boolean;
  maxTokenAgeMs?: number;
}): Promise<{
  equivalent: boolean;
  tier: MathQualificationTier;
  failureCode?: string;
  reason: string;
}> {
  const {
    source,
    target,
    witness,
    receipt,
    authorityToken,
    expectation = {},
    requireIndependentExternal = true,
    maxTokenAgeMs,
  } = params;

  if (witness.sourceObjectId !== source.objectId || witness.targetObjectId !== target.objectId) {
    return {
      equivalent: false,
      tier: 'DECLARED',
      failureCode: 'SUBJECT_BINDING_MISMATCH',
      reason: `Morphism witness "${witness.witnessId}" does not bind "${source.objectId}" -> "${target.objectId}".`,
    };
  }
  if (witness.morphismKind !== 'ISOMORPHISM' && witness.morphismKind !== 'BIJECTION') {
    return {
      equivalent: false,
      tier: 'DECLARED',
      failureCode: 'INVALID_MORPHISM_KIND',
      reason: `Morphism kind "${witness.morphismKind}" does not establish structural equivalence.`,
    };
  }
  if (!receipt) {
    return {
      equivalent: false,
      tier: 'DECLARED',
      failureCode: 'RECEIPT_REQUIRED',
      reason: `Caller-supplied witness.verified=${String(witness.verified)} is ignored without a real EvidenceReceipt validated inside the authority boundary.`,
    };
  }
  if (receipt.revocationState !== 'ACTIVE' || expectation.revokedReceiptIds?.has(receipt.receiptId)) {
    return {
      equivalent: false,
      tier: 'DECLARED',
      failureCode: 'RECEIPT_REVOKED',
      reason: `Evidence receipt "${receipt.receiptId}" is revoked or superseded.`,
    };
  }

  const subjectId = `${source.objectId}->${target.objectId}:${witness.witnessId}`;
  const policyVersion = expectation.policyVersion ?? DEFAULT_EVIDENCE_POLICY_VERSION;

  let tokenToCheck: unknown = authorityToken;
  if (!tokenToCheck) {
    const validated = await validateReceiptInAuthorityBoundary({
      receipt,
      subjectId,
      expectation: {
        ...expectation,
        policyVersion,
        requireAuthenticatedExternal: requireIndependentExternal,
      },
    });
    if (!validated.validation.valid || !validated.token) {
      return {
        equivalent: false,
        tier: receipt.evidenceClass === 'BROWSER_LOCAL_COMPUTATION' ? 'TESTED' : 'DECLARED',
        failureCode: validated.validation.failureCodes[0] ?? 'AUTHORITY_VALIDATION_FAILED',
        reason: `Authority boundary rejected receipt "${receipt.receiptId}": ${validated.validation.reasons.join('; ')}`,
      };
    }
    tokenToCheck = validated.token;
  }

  const tokenCheck = await verifyAuthorityValidationToken({
    token: tokenToCheck,
    receipt,
    expectedSubjectId: subjectId,
    expectedPolicyVersion: policyVersion,
    revokedReceiptIds: expectation.revokedReceiptIds,
    nowIso: expectation.nowIso,
    maxAgeMs: maxTokenAgeMs,
  });
  if (!tokenCheck.ok || !tokenCheck.record) {
    return {
      equivalent: false,
      tier: 'DECLARED',
      failureCode: tokenCheck.failureCode,
      reason: tokenCheck.reason,
    };
  }

  if (requireIndependentExternal && !tokenCheck.record.authenticatedExternal) {
    return {
      equivalent: false,
      tier: tokenCheck.record.evidenceClass === 'BROWSER_LOCAL_COMPUTATION' ? 'TESTED' : 'DECLARED',
      failureCode: 'EXTERNAL_AUTHENTICATION_REQUIRED',
      reason: `Morphism witness "${witness.witnessId}" requires an independently authenticated external receipt (got ${tokenCheck.record.evidenceClass}).`,
    };
  }

  const tier: MathQualificationTier =
    tokenCheck.record.evidenceClass === 'FORMAL_PROOF'
      ? 'PROVED'
      : tokenCheck.record.evidenceClass === 'INDEPENDENT_REPLAY'
        ? 'REPRODUCED'
        : tokenCheck.record.evidenceClass === 'LOCAL_EXECUTION' ||
            tokenCheck.record.evidenceClass === 'BROWSER_LOCAL_COMPUTATION'
          ? 'TESTED'
          : 'DECLARED';

  return {
    equivalent: true,
    tier,
    reason: `Morphism witness "${witness.witnessId}" verified inside authority boundary for receipt "${tokenCheck.record.receiptId}" bound to "${subjectId}".`,
  };
}

/**
 * Evaluates mathematical object qualification inside the protected evidence
 * authority boundary — never trusting caller-supplied booleans or plain
 * validation result objects. Keeps DECLARED / TESTED / REPRODUCED / PROVED /
 * QUALIFIED strictly distinct.
 */
export async function evaluateAuthenticatedMathQualification(params: {
  descriptor: MathematicalObjectDescriptor;
  algebraicCheck?: AlgebraicLawCheckResult;
  receipt?: EvidenceReceipt;
  authorityToken?: AuthorityValidatedReceiptToken;
  expectation?: ReceiptValidationExpectation;
  maxTokenAgeMs?: number;
}): Promise<{
  schemaValid: boolean;
  mathematicalValid: boolean;
  tier: MathQualificationTier;
  failureCode?: string;
  reason: string;
}> {
  const base = evaluateMathematicalObjectQualification(params.descriptor, params.algebraicCheck);
  if (!base.schemaValid) {
    return {
      schemaValid: false,
      mathematicalValid: false,
      tier: 'DECLARED',
      failureCode: 'SCHEMA_INVALID',
      reason: `Schema invalid: ${base.schemaErrors.join('; ')}`,
    };
  }
  if (params.algebraicCheck && !params.algebraicCheck.mathematicallyValid) {
    return {
      schemaValid: true,
      mathematicalValid: false,
      tier: 'DECLARED',
      failureCode: 'MATHEMATICALLY_INVALID',
      reason: `Algebraic check failed: ${params.algebraicCheck.violations.join('; ')}`,
    };
  }

  const { descriptor, algebraicCheck, receipt, authorityToken, expectation = {}, maxTokenAgeMs } = params;
  if (!receipt) {
    return {
      schemaValid: true,
      mathematicalValid: Boolean(algebraicCheck?.mathematicallyValid),
      tier: algebraicCheck?.mathematicallyValid ? 'TESTED' : 'DECLARED',
      reason: algebraicCheck?.mathematicallyValid
        ? 'Passed local algebraic check only; lacks an authority-validated EvidenceReceipt for higher qualification.'
        : 'Schema-valid declaration only; no algebraic check or authenticated receipt supplied.',
    };
  }

  const subjectId = descriptor.objectId;
  const policyVersion = expectation.policyVersion ?? DEFAULT_EVIDENCE_POLICY_VERSION;
  let tokenToCheck: unknown = authorityToken;

  if (!tokenToCheck) {
    const validated = await validateReceiptInAuthorityBoundary({
      receipt,
      subjectId,
      expectation: {
        ...expectation,
        policyVersion,
      },
    });
    if (!validated.validation.valid || !validated.token) {
      return {
        schemaValid: true,
        mathematicalValid: Boolean(algebraicCheck?.mathematicallyValid),
        tier: algebraicCheck?.mathematicallyValid ? 'TESTED' : 'DECLARED',
        failureCode: validated.validation.failureCodes[0] ?? 'AUTHORITY_VALIDATION_FAILED',
        reason: `Authority boundary rejected receipt "${receipt.receiptId}": ${validated.validation.reasons.join('; ')}`,
      };
    }
    tokenToCheck = validated.token;
  }

  const tokenCheck = await verifyAuthorityValidationToken({
    token: tokenToCheck,
    receipt,
    expectedSubjectId: subjectId,
    expectedPolicyVersion: policyVersion,
    revokedReceiptIds: expectation.revokedReceiptIds,
    nowIso: expectation.nowIso,
    maxAgeMs: maxTokenAgeMs,
  });
  if (!tokenCheck.ok || !tokenCheck.record) {
    return {
      schemaValid: true,
      mathematicalValid: false,
      tier: 'DECLARED',
      failureCode: tokenCheck.failureCode,
      reason: tokenCheck.reason,
    };
  }

  const rec = tokenCheck.record;
  if (rec.authenticatedExternal && rec.evidenceClass === 'FORMAL_PROOF' && rec.issuerRole === 'verification_authority') {
    return {
      schemaValid: true,
      mathematicalValid: true,
      tier: 'PROVED',
      reason: `Formal proof receipt "${rec.receiptId}" validated inside authority boundary from verification_authority "${rec.issuerId}".`,
    };
  }
  if (rec.authenticatedExternal && rec.evidenceClass === 'INDEPENDENT_REPLAY') {
    return {
      schemaValid: true,
      mathematicalValid: true,
      tier: 'REPRODUCED',
      reason: `Independent replay receipt "${rec.receiptId}" validated inside authority boundary; QUALIFIED still requires verification_authority release sign-off.`,
    };
  }
  if (rec.evidenceClass === 'BROWSER_LOCAL_COMPUTATION' || rec.evidenceClass === 'LOCAL_EXECUTION') {
    return {
      schemaValid: true,
      mathematicalValid: Boolean(algebraicCheck?.mathematicallyValid),
      tier: 'TESTED',
      reason: `Receipt "${rec.receiptId}" (${rec.evidenceClass}) establishes TESTED status only.`,
    };
  }
  return {
    schemaValid: true,
    mathematicalValid: false,
    tier: 'DECLARED',
    reason: `Simulation or unauthenticated receipt "${rec.receiptId}" cannot advance beyond DECLARED.`,
  };
}

export const REFERENCE_MATHEMATICAL_OBJECTS: readonly MathematicalObjectDescriptor[] = [
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:set:z2',
    kind: 'FINITE_SET',
    name: 'Binary Alphabet {0, 1}',
    domain: 'GF(2) element set',
    representation: 'Explicit enumeration [0, 1]',
    arithmeticMode: 'DISCRETE_BINARY',
    admissibilityRules: ['Element must be integer 0 or 1'],
    supportedOperations: ['membership', 'cardinality', 'complement'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { cardinality: 2 },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:graph:finite-directed',
    kind: 'GRAPH',
    name: 'Finite Directed Dependency Graph',
    domain: 'G = (V, E), E subset V x V',
    representation: 'Adjacency list over indexed vertices',
    arithmeticMode: 'EXACT_INTEGER',
    admissibilityRules: ['No dangling edge endpoints', 'Vertices uniquely identified'],
    supportedOperations: ['topological_sort', 'cycle_check', 'reachability_closure'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { allowsSelfLoops: false },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:algebra:z2-xor',
    kind: 'ALGEBRAIC_STRUCTURE',
    name: 'Additive Group (Z/2Z, XOR)',
    domain: 'Z/2Z',
    representation: 'Bitwise mod-2 addition table',
    arithmeticMode: 'EXACT_FINITE_FIELD',
    admissibilityRules: ['Closure under XOR', 'Identity 0', 'Self-inverse'],
    supportedOperations: ['add_mod2', 'inverse', 'subgroup_check'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { order: 2, abelian: true },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:vec:rational-n',
    kind: 'VECTOR_SPACE',
    name: 'Exact Rational Vector Space Q^n',
    domain: 'Finite-dimensional vector space over Q',
    representation: 'Tuple of normalized BigInt rationals (num, den)',
    arithmeticMode: 'EXACT_RATIONAL',
    admissibilityRules: ['Non-zero denominators', 'Finite dimension n >= 1'],
    supportedOperations: ['vector_add', 'scalar_mul', 'inner_product'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { field: 'Q' },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:geom:discrete-lattice-1d',
    kind: 'GEOMETRIC_OBJECT',
    name: '1D Discrete Lattice (Line or Ring)',
    domain: 'Z_w or [0, w-1] with fixed boundary',
    representation: 'Ordered cell indices with explicit boundary topology',
    arithmeticMode: 'EXACT_INTEGER',
    admissibilityRules: ['Width >= 1', 'Boundary in {FIXED_ZERO, PERIODIC}'],
    supportedOperations: ['neighbor_indices', 'reflection_index', 'distance'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { dimension: 1 },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:ca:elementary-1d',
    kind: 'CELLULAR_AUTOMATON',
    name: 'Elementary Cellular Automaton (Wolfram Rules 0..255)',
    domain: '({0,1}^w, T_r : {0,1}^w -> {0,1}^w), r in [0, 255]',
    representation: '8-bit neighborhood lookup table + explicit boundary condition',
    arithmeticMode: 'DISCRETE_BINARY',
    admissibilityRules: [
      'Rule integer in [0, 255]',
      'Width in [1, 1024]',
      'Generations in [0, 2048]',
      'Initial configuration strictly binary {0, 1}',
    ],
    supportedOperations: ['step', 'evolve_history', 'density', 'transition_counts', 'shannon_entropy'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { ruleCount: 256, radius: 1 },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:state:binary-history',
    kind: 'STATE_SPACE',
    name: 'Discrete Binary Orbit / History Space',
    domain: 'Finite sequence of states s_0, ..., s_T in {0,1}^w',
    representation: 'Row-major array of binary bitstrings',
    arithmeticMode: 'DISCRETE_BINARY',
    admissibilityRules: ['Uniform width across all generations', 'Ordered discrete time index'],
    supportedOperations: ['hamming_velocity', 'orbit_period_detection', 'hash_manifest'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { deterministic: true },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:transform:local-rule-step',
    kind: 'TRANSFORMATION',
    name: 'Deterministic Local Neighborhood Map',
    domain: '{0,1}^3 -> {0,1} applied synchronously across lattice',
    representation: 'Bitmask truth table for rule 0..255',
    arithmeticMode: 'DISCRETE_BINARY',
    admissibilityRules: ['Synchronous update', 'Boundary rule applied consistently'],
    supportedOperations: ['apply_step', 'compose_n_steps'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { synchronous: true },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:sym:spatial-reflection',
    kind: 'SYMMETRY',
    name: '1D Spatial Reflection Involution',
    domain: 'sigma(s)[i] = s[w - 1 - i] on {0,1}^w',
    representation: 'Order-reversing permutation on lattice coordinates',
    arithmeticMode: 'DISCRETE_BINARY',
    admissibilityRules: ['Involution: sigma(sigma(s)) == s'],
    supportedOperations: ['reflect', 'check_invariance'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { order: 2 },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:inv:particle-count',
    kind: 'INVARIANT',
    name: 'Hamming Weight (Active Cell Count) Conservation Predicate',
    domain: 'sum(s_t) == sum(s_{t+1}) across trajectory',
    representation: 'Exact integer equality predicate per transition',
    arithmeticMode: 'EXACT_INTEGER',
    admissibilityRules: ['Evaluated over complete trajectory without sampling'],
    supportedOperations: ['check_invariant', 'locate_first_violation'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { exampleRule: 184 },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:constraint:budget-bounds',
    kind: 'CONSTRAINT',
    name: 'Bounded Computation Resource Envelope',
    domain: 'width * (generations + 1) <= maxCellEvaluations',
    representation: 'Inequality predicate over exact integers',
    arithmeticMode: 'EXACT_INTEGER',
    admissibilityRules: ['Strict positive upper bound'],
    supportedOperations: ['check_budget'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { maxDefaultCells: 131072 },
  },
  {
    schema: MATH_OBJECT_SCHEMA,
    objectId: 'math:obs:obstruction-witness',
    kind: 'OBSTRUCTION_WITNESS',
    name: 'Explicit Incompatibility / Counterexample Witness',
    domain: 'Structured failure record referencing violated rule & coordinates',
    representation: 'Immutable JSON witness with rule code and location',
    arithmeticMode: 'SYMBOLIC',
    admissibilityRules: ['Non-empty violation code', 'Concrete witness detail'],
    supportedOperations: ['serialize', 'attach_to_journal'],
    structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY',
    metadata: { preservesNegativeEvidence: true },
  },
] as const;
