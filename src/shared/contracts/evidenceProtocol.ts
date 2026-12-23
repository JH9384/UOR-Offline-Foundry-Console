import {
  FOUNDRY_PROVIDER_REGISTRY,
  type FoundryProviderDescriptor,
  type FoundryProviderRole,
} from './foundryProviders.ts';

/**
 * Universal Evidence Protocol (v1)
 *
 * Replaces caller-supplied boolean assertions with strict, fail-closed
 * cryptographic & policy receipt validation plus a hash-chained append-only
 * evidence journal.
 *
 * Uses Web Crypto API (`globalThis.crypto.subtle`) so validation works
 * identically in browsers and Node 22+ without any `node:crypto` dependency.
 */

export const EVIDENCE_PROTOCOL_SCHEMA = 'uor.foundry.evidence-receipt.v1' as const;
export const EVIDENCE_JOURNAL_SCHEMA = 'uor.foundry.evidence-journal.v1' as const;
export const EVIDENCE_CHECKPOINT_SCHEMA = 'uor.foundry.evidence-checkpoint.v1' as const;
export const DEFAULT_EVIDENCE_POLICY_VERSION = 'uor.policy.v2' as const;
export const CANONICAL_SERIALIZATION_RULE =
  'UOR-CJSON-SORTED-UTF8-INTEGRAL-NUMBERS-v1' as const;

export type AttestationKind =
  | 'UNSIGNED_LOCAL'
  | 'SYMMETRIC_SHARED_SECRET_HMAC'
  | 'ASYMMETRIC_PUBLIC_KEY_ED25519';

export interface TrustedIssuerBinding {
  issuerId: string;
  expectedRole: FoundryProviderRole;
  allowedAuthModes: readonly ReceiptAuthMode[];
  independentPublicKeyAttestation: boolean;
  trustAnchorNote: string;
}

export const DEFAULT_TRUSTED_ISSUER_BINDINGS: readonly TrustedIssuerBinding[] = Object.freeze([
  Object.freeze({
    issuerId: 'uor-independent-verifier',
    expectedRole: 'verification_authority' as const,
    allowedAuthModes: Object.freeze([
      'HMAC_SHA256_DETACHED',
      'ED25519_DETACHED',
      'BROWSER_LOCAL_SHA256',
    ] as readonly ReceiptAuthMode[]),
    independentPublicKeyAttestation: false,
    trustAnchorNote:
      'Local verification authority policy engine. HMAC-SHA256 proves shared-secret integrity only, NOT independent public-key attestation. ED25519 remains fail-closed until a qualified verifier key is bound.',
  }),
  Object.freeze({
    issuerId: 'windmill-local',
    expectedRole: 'execution' as const,
    allowedAuthModes: Object.freeze(['HMAC_SHA256_DETACHED'] as readonly ReceiptAuthMode[]),
    independentPublicKeyAttestation: false,
    trustAnchorNote:
      'Optional unbound execution adapter; cannot self-issue independent verification or qualification attestations.',
  }),
]);

export type EvidenceClass =
  | 'SIMULATION'
  | 'BROWSER_LOCAL_COMPUTATION'
  | 'LOCAL_EXECUTION'
  | 'INDEPENDENT_REPLAY'
  | 'FORMAL_PROOF';

export type ReceiptAuthMode =
  | 'UNSIGNED_SIMULATION'
  | 'BROWSER_LOCAL_SHA256'
  | 'HMAC_SHA256_DETACHED'
  | 'ED25519_DETACHED';

export type ReceiptRevocationState = 'ACTIVE' | 'REVOKED' | 'SUPERSEDED';

export interface ReceiptExecutionEnvironment {
  runtimeId: string;
  platform: string;
  arch: string;
  offlineMode: boolean;
  airGapped: boolean;
}

export interface ReceiptAuthMetadata {
  mode: ReceiptAuthMode;
  keyId?: string;
  signatureHex?: string;
  signedAt?: string;
}

export interface ReceiptReplayLineage {
  parentReceiptId?: string;
  replayIndex: number;
  independentImplementation: boolean;
  implementationId: string;
}

export interface EvidenceReceipt {
  schema: typeof EVIDENCE_PROTOCOL_SCHEMA;
  receiptId: string;
  evidenceClass: EvidenceClass;
  experimentId: string;
  capabilityId: string;
  providerId: string;
  providerRole: FoundryProviderRole;
  sourceRevision: string;
  inputDigest: string;
  outputDigest: string;
  environment: ReceiptExecutionEnvironment;
  toolchainVersions: Readonly<Record<string, string>>;
  verificationMethod: string;
  issuerId: string;
  issuerRole: FoundryProviderRole;
  auth: ReceiptAuthMetadata;
  policyVersion: string;
  replayLineage: ReceiptReplayLineage;
  revocationState: ReceiptRevocationState;
  supersededByReceiptId?: string;
  revokedReason?: string;
  issuedAt: string;
  expiresAt?: string;
  notes?: string;
}

export type EvidenceValidationFailureCode =
  | 'SCHEMA_INVALID'
  | 'MISSING_REQUIRED_FIELD'
  | 'INVALID_DIGEST_FORMAT'
  | 'UNKNOWN_PROVIDER'
  | 'PROVIDER_ROLE_MISMATCH'
  | 'UNAUTHORIZED_PROVIDER_ROLE'
  | 'UNKNOWN_ISSUER'
  | 'UNTRUSTED_ISSUER_BINDING'
  | 'UNAUTHORIZED_ISSUER_ROLE'
  | 'HMAC_NOT_INDEPENDENT_ATTESTATION'
  | 'EXPERIMENT_BINDING_MISMATCH'
  | 'CAPABILITY_BINDING_MISMATCH'
  | 'SOURCE_REVISION_MISMATCH'
  | 'INPUT_DIGEST_MISMATCH'
  | 'OUTPUT_DIGEST_MISMATCH'
  | 'POLICY_VERSION_MISMATCH'
  | 'SIMULATION_NOT_AUTHENTICATED'
  | 'BROWSER_LOCAL_NOT_EXTERNAL_QUALIFIED'
  | 'RECEIPT_REVOKED'
  | 'RECEIPT_SUPERSEDED'
  | 'RECEIPT_EXPIRED'
  | 'SIGNATURE_REQUIRED'
  | 'SIGNATURE_INVALID'
  | 'UNSUPPORTED_AUTH_MODE'
  | 'INVALID_REPLAY_LINEAGE'
  | 'CHECKPOINT_ANCHOR_REQUIRED'
  | 'CHECKPOINT_ANCHOR_INVALID';

export interface ReceiptValidationExpectation {
  experimentId?: string;
  capabilityId?: string;
  sourceRevision?: string;
  inputDigest?: string;
  outputDigest?: string;
  policyVersion?: string;
  requireAuthenticatedExternal?: boolean;
  /** When true, symmetric HMAC is refused — independent asymmetric public-key attestation is required. */
  requireIndependentPublicKeyAttestation?: boolean;
  requireIndependentReplay?: boolean;
  /** When true, requires a valid independently anchored journal checkpoint covering the journal. */
  requireAnchoredCheckpoint?: boolean;
  anchoredCheckpoint?: EvidenceJournalCheckpoint;
  journalForCheckpoint?: EvidenceJournal;
  priorCheckpoints?: readonly EvidenceJournalCheckpoint[];
  parentReceipt?: EvidenceReceipt;
  nowIso?: string;
  providers?: readonly FoundryProviderDescriptor[];
  trustedIssuers?: readonly TrustedIssuerBinding[];
  resolveHmacKey?: (keyId: string) => string | undefined;
  revokedReceiptIds?: ReadonlySet<string>;
}

export interface ReceiptValidationResult {
  valid: boolean;
  authenticatedExternal: boolean;
  independentPublicKeyAttested: boolean;
  attestationKind: AttestationKind;
  canonicalSerializationRule: typeof CANONICAL_SERIALIZATION_RULE;
  isSimulationOrBrowserLocal: boolean;
  failureCodes: EvidenceValidationFailureCode[];
  reasons: string[];
  checkedAt: string;
  receiptId?: string;
  evidenceClass?: EvidenceClass;
}

/**
 * Opaque capability token issued exclusively inside the evidenceProtocol
 * authority boundary and tracked in a module-private WeakMap.
 * Callers cannot fabricate, clone, spread, or mutate a valid token.
 */
export interface AuthorityValidatedReceiptToken {
  readonly __brand: 'UOR_AUTHORITY_VALIDATED_RECEIPT_TOKEN_V1';
  readonly receiptId: string;
  readonly receiptDigestSha256: string;
  readonly subjectId: string;
  readonly policyVersion: string;
  readonly issuerId: string;
  readonly issuerRole: FoundryProviderRole;
  readonly evidenceClass: EvidenceClass;
  readonly authenticatedExternal: boolean;
  readonly isSimulationOrBrowserLocal: boolean;
  readonly validatedAt: string;
}

interface InternalAuthorityRecord {
  readonly receiptDigestSha256: string;
  readonly canonicalReceiptJson: string;
  readonly subjectId: string;
  readonly experimentId: string;
  readonly capabilityId: string;
  readonly sourceRevision: string;
  readonly policyVersion: string;
  readonly issuerId: string;
  readonly issuerRole: FoundryProviderRole;
  readonly evidenceClass: EvidenceClass;
  readonly authenticatedExternal: boolean;
  readonly isSimulationOrBrowserLocal: boolean;
  readonly validatedAt: string;
  readonly receiptId: string;
}

const AUTHORITY_TOKEN_REGISTRY = new WeakMap<object, InternalAuthorityRecord>();

export type AuthorityTokenFailureCode =
  | 'FORGED_OR_UNISSUED_TOKEN'
  | 'RECEIPT_DIGEST_MISMATCH'
  | 'SUBJECT_BINDING_MISMATCH'
  | 'EXPERIMENT_BINDING_MISMATCH'
  | 'POLICY_VERSION_MISMATCH'
  | 'ISSUER_BINDING_MISMATCH'
  | 'RECEIPT_REVOKED'
  | 'STALE_VALIDATION_TOKEN';

const SHA256_HEX_RE = /^[0-9a-f]{64}$/;
const SIGNATURE_HEX_RE = /^[0-9a-f]{64,128}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const LONE_SURROGATE_RE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const FORBIDDEN_CANONICAL_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

function isStrictPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function normalizeForCanonicalJson(
  value: unknown,
  seen: WeakSet<object>,
  strict: boolean
): unknown {
  if (value === undefined) {
    throw new Error('Undefined values are ambiguous and rejected in canonical JSON.');
  }
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    if (LONE_SURROGATE_RE.test(value)) {
      throw new Error('Lone Unicode surrogates are rejected in canonical JSON.');
    }
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('Non-finite numbers are not permitted in canonical JSON.');
    }
    if (Object.is(value, -0)) {
      if (strict) {
        throw new Error('Negative zero (-0) is ambiguous and rejected in strict canonical JSON.');
      }
      return 0;
    }
    return value;
  }
  if (typeof value === 'bigint') {
    if (strict) {
      throw new Error('Raw BigInt values must be encoded explicitly as strings in strict canonical JSON.');
    }
    return value.toString(10);
  }
  if (typeof value === 'function' || typeof value === 'symbol') {
    throw new Error(`Values of type "${typeof value}" are rejected in canonical JSON.`);
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) {
      throw new Error('Circular array references are rejected in canonical JSON.');
    }
    seen.add(value);
    const out: unknown[] = [];
    for (let i = 0; i < value.length; i += 1) {
      if (!(i in value) || value[i] === undefined) {
        throw new Error(`Sparse array hole or undefined element at index ${i} rejected in canonical JSON.`);
      }
      out.push(normalizeForCanonicalJson(value[i], seen, strict));
    }
    seen.delete(value);
    return out;
  }
  if (isStrictPlainObject(value)) {
    if (seen.has(value)) {
      throw new Error('Circular object references are rejected in canonical JSON.');
    }
    seen.add(value);
    const out: Record<string, unknown> = {};
    const seenNormalizedKeys = new Set<string>();
    const keys = Object.keys(value).sort();
    for (const key of keys) {
      if (FORBIDDEN_CANONICAL_KEYS.has(key)) {
        throw new Error(`Forbidden prototype-pollution key "${key}" rejected in canonical JSON.`);
      }
      if (LONE_SURROGATE_RE.test(key)) {
        throw new Error('Object key with lone Unicode surrogate rejected in canonical JSON.');
      }
      const nfc = key.normalize('NFC');
      if (seenNormalizedKeys.has(nfc)) {
        throw new Error(`Ambiguous Unicode-equivalent key collision detected for "${key}".`);
      }
      seenNormalizedKeys.add(nfc);
      const v = value[key];
      if (v === undefined) {
        if (strict) {
          throw new Error(`Undefined property "${key}" rejected in strict canonical JSON.`);
        }
        continue;
      }
      out[key] = normalizeForCanonicalJson(v, seen, strict);
    }
    seen.delete(value);
    return out;
  }
  throw new Error('Non-plain object instances are ambiguous and rejected in canonical JSON.');
}

export function canonicalJsonStringify(value: unknown): string {
  return JSON.stringify(normalizeForCanonicalJson(value, new WeakSet(), false));
}

/**
 * Strict canonical serialization for Phase 3+ evidence manifests and receipts.
 * Additionally rejects `-0`, raw `BigInt`, and explicit `undefined` properties.
 */
export function canonicalJsonStringifyStrict(value: unknown): string {
  return JSON.stringify(normalizeForCanonicalJson(value, new WeakSet(), true));
}

function bytesToHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  for (let i = 0; i < view.length; i += 1) {
    out += view[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(hex.length / 2);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto subtle API is unavailable; failing closed.');
  }
  return subtle;
}

export async function computeSha256Hex(input: string | Uint8Array): Promise<string> {
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const rawBytes = typeof input === 'string' ? encoder.encode(input) : input;
  const copy = new Uint8Array(new ArrayBuffer(rawBytes.byteLength));
  copy.set(rawBytes);
  const digest = await subtle.digest('SHA-256', copy);
  return bytesToHex(digest);
}

/**
 * Produces the canonical signable payload of a receipt, excluding mutable
 * signature bytes so HMAC/Ed25519 verification binds every field strictly.
 */
export function buildReceiptSigningPayload(receipt: EvidenceReceipt): string {
  const { auth, ...rest } = receipt;
  return canonicalJsonStringify({
    ...rest,
    auth: {
      mode: auth.mode,
      keyId: auth.keyId,
      signedAt: auth.signedAt,
    },
  });
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function signReceiptHmac(
  receipt: EvidenceReceipt,
  secretKey: string,
  keyId: string,
  signedAt: string = new Date().toISOString(),
  options: { allowBrowserTestSymmetricSigning?: boolean } = {}
): Promise<EvidenceReceipt> {
  if (
    typeof window !== 'undefined' &&
    typeof window.document !== 'undefined' &&
    !options.allowBrowserTestSymmetricSigning
  ) {
    throw new Error(
      'Signing secrets must not be used in untrusted browser code. Issue authenticated receipts server-side or via an external signer.'
    );
  }
  if (!secretKey || secretKey.length < 16) {
    throw new Error('HMAC receipt signing key must be at least 16 characters.');
  }
  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const draft: EvidenceReceipt = {
    ...receipt,
    auth: {
      mode: 'HMAC_SHA256_DETACHED',
      keyId,
      signedAt,
    },
  };
  const payload = buildReceiptSigningPayload(draft);
  const keyData = encoder.encode(secretKey);
  const cryptoKey = await subtle.importKey(
    'raw',
    keyData,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await subtle.sign('HMAC', cryptoKey, encoder.encode(payload));
  return {
    ...draft,
    auth: {
      ...draft.auth,
      signatureHex: bytesToHex(sig),
    },
  };
}

export async function verifyReceiptHmac(
  receipt: EvidenceReceipt,
  secretKey: string
): Promise<boolean> {
  if (receipt.auth.mode !== 'HMAC_SHA256_DETACHED') return false;
  const sigHex = receipt.auth.signatureHex;
  if (!sigHex || !SIGNATURE_HEX_RE.test(sigHex) || sigHex.length !== 64) return false;
  if (!secretKey) return false;

  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const payload = buildReceiptSigningPayload(receipt);
  const cryptoKey = await subtle.importKey(
    'raw',
    encoder.encode(secretKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const expectedBuf = await subtle.sign('HMAC', cryptoKey, encoder.encode(payload));
  const expectedHex = bytesToHex(expectedBuf);
  // Also double-check bytes length matches parsed hex
  if (hexToBytes(sigHex).byteLength !== 32) return false;
  return timingSafeHexEqual(expectedHex, sigHex);
}

const VALID_EVIDENCE_CLASSES: ReadonlySet<string> = new Set([
  'SIMULATION',
  'BROWSER_LOCAL_COMPUTATION',
  'LOCAL_EXECUTION',
  'INDEPENDENT_REPLAY',
  'FORMAL_PROOF',
]);

const VALID_ROLES: ReadonlySet<string> = new Set([
  'knowledge',
  'execution',
  'advisory_ai',
  'verification_authority',
]);

export async function validateEvidenceReceipt(
  receipt: unknown,
  expectation: ReceiptValidationExpectation = {}
): Promise<ReceiptValidationResult> {
  const checkedAt = expectation.nowIso ?? new Date().toISOString();
  const failureCodes: EvidenceValidationFailureCode[] = [];
  const reasons: string[] = [];
  const providers = expectation.providers ?? FOUNDRY_PROVIDER_REGISTRY;

  const fail = (code: EvidenceValidationFailureCode, reason: string) => {
    if (!failureCodes.includes(code)) failureCodes.push(code);
    reasons.push(reason);
  };

  if (!isPlainObject(receipt) || receipt.schema !== EVIDENCE_PROTOCOL_SCHEMA) {
    return {
      valid: false,
      authenticatedExternal: false,
      independentPublicKeyAttested: false,
      attestationKind: 'UNSIGNED_LOCAL',
      canonicalSerializationRule: CANONICAL_SERIALIZATION_RULE,
      isSimulationOrBrowserLocal: true,
      failureCodes: ['SCHEMA_INVALID'],
      reasons: [`Receipt must be an object matching schema "${EVIDENCE_PROTOCOL_SCHEMA}".`],
      checkedAt,
    };
  }

  const r = receipt as unknown as EvidenceReceipt;

  // Required string fields
  const requiredFields: Array<[keyof EvidenceReceipt, unknown]> = [
    ['receiptId', r.receiptId],
    ['experimentId', r.experimentId],
    ['capabilityId', r.capabilityId],
    ['providerId', r.providerId],
    ['sourceRevision', r.sourceRevision],
    ['verificationMethod', r.verificationMethod],
    ['issuerId', r.issuerId],
    ['policyVersion', r.policyVersion],
    ['issuedAt', r.issuedAt],
  ];
  for (const [field, val] of requiredFields) {
    if (typeof val !== 'string' || val.trim().length === 0) {
      fail('MISSING_REQUIRED_FIELD', `Required receipt field "${String(field)}" is missing or empty.`);
    }
  }

  if (!VALID_EVIDENCE_CLASSES.has(r.evidenceClass)) {
    fail('SCHEMA_INVALID', `Unknown evidenceClass "${String(r.evidenceClass)}".`);
  }

  if (!VALID_ROLES.has(r.providerRole)) {
    fail('SCHEMA_INVALID', `Invalid providerRole "${String(r.providerRole)}".`);
  }

  if (!VALID_ROLES.has(r.issuerRole)) {
    fail('SCHEMA_INVALID', `Invalid issuerRole "${String(r.issuerRole)}".`);
  }

  if (typeof r.inputDigest !== 'string' || !SHA256_HEX_RE.test(r.inputDigest)) {
    fail('INVALID_DIGEST_FORMAT', 'inputDigest must be a 64-character lowercase SHA-256 hex digest.');
  }

  if (typeof r.outputDigest !== 'string' || !SHA256_HEX_RE.test(r.outputDigest)) {
    fail('INVALID_DIGEST_FORMAT', 'outputDigest must be a 64-character lowercase SHA-256 hex digest.');
  }

  if (!isPlainObject(r.environment) || typeof r.environment.runtimeId !== 'string' || !r.environment.runtimeId.trim()) {
    fail('MISSING_REQUIRED_FIELD', 'environment.runtimeId is required.');
  }

  if (!isPlainObject(r.toolchainVersions) || Object.keys(r.toolchainVersions).length === 0) {
    fail('MISSING_REQUIRED_FIELD', 'toolchainVersions must declare at least one tool version.');
  }

  if (!isPlainObject(r.replayLineage) || typeof r.replayLineage.replayIndex !== 'number' || r.replayLineage.replayIndex < 0) {
    fail('INVALID_REPLAY_LINEAGE', 'replayLineage must include a non-negative numeric replayIndex.');
  }

  if (!isPlainObject(r.auth) || typeof r.auth.mode !== 'string') {
    fail('MISSING_REQUIRED_FIELD', 'auth metadata with mode is required.');
  }

  // Provider registry check — generic by role, never hardcoded by provider name
  const registeredProvider = providers.find((p) => p.id === r.providerId);
  if (!registeredProvider) {
    fail('UNKNOWN_PROVIDER', `Provider "${r.providerId}" is not registered in the Foundry provider registry.`);
  } else {
    if (registeredProvider.role !== r.providerRole) {
      fail(
        'PROVIDER_ROLE_MISMATCH',
        `Receipt claims role "${r.providerRole}" for provider "${r.providerId}", but registry declares "${registeredProvider.role}".`
      );
    }
    if (
      (r.evidenceClass === 'LOCAL_EXECUTION' || r.evidenceClass === 'INDEPENDENT_REPLAY') &&
      (registeredProvider.role === 'knowledge' || registeredProvider.role === 'advisory_ai')
    ) {
      fail(
        'UNAUTHORIZED_PROVIDER_ROLE',
        `Provider "${r.providerId}" with role "${registeredProvider.role}" cannot issue "${r.evidenceClass}" receipts.`
      );
    }
    if (
      r.evidenceClass === 'FORMAL_PROOF' &&
      registeredProvider.role !== 'verification_authority' &&
      registeredProvider.role !== 'execution'
    ) {
      fail(
        'UNAUTHORIZED_PROVIDER_ROLE',
        `Provider "${r.providerId}" with role "${registeredProvider.role}" cannot produce FORMAL_PROOF receipts.`
      );
    }
  }

  // Issuer check — generic by role
  const registeredIssuer = providers.find((p) => p.id === r.issuerId);
  if (!registeredIssuer) {
    fail('UNKNOWN_ISSUER', `Issuer "${r.issuerId}" is not registered in the Foundry provider registry.`);
  } else {
    if (registeredIssuer.role !== r.issuerRole) {
      fail(
        'PROVIDER_ROLE_MISMATCH',
        `Receipt claims issuerRole "${r.issuerRole}" for "${r.issuerId}", but registry declares "${registeredIssuer.role}".`
      );
    }
    if (
      (r.evidenceClass === 'FORMAL_PROOF' || expectation.requireAuthenticatedExternal) &&
      (registeredIssuer.role === 'knowledge' || registeredIssuer.role === 'advisory_ai')
    ) {
      fail(
        'UNAUTHORIZED_ISSUER_ROLE',
        `Issuer "${r.issuerId}" with role "${registeredIssuer.role}" is not authorized to attest external or formal receipts.`
      );
    }
  }

  // Revocation & supersession checks
  if (r.revocationState === 'REVOKED' || expectation.revokedReceiptIds?.has(r.receiptId)) {
    fail(
      'RECEIPT_REVOKED',
      `Receipt "${r.receiptId}" is REVOKED${r.revokedReason ? `: ${r.revokedReason}` : ''}.`
    );
  }
  if (r.revocationState === 'SUPERSEDED' || Boolean(r.supersededByReceiptId)) {
    fail(
      'RECEIPT_SUPERSEDED',
      `Receipt "${r.receiptId}" has been SUPERSEDED${r.supersededByReceiptId ? ` by "${r.supersededByReceiptId}"` : ''}.`
    );
  }

  // Expiration / staleness check
  if (r.expiresAt) {
    const expMs = Date.parse(r.expiresAt);
    const nowMs = Date.parse(checkedAt);
    if (Number.isNaN(expMs) || expMs <= nowMs) {
      fail('RECEIPT_EXPIRED', `Receipt "${r.receiptId}" expired at "${r.expiresAt}".`);
    }
  }

  // Explicit binding checks
  if (expectation.experimentId && r.experimentId !== expectation.experimentId) {
    fail(
      'EXPERIMENT_BINDING_MISMATCH',
      `Receipt binds experiment "${r.experimentId}", expected "${expectation.experimentId}".`
    );
  }
  if (expectation.capabilityId && r.capabilityId !== expectation.capabilityId) {
    fail(
      'CAPABILITY_BINDING_MISMATCH',
      `Receipt binds capability "${r.capabilityId}", expected "${expectation.capabilityId}".`
    );
  }
  if (expectation.sourceRevision && r.sourceRevision !== expectation.sourceRevision) {
    fail(
      'SOURCE_REVISION_MISMATCH',
      `Receipt binds revision "${r.sourceRevision}", expected "${expectation.sourceRevision}".`
    );
  }
  if (expectation.inputDigest && r.inputDigest !== expectation.inputDigest) {
    fail(
      'INPUT_DIGEST_MISMATCH',
      `Receipt inputDigest mismatch.`
    );
  }
  if (expectation.outputDigest && r.outputDigest !== expectation.outputDigest) {
    fail(
      'OUTPUT_DIGEST_MISMATCH',
      `Receipt outputDigest mismatch.`
    );
  }
  if (expectation.policyVersion && r.policyVersion !== expectation.policyVersion) {
    fail(
      'POLICY_VERSION_MISMATCH',
      `Receipt policyVersion "${r.policyVersion}" does not match required "${expectation.policyVersion}".`
    );
  }

  // Distinguish simulation / browser-local from authenticated external evidence
  const isSimulationOrBrowserLocal =
    r.evidenceClass === 'SIMULATION' || r.evidenceClass === 'BROWSER_LOCAL_COMPUTATION';

  if (expectation.requireAuthenticatedExternal) {
    if (r.evidenceClass === 'SIMULATION') {
      fail(
        'SIMULATION_NOT_AUTHENTICATED',
        'Policy simulation receipts cannot satisfy authenticated external evidence requirements.'
      );
    }
    if (r.evidenceClass === 'BROWSER_LOCAL_COMPUTATION') {
      fail(
        'BROWSER_LOCAL_NOT_EXTERNAL_QUALIFIED',
        'Browser-local mathematical computation is distinct from qualified external execution receipts.'
      );
    }
    if (r.auth.mode === 'UNSIGNED_SIMULATION' || r.auth.mode === 'BROWSER_LOCAL_SHA256') {
      fail(
        'SIGNATURE_REQUIRED',
        `Auth mode "${r.auth.mode}" cannot satisfy authenticated external evidence requirements.`
      );
    }
  }

  // Replay lineage validation
  if (expectation.requireIndependentReplay || r.evidenceClass === 'INDEPENDENT_REPLAY') {
    if (!r.replayLineage.parentReceiptId) {
      fail('INVALID_REPLAY_LINEAGE', 'Independent replay receipt must reference a parentReceiptId.');
    }
    if (!r.replayLineage.independentImplementation) {
      fail('INVALID_REPLAY_LINEAGE', 'Replay receipt must declare independentImplementation: true.');
    }
    if (expectation.parentReceipt) {
      const parent = expectation.parentReceipt;
      if (r.replayLineage.parentReceiptId !== parent.receiptId) {
        fail(
          'INVALID_REPLAY_LINEAGE',
          `Replay parentReceiptId "${r.replayLineage.parentReceiptId}" does not match "${parent.receiptId}".`
        );
      }
      if (r.replayLineage.replayIndex <= parent.replayLineage.replayIndex) {
        fail(
          'INVALID_REPLAY_LINEAGE',
          `Replay index (${r.replayLineage.replayIndex}) must strictly exceed parent index (${parent.replayLineage.replayIndex}).`
        );
      }
      if (r.replayLineage.implementationId === parent.replayLineage.implementationId) {
        fail(
          'INVALID_REPLAY_LINEAGE',
          `Replay must use a distinct implementationId from parent ("${parent.replayLineage.implementationId}").`
        );
      }
      if (r.inputDigest !== parent.inputDigest) {
        fail('INPUT_DIGEST_MISMATCH', 'Replay inputDigest differs from parent receipt inputDigest.');
      }
      if (r.outputDigest !== parent.outputDigest) {
        fail('OUTPUT_DIGEST_MISMATCH', 'Replay outputDigest differs from parent receipt outputDigest.');
      }
      if (parent.revocationState !== 'ACTIVE') {
        fail('RECEIPT_REVOKED', `Parent receipt "${parent.receiptId}" is ${parent.revocationState}.`);
      }
    }
  }

  // Trusted issuer binding check (HMAC is symmetric only, never independent public-key attestation)
  const trustedIssuers = expectation.trustedIssuers ?? DEFAULT_TRUSTED_ISSUER_BINDINGS;
  const issuerBinding = trustedIssuers.find((b) => b.issuerId === r.issuerId);
  if (expectation.requireAuthenticatedExternal) {
    if (!issuerBinding) {
      fail(
        'UNTRUSTED_ISSUER_BINDING',
        `Issuer "${r.issuerId}" is not bound in the trusted issuer store.`
      );
    } else {
      if (issuerBinding.expectedRole !== r.issuerRole) {
        fail(
          'UNAUTHORIZED_ISSUER_ROLE',
          `Issuer "${r.issuerId}" role "${r.issuerRole}" mismatches trusted binding "${issuerBinding.expectedRole}".`
        );
      }
      if (!issuerBinding.allowedAuthModes.includes(r.auth.mode)) {
        fail(
          'UNTRUSTED_ISSUER_BINDING',
          `Auth mode "${r.auth.mode}" is not allowed for trusted issuer "${r.issuerId}".`
        );
      }
    }
  }

  // Cryptographic signature validation
  let signatureVerified = false;
  let attestationKind: AttestationKind = 'UNSIGNED_LOCAL';
  let independentPublicKeyAttested = false;

  if (r.auth.mode === 'HMAC_SHA256_DETACHED') {
    attestationKind = 'SYMMETRIC_SHARED_SECRET_HMAC';
    if (expectation.requireIndependentPublicKeyAttestation) {
      fail(
        'HMAC_NOT_INDEPENDENT_ATTESTATION',
        'HMAC-SHA256 uses a shared symmetric secret and cannot satisfy independent public-key attestation requirements.'
      );
    }
    if (!r.auth.keyId || !r.auth.signatureHex) {
      fail('SIGNATURE_REQUIRED', 'HMAC_SHA256_DETACHED receipt requires keyId and signatureHex.');
    } else if (expectation.resolveHmacKey) {
      const key = expectation.resolveHmacKey(r.auth.keyId);
      if (!key) {
        fail('SIGNATURE_INVALID', `Unknown HMAC keyId "${r.auth.keyId}".`);
      } else {
        const ok = await verifyReceiptHmac(r, key);
        if (!ok) {
          fail('SIGNATURE_INVALID', 'HMAC-SHA256 receipt signature verification failed.');
        } else {
          signatureVerified = true;
        }
      }
    } else if (expectation.requireAuthenticatedExternal) {
      fail('SIGNATURE_INVALID', 'No key resolver provided to verify HMAC-SHA256 receipt signature.');
    }
  } else if (r.auth.mode === 'ED25519_DETACHED') {
    attestationKind = 'ASYMMETRIC_PUBLIC_KEY_ED25519';
    if (expectation.requireAuthenticatedExternal || expectation.requireIndependentPublicKeyAttestation) {
      fail(
        'UNSUPPORTED_AUTH_MODE',
        'ED25519_DETACHED verification requires an external public-key verifier binding; failing closed.'
      );
    }
  } else if (
    r.auth.mode !== 'UNSIGNED_SIMULATION' &&
    r.auth.mode !== 'BROWSER_LOCAL_SHA256'
  ) {
    fail('UNSUPPORTED_AUTH_MODE', `Unsupported receipt auth mode "${String(r.auth.mode)}".`);
  }

  // Independently anchored evidence checkpoint check
  if (expectation.requireAnchoredCheckpoint) {
    if (!expectation.anchoredCheckpoint || !expectation.journalForCheckpoint) {
      fail(
        'CHECKPOINT_ANCHOR_REQUIRED',
        'Validation requires both an anchored EvidenceJournalCheckpoint and the EvidenceJournal containing the receipt.'
      );
    } else {
      const cpCheck = await verifyJournalAgainstCheckpoint(
        expectation.journalForCheckpoint,
        expectation.anchoredCheckpoint,
        expectation.priorCheckpoints ?? []
      );
      if (!cpCheck.valid) {
        fail('CHECKPOINT_ANCHOR_INVALID', cpCheck.reason);
      } else {
        const presentInAnchoredPrefix = expectation.journalForCheckpoint.entries
          .slice(0, expectation.anchoredCheckpoint.entryCount)
          .some((e) => e.receipt.receiptId === r.receiptId);
        if (!presentInAnchoredPrefix) {
          fail(
            'CHECKPOINT_ANCHOR_INVALID',
            `Receipt "${r.receiptId}" is not included inside anchored checkpoint "${expectation.anchoredCheckpoint.checkpointId}" (${expectation.anchoredCheckpoint.entryCount} entries).`
          );
        }
      }
    }
  }

  const valid = failureCodes.length === 0;
  const authenticatedExternal =
    valid && !isSimulationOrBrowserLocal && signatureVerified;
  independentPublicKeyAttested = false; // Remains false until a qualified Ed25519 verifier is bound

  return {
    valid,
    authenticatedExternal,
    independentPublicKeyAttested,
    attestationKind,
    canonicalSerializationRule: CANONICAL_SERIALIZATION_RULE,
    isSimulationOrBrowserLocal,
    failureCodes,
    reasons,
    checkedAt,
    receiptId: r.receiptId,
    evidenceClass: r.evidenceClass,
  };
}

/**
 * Computes the canonical SHA-256 digest over an entire EvidenceReceipt,
 * binding all fields including signature metadata.
 */
export async function computeReceiptDigestSha256(
  receipt: EvidenceReceipt
): Promise<string> {
  return computeSha256Hex(canonicalJsonStringify(receipt));
}

/**
 * Performs validation strictly inside the protected authority boundary and
 * issues an opaque frozen token backed by a module-private WeakMap.
 */
export async function validateReceiptInAuthorityBoundary(params: {
  receipt: EvidenceReceipt;
  subjectId: string;
  expectation?: ReceiptValidationExpectation;
}): Promise<{
  validation: ReceiptValidationResult;
  token?: AuthorityValidatedReceiptToken;
}> {
  const { receipt, subjectId, expectation = {} } = params;
  const validation = await validateEvidenceReceipt(receipt, expectation);
  if (!validation.valid) {
    return { validation };
  }
  const canonicalReceiptJson = canonicalJsonStringify(receipt);
  const receiptDigestSha256 = await computeSha256Hex(canonicalReceiptJson);
  const token = Object.freeze({
    __brand: 'UOR_AUTHORITY_VALIDATED_RECEIPT_TOKEN_V1' as const,
    receiptId: receipt.receiptId,
    receiptDigestSha256,
    subjectId,
    policyVersion: receipt.policyVersion,
    issuerId: receipt.issuerId,
    issuerRole: receipt.issuerRole,
    evidenceClass: receipt.evidenceClass,
    authenticatedExternal: validation.authenticatedExternal,
    isSimulationOrBrowserLocal: validation.isSimulationOrBrowserLocal,
    validatedAt: validation.checkedAt,
  });
  AUTHORITY_TOKEN_REGISTRY.set(token, Object.freeze({
    receiptDigestSha256,
    canonicalReceiptJson,
    subjectId,
    experimentId: receipt.experimentId,
    capabilityId: receipt.capabilityId,
    sourceRevision: receipt.sourceRevision,
    policyVersion: receipt.policyVersion,
    issuerId: receipt.issuerId,
    issuerRole: receipt.issuerRole,
    evidenceClass: receipt.evidenceClass,
    authenticatedExternal: validation.authenticatedExternal,
    isSimulationOrBrowserLocal: validation.isSimulationOrBrowserLocal,
    validatedAt: validation.checkedAt,
    receiptId: receipt.receiptId,
  }));
  return { validation, token };
}

/**
 * Verifies an opaque authority token strictly via the module-private WeakMap,
 * rejecting fabricated/cloned objects, substituted descriptors/subjects,
 * mismatched receipt digests, policy drift, issuer drift, revocation, and
 * stale validation timestamps.
 */
export async function verifyAuthorityValidationToken(params: {
  token: unknown;
  receipt: EvidenceReceipt;
  expectedSubjectId: string;
  expectedExperimentId?: string;
  expectedPolicyVersion?: string;
  expectedIssuerId?: string;
  revokedReceiptIds?: ReadonlySet<string>;
  nowIso?: string;
  maxAgeMs?: number;
}): Promise<{
  ok: boolean;
  failureCode?: AuthorityTokenFailureCode;
  record?: Readonly<InternalAuthorityRecord>;
  reason: string;
}> {
  const {
    token,
    receipt,
    expectedSubjectId,
    expectedExperimentId,
    expectedPolicyVersion,
    expectedIssuerId,
    revokedReceiptIds,
    nowIso = new Date().toISOString(),
    maxAgeMs = 5 * 60 * 1000,
  } = params;

  if (typeof token !== 'object' || token === null) {
    return {
      ok: false,
      failureCode: 'FORGED_OR_UNISSUED_TOKEN',
      reason: 'Validation token is missing or not an authority-issued object.',
    };
  }
  const record = AUTHORITY_TOKEN_REGISTRY.get(token);
  if (!record) {
    return {
      ok: false,
      failureCode: 'FORGED_OR_UNISSUED_TOKEN',
      reason:
        'Caller-supplied validation result is rejected: token was not issued inside the protected evidence authority boundary.',
    };
  }
  if (receipt.revocationState !== 'ACTIVE' || revokedReceiptIds?.has(receipt.receiptId) || revokedReceiptIds?.has(record.receiptId)) {
    return {
      ok: false,
      failureCode: 'RECEIPT_REVOKED',
      reason: `Receipt "${receipt.receiptId}" is no longer ACTIVE (revoked or superseded).`,
    };
  }
  const actualDigest = await computeReceiptDigestSha256(receipt);
  if (actualDigest !== record.receiptDigestSha256) {
    return {
      ok: false,
      failureCode: 'RECEIPT_DIGEST_MISMATCH',
      reason: 'Supplied receipt digest does not match the exact receipt validated by the authority token.',
    };
  }
  if (record.subjectId !== expectedSubjectId) {
    return {
      ok: false,
      failureCode: 'SUBJECT_BINDING_MISMATCH',
      reason: `Validation token binds subject "${record.subjectId}", expected "${expectedSubjectId}".`,
    };
  }
  if (expectedExperimentId && record.experimentId !== expectedExperimentId) {
    return {
      ok: false,
      failureCode: 'EXPERIMENT_BINDING_MISMATCH',
      reason: `Validation token binds experiment "${record.experimentId}", expected "${expectedExperimentId}".`,
    };
  }
  if (expectedPolicyVersion && record.policyVersion !== expectedPolicyVersion) {
    return {
      ok: false,
      failureCode: 'POLICY_VERSION_MISMATCH',
      reason: `Validation token policy "${record.policyVersion}" does not match required "${expectedPolicyVersion}".`,
    };
  }
  if (expectedIssuerId && record.issuerId !== expectedIssuerId) {
    return {
      ok: false,
      failureCode: 'ISSUER_BINDING_MISMATCH',
      reason: `Validation token issuer "${record.issuerId}" does not match required "${expectedIssuerId}".`,
    };
  }
  const validatedMs = Date.parse(record.validatedAt);
  const nowMs = Date.parse(nowIso);
  if (Number.isNaN(validatedMs) || Number.isNaN(nowMs) || nowMs - validatedMs > maxAgeMs || validatedMs > nowMs + 60_000) {
    return {
      ok: false,
      failureCode: 'STALE_VALIDATION_TOKEN',
      reason: `Validation token issued at "${record.validatedAt}" is stale relative to "${nowIso}" (maxAgeMs=${maxAgeMs}).`,
    };
  }
  return {
    ok: true,
    record,
    reason: `Authority token verified for receipt "${record.receiptId}" bound to subject "${record.subjectId}".`,
  };
}

/**
 * Synchronous structural & canonical-receipt equality check against the
 * module-private WeakMap. When `receipt` is provided, rejects any tampered
 * or substituted receipt clone even before async SHA-256 verification.
 * Always pair with async `verifyAuthorityValidationToken` for full checks.
 */
export function lookupAuthorityTokenSync(
  token: unknown,
  receipt?: EvidenceReceipt
): Readonly<InternalAuthorityRecord> | undefined {
  if (typeof token !== 'object' || token === null) return undefined;
  const record = AUTHORITY_TOKEN_REGISTRY.get(token);
  if (!record) return undefined;
  if (receipt !== undefined) {
    try {
      if (canonicalJsonStringify(receipt) !== record.canonicalReceiptJson) {
        return undefined;
      }
    } catch {
      return undefined;
    }
  }
  return record;
}

/**
 * Hash-chained, strictly append-only Evidence Journal.
 */
export interface EvidenceJournalEntry {
  index: number;
  entryId: string;
  recordedAt: string;
  eventType:
    | 'RECEIPT_RECORDED'
    | 'RECEIPT_REVOKED'
    | 'RECEIPT_SUPERSEDED'
    | 'COUNTEREXAMPLE_RECORDED';
  receipt: EvidenceReceipt;
  previousEntryHash: string;
  entryHash: string;
  note?: string;
}

export interface EvidenceJournal {
  schema: typeof EVIDENCE_JOURNAL_SCHEMA;
  createdAt: string;
  entries: readonly EvidenceJournalEntry[];
}

export const GENESIS_ENTRY_HASH = '0'.repeat(64);

export function createEvidenceJournal(createdAt: string = new Date().toISOString()): EvidenceJournal {
  return {
    schema: EVIDENCE_JOURNAL_SCHEMA,
    createdAt,
    entries: [],
  };
}

async function computeJournalEntryHash(
  entryWithoutHash: Omit<EvidenceJournalEntry, 'entryHash'>
): Promise<string> {
  return computeSha256Hex(canonicalJsonStringify(entryWithoutHash));
}

export async function appendJournalEntry(
  journal: EvidenceJournal,
  input: {
    entryId: string;
    eventType: EvidenceJournalEntry['eventType'];
    receipt: EvidenceReceipt;
    recordedAt?: string;
    note?: string;
  }
): Promise<EvidenceJournal> {
  if (journal.entries.some((e) => e.entryId === input.entryId)) {
    throw new Error(`Duplicate journal entryId "${input.entryId}" rejected (append-only).`);
  }
  const index = journal.entries.length;
  const previousEntryHash =
    index === 0 ? GENESIS_ENTRY_HASH : journal.entries[index - 1].entryHash;

  const base: Omit<EvidenceJournalEntry, 'entryHash'> = {
    index,
    entryId: input.entryId,
    recordedAt: input.recordedAt ?? new Date().toISOString(),
    eventType: input.eventType,
    receipt: structuredClone(input.receipt),
    previousEntryHash,
    note: input.note,
  };
  const entryHash = await computeJournalEntryHash(base);
  const entry: EvidenceJournalEntry = { ...base, entryHash };

  return {
    ...journal,
    entries: [...journal.entries, entry],
  };
}

export interface JournalIntegrityResult {
  valid: boolean;
  entryCount: number;
  brokenAtIndex?: number;
  reason?: string;
}

export async function verifyEvidenceJournalIntegrity(
  journal: EvidenceJournal
): Promise<JournalIntegrityResult> {
  if (!journal || journal.schema !== EVIDENCE_JOURNAL_SCHEMA || !Array.isArray(journal.entries)) {
    return {
      valid: false,
      entryCount: 0,
      brokenAtIndex: 0,
      reason: `Journal schema mismatch; expected "${EVIDENCE_JOURNAL_SCHEMA}".`,
    };
  }

  const seenIds = new Set<string>();
  let expectedPrev = GENESIS_ENTRY_HASH;

  for (let i = 0; i < journal.entries.length; i += 1) {
    const entry = journal.entries[i];
    if (entry.index !== i) {
      return {
        valid: false,
        entryCount: journal.entries.length,
        brokenAtIndex: i,
        reason: `Entry index mismatch at position ${i}: found ${entry.index}.`,
      };
    }
    if (seenIds.has(entry.entryId)) {
      return {
        valid: false,
        entryCount: journal.entries.length,
        brokenAtIndex: i,
        reason: `Duplicate entryId "${entry.entryId}" detected at index ${i}.`,
      };
    }
    seenIds.add(entry.entryId);

    if (entry.previousEntryHash !== expectedPrev) {
      return {
        valid: false,
        entryCount: journal.entries.length,
        brokenAtIndex: i,
        reason: `Broken hash chain at index ${i}: previousEntryHash does not match prior entryHash.`,
      };
    }

    const { entryHash, ...rest } = entry;
    const recomputed = await computeJournalEntryHash(rest);
    if (recomputed !== entryHash) {
      return {
        valid: false,
        entryCount: journal.entries.length,
        brokenAtIndex: i,
        reason: `Tampered entry detected at index ${i}: entryHash mismatch.`,
      };
    }
    expectedPrev = entryHash;
  }

  return {
    valid: true,
    entryCount: journal.entries.length,
  };
}

/**
 * Trusted Checkpoint Anchoring for the Evidence Journal.
 * Detects truncation, rollback, replacement, reordering, and conflicting forks.
 */
export interface EvidenceJournalCheckpoint {
  schema: typeof EVIDENCE_CHECKPOINT_SCHEMA;
  checkpointId: string;
  anchorAuthority: string;
  entryCount: number;
  headEntryHash: string;
  anchoredAt: string;
  canonicalSerializationRule: typeof CANONICAL_SERIALIZATION_RULE;
}

export async function createJournalCheckpoint(
  journal: EvidenceJournal,
  checkpointId: string,
  anchorAuthority: string,
  anchoredAt: string = new Date().toISOString()
): Promise<EvidenceJournalCheckpoint> {
  const integrity = await verifyEvidenceJournalIntegrity(journal);
  if (!integrity.valid) {
    throw new Error(`Cannot anchor corrupted journal: ${integrity.reason}`);
  }
  const headEntryHash =
    journal.entries.length === 0
      ? GENESIS_ENTRY_HASH
      : journal.entries[journal.entries.length - 1].entryHash;

  return {
    schema: EVIDENCE_CHECKPOINT_SCHEMA,
    checkpointId,
    anchorAuthority,
    entryCount: journal.entries.length,
    headEntryHash,
    anchoredAt,
    canonicalSerializationRule: CANONICAL_SERIALIZATION_RULE,
  };
}

export type CheckpointFailureCode =
  | 'CHAIN_CORRUPTED'
  | 'JOURNAL_TRUNCATION'
  | 'JOURNAL_ROLLBACK_OR_REPLACEMENT'
  | 'CONFLICTING_CHECKPOINT_HISTORY';

export async function verifyJournalAgainstCheckpoint(
  journal: EvidenceJournal,
  checkpoint: EvidenceJournalCheckpoint,
  priorCheckpoints: readonly EvidenceJournalCheckpoint[] = []
): Promise<{
  valid: boolean;
  failureCode?: CheckpointFailureCode;
  reason: string;
}> {
  const integrity = await verifyEvidenceJournalIntegrity(journal);
  if (!integrity.valid) {
    return {
      valid: false,
      failureCode: 'CHAIN_CORRUPTED',
      reason: `Journal failed hash-chain verification: ${integrity.reason}`,
    };
  }

  for (const prev of priorCheckpoints) {
    if (prev.entryCount === checkpoint.entryCount && prev.headEntryHash !== checkpoint.headEntryHash) {
      return {
        valid: false,
        failureCode: 'CONFLICTING_CHECKPOINT_HISTORY',
        reason: `Conflicting checkpoints at entryCount=${checkpoint.entryCount}: "${prev.checkpointId}" vs "${checkpoint.checkpointId}".`,
      };
    }
  }

  if (journal.entries.length < checkpoint.entryCount) {
    return {
      valid: false,
      failureCode: 'JOURNAL_TRUNCATION',
      reason: `Journal has ${journal.entries.length} entries, fewer than anchored checkpoint count ${checkpoint.entryCount}.`,
    };
  }

  const anchoredHead =
    checkpoint.entryCount === 0
      ? GENESIS_ENTRY_HASH
      : journal.entries[checkpoint.entryCount - 1].entryHash;

  if (anchoredHead !== checkpoint.headEntryHash) {
    return {
      valid: false,
      failureCode: 'JOURNAL_ROLLBACK_OR_REPLACEMENT',
      reason: `Entry hash at anchored index ${checkpoint.entryCount - 1} does not match checkpoint "${checkpoint.checkpointId}" (rollback, replacement, or reordering detected).`,
    };
  }

  return {
    valid: true,
    reason: `Journal verified against anchored checkpoint "${checkpoint.checkpointId}" (${checkpoint.entryCount} entries).`,
  };
}

export interface QuarantinedEvidenceSnapshot {
  quarantinedAt: string;
  rawPayload: string;
  rawSha256: string;
  reason: string;
}

export async function recoverEvidenceJournalFromJson(rawJson: string): Promise<{
  ok: boolean;
  journal: EvidenceJournal;
  recovered: boolean;
  diagnostic: string;
  quarantine?: QuarantinedEvidenceSnapshot;
}> {
  const buildQuarantine = async (reason: string): Promise<QuarantinedEvidenceSnapshot> => {
    let rawSha256 = 'unavailable';
    try {
      rawSha256 = await computeSha256Hex(rawJson);
    } catch {
      rawSha256 = 'crypto-unavailable';
    }
    return {
      quarantinedAt: new Date().toISOString(),
      rawPayload: rawJson,
      rawSha256,
      reason,
    };
  };

  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isPlainObject(parsed) || parsed.schema !== EVIDENCE_JOURNAL_SCHEMA) {
      const reason = 'Invalid evidence journal schema; quarantined raw snapshot for forensic inspection.';
      return {
        ok: false,
        journal: createEvidenceJournal(),
        recovered: true,
        diagnostic: reason,
        quarantine: await buildQuarantine(reason),
      };
    }
    const candidate = parsed as unknown as EvidenceJournal;
    const integrity = await verifyEvidenceJournalIntegrity(candidate);
    if (!integrity.valid) {
      const reason = `Journal integrity check failed (${integrity.reason}); preserved raw snapshot in forensic quarantine.`;
      return {
        ok: false,
        journal: createEvidenceJournal(),
        recovered: true,
        diagnostic: reason,
        quarantine: await buildQuarantine(reason),
      };
    }
    return {
      ok: true,
      journal: candidate,
      recovered: false,
      diagnostic: `Recovered verified append-only journal with ${integrity.entryCount} entry(s).`,
    };
  } catch {
    const reason = 'Malformed JSON in evidence journal store; preserved raw snapshot in forensic quarantine.';
    return {
      ok: false,
      journal: createEvidenceJournal(),
      recovered: true,
      diagnostic: reason,
      quarantine: await buildQuarantine(reason),
    };
  }
}
