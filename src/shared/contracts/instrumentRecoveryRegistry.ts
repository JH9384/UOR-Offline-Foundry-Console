/**
 * Research Instrument Recovery Registry (v1)
 *
 * Machine-readable recovery and onboarding records across the expanded
 * authorized research corpus (afflom, UOR-Foundation, JH9384 repositories,
 * historical research archives, supplied project files, and owner-provided
 * source manifests).
 *
 * Epistemic discipline:
 * - An unsuccessful public repository search is NEVER treated as proof that
 *   an instrument does not exist.
 * - Missing historical implementations are explicitly marked
 *   `PENDING_ARCHIVE_OR_MANIFEST` and are NEVER fabricated.
 * - Historical source drift (e.g. JH9384/verdant-aqm vs afflom/verdant-aqm)
 *   is explicitly preserved and flagged rather than silently overwritten.
 */

export const INSTRUMENT_RECOVERY_REGISTRY_SCHEMA =
  'uor.foundry.instrument-recovery-registry.v1' as const;

export type DiscoveryNamespace =
  | 'afflom'
  | 'UOR-Foundation'
  | 'JH9384'
  | 'historical_archive'
  | 'supplied_project_files'
  | 'owner_source_manifest';

export type RecoveryStatus =
  | 'RECOVERED_AND_PINNED'
  | 'RECOVERED_CANDIDATE_UNAUDITED'
  | 'PARTIALLY_RECOVERED'
  | 'PENDING_ARCHIVE_OR_MANIFEST';

export type InstrumentQualificationStatus =
  | 'DECLARED'
  | 'TESTED'
  | 'REPRODUCED'
  | 'PROVED'
  | 'QUALIFIED';

export interface RecoveryHistoricalVersion {
  label: string;
  sourceLocation: string;
  revisionOrDigest: string;
  note: string;
}

export interface ResearchInstrumentRecoveryRecord {
  instrumentId: string;
  familyKey: string;
  originalResearchIdentity: string;
  canonicalSourceLocation: string;
  discoveryNamespacesSearched: readonly DiscoveryNamespace[];
  recoveryStatus: RecoveryStatus;
  historicalVersions: readonly RecoveryHistoricalVersion[];
  exactSourceRevisionOrSha256: string;
  mathematicalDefinitions: readonly string[];
  executableImplementations: readonly string[];
  existingTestVectors: readonly string[];
  historicalExperimentalResults: readonly string[];
  counterexamplesAndKnownLimitations: readonly string[];
  ownershipAndLicensing: string;
  dependencies: readonly string[];
  qualificationStatus: InstrumentQualificationStatus;
  proposedFoundryAdapter: string;
  executionEnabled: false;
  driftFlagged?: boolean;
  driftNote?: string;
}

export const AUTHORIZED_DISCOVERY_NAMESPACES: readonly DiscoveryNamespace[] = [
  'afflom',
  'UOR-Foundation',
  'JH9384',
  'historical_archive',
  'supplied_project_files',
  'owner_source_manifest',
] as const;

export const RESEARCH_INSTRUMENT_RECOVERY_REGISTRY: readonly ResearchInstrumentRecoveryRecord[] = [
  {
    instrumentId: 'recovery:prime-engine',
    familyKey: 'prime-engine-modular-arithmetic',
    originalResearchIdentity: 'Prime Engine / Modular Arithmetic & Prime Geodesics',
    canonicalSourceLocation: 'https://github.com/afflom/prime-router',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'RECOVERED_CANDIDATE_UNAUDITED',
    historicalVersions: [
      {
        label: 'R4 Prime Router (afflom)',
        sourceLocation: 'https://github.com/afflom/prime-router',
        revisionOrDigest: 'cbf6ed3e4afac61809f17513fd14ba6b1a016e35',
        note: 'Contains cli.py, prime_router_package.py, server.py, zeta_data, tests; Hopf S^3 & GCD prime-seeded coordinates.',
      },
      {
        label: 'W33 Prime Geodesics Data (JH9384)',
        sourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/w33_pass73_prime_geodesics.json',
        revisionOrDigest: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
        note: 'SRG(40,12,2,4) Hashimoto 480-arc prime geodesic counts pi_primes and Bass spectrum verification flags.',
      },
    ],
    exactSourceRevisionOrSha256: 'cbf6ed3e4afac61809f17513fd14ba6b1a016e35',
    mathematicalDefinitions: [
      'Modular exponentiation and residue arithmetic over Z/mZ (exact BigInt).',
      'Prime-seeded coordinate maps and Hopf S^3 unit-sphere projection (in prime-router).',
      'Graph prime geodesic counting pi_primes over Hashimoto non-backtracking operator B (in W33-Theory).',
    ],
    executableImplementations: [
      'afflom/prime-router: prime_router_package.py, cli.py, server.py (unaudited)',
      'UOR Foundry exact BigInt modPow primitive (src/shared/contracts/mathematicalObjects.ts)',
    ],
    existingTestVectors: [
      'afflom/prime-router/tests/ (not yet executed inside Foundry)',
      'JH9384/W33-Theory/w33_pass73_prime_geodesics.json (pi_primes m=1..12)',
    ],
    historicalExperimentalResults: [
      'w33_pass73_prime_geodesics.json reports status="PASS", srg_verified=true, bass_spectrum_ok=true.',
    ],
    counterexamplesAndKnownLimitations: [
      'Mapping between historical "Prime Engine" name and afflom/prime-router requires owner confirmation.',
      'Ollama Gemma integration inside prime-router is advisory AI only and MUST remain isolated from execution/verification.',
      'Local floating-point Hopf projections are not exact rational/integer arithmetic.',
    ],
    ownershipAndLicensing: 'afflom/prime-router (license audit pending); JH9384/W33-Theory (MIT)',
    dependencies: ['Python 3.11+', 'zeta_data (optional for prime-router)'],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'src/shared/instruments/modularArithmeticInstrument.ts (deferred pending owner source pin confirmation)',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:fano-plane',
    familyKey: 'fano-plane-finite-projective-geometry',
    originalResearchIdentity: 'Fano Plane PG(2,2) & Heawood Bipartite Incidence Graph',
    canonicalSourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/heawood_fano7_tetra_alignment.json',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'RECOVERED_AND_PINNED',
    historicalVersions: [
      {
        label: 'W33-Theory master (heawood_fano7_tetra_alignment.json)',
        sourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/heawood_fano7_tetra_alignment.json',
        revisionOrDigest: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
        note: 'Default branch is master (not main). Encodes 14-node, 21-edge Heawood incidence graph and 48 Fano 7-cycles.',
      },
    ],
    exactSourceRevisionOrSha256: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
    mathematicalDefinitions: [
      'PG(2,2): 7 points = GF(2)^3 \\ {0}; 7 lines = orthogonal 3-point triples (u · v = 0 mod 2).',
      'Every pair of distinct points determines a unique line; every pair of distinct lines intersects at a unique point.',
      'Exact incidence graph is the 14-vertex, 21-edge 3-regular Heawood graph.',
      'Automorphism (collineation) group Aut(PG(2,2)) = GL(3,2) ≅ PSL(2,7) of exact order 168.',
    ],
    executableImplementations: [
      'src/shared/instruments/fanoPlaneInstrument.ts (Phase 3 exact TypeScript instrument)',
      'scripts/fano_plane_reference_engine.py (independent zero-dependency Python 3 reference oracle)',
    ],
    existingTestVectors: [
      'docs/evidence/fano_plane_cross_validation_manifest.json (TS ↔ Python 3 cross-validation)',
      'JH9384/W33-Theory/heawood_fano7_tetra_alignment.json (48 Fano 7-cycles; lap_diff=0.0)',
    ],
    historicalExperimentalResults: [
      'heawood_fano7_tetra_alignment.json reports heawood_graph_nodes=14, heawood_graph_edges=21, fano_7cycles=48, lap_diff=0.0.',
    ],
    counterexamplesAndKnownLimitations: [
      'op_diff and subspace_resid in heawood_fano7_tetra_alignment.json are non-zero floating-point values (~6.71..7.78), confirming the tetra operator does NOT commute identically with the Fano 7-cycles.',
      'Browser-local TS/Python cross-validation yields TESTED/REPRODUCED status only — NOT an externally anchored cryptographic attestation.',
      'Projective orientation conventions produce 7!/168 = 30 distinct Fano labelings; canonical indexing must be pinned explicitly.',
    ],
    ownershipAndLicensing: 'JH9384/W33-Theory (MIT)',
    dependencies: ['Zero runtime dependencies (Web Crypto SHA-256 + Python 3 stdlib)'],
    qualificationStatus: 'TESTED',
    proposedFoundryAdapter: 'src/shared/instruments/fanoPlaneInstrument.ts (active Phase 3 2nd exact-arithmetic instrument)',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:octonion-algebra',
    familyKey: 'octonion-algebra',
    originalResearchIdentity: 'Octonion Algebra (O), G2 Derivations & SO(7) Embedding',
    canonicalSourceLocation: 'https://github.com/JH9384/W33-Theory',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'PARTIALLY_RECOVERED',
    historicalVersions: [
      {
        label: 'W33-Theory octonion JSON artifacts',
        sourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/octonion_derivations.json',
        revisionOrDigest: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
        note: 'Contains octonion_derivations.json (null_dim=14, fix_dim=8), octonion_g2_so7.json (basis7 skew-symmetric matrices), and octonion_rep_stats.json.',
      },
    ],
    exactSourceRevisionOrSha256: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
    mathematicalDefinitions: [
      'Non-associative, alternative 8-dimensional normed division algebra over R (Cayley-Dickson construction from quaternions).',
      'Derivation algebra Der(O) = g_2 of dimension 14 inside so(7) (dim 21).',
      'Imaginary unit multiplication encoded via an oriented Fano plane PG(2,2) labeling.',
    ],
    executableImplementations: [
      'Source generator scripts inside JH9384/W33-Theory pending full audit; no Foundry adapter implemented yet.',
    ],
    existingTestVectors: [
      'octonion_derivations.json (null_dim=14, fix_dim=8)',
      'octonion_g2_so7.json (7x7 skew-symmetric integer basis matrices)',
    ],
    historicalExperimentalResults: [
      'octonion_derivations.json records null_dim=14, fix_dim=8, killing_form=[] (empty in exported snapshot).',
    ],
    counterexamplesAndKnownLimitations: [
      'CRITICAL: Octonions are NOT associative and NOT commutative; future adapters MUST NOT assert associativity (only alternativity & Moufang identities).',
      'octonion_derivations.json has empty basis/killing_form arrays and null rank in the inspected snapshot — record as incomplete artifact.',
    ],
    ownershipAndLicensing: 'JH9384/W33-Theory (MIT)',
    dependencies: ['Fano plane orientation labeling (PG(2,2))'],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'Deferred — build after Fano plane orientation witness is pinned.',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:shape-computation',
    familyKey: 'shape-computation',
    originalResearchIdentity: 'Shape Computation / Discrete Geometric Shape Calculus',
    canonicalSourceLocation: 'PENDING_ARCHIVE_OR_MANIFEST',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'PENDING_ARCHIVE_OR_MANIFEST',
    historicalVersions: [],
    exactSourceRevisionOrSha256: 'PENDING_OWNER_SOURCE_MANIFEST',
    mathematicalDefinitions: [
      'Pending recovery of original mathematical definitions from owner archives or supplied project files.',
    ],
    executableImplementations: [],
    existingTestVectors: [],
    historicalExperimentalResults: [],
    counterexamplesAndKnownLimitations: [
      'Unlocated in public GitHub namespaces (afflom, UOR-Foundation, JH9384). This does NOT imply non-existence; private repos, local archives, or supplied manifests have not been searched.',
    ],
    ownershipAndLicensing: 'UNKNOWN_PENDING_RECOVERY',
    dependencies: [],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'TBD pending archive recovery and exact invariant specification.',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:field-computation',
    familyKey: 'field-computation',
    originalResearchIdentity: 'Field Computation (Discrete / Finite / Continuous Field Models)',
    canonicalSourceLocation: 'PENDING_ARCHIVE_OR_MANIFEST',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'PENDING_ARCHIVE_OR_MANIFEST',
    historicalVersions: [],
    exactSourceRevisionOrSha256: 'PENDING_OWNER_SOURCE_MANIFEST',
    mathematicalDefinitions: [
      'Pending recovery of canonical definition clarifying finite-field algebraic computation vs continuum/discrete PDE field updates.',
    ],
    executableImplementations: [],
    existingTestVectors: [],
    historicalExperimentalResults: [],
    counterexamplesAndKnownLimitations: [
      'Unlocated in public GitHub namespaces (afflom, UOR-Foundation, JH9384). This does NOT imply non-existence; candidate related repos (JH9384/hologram, JH9384/holospaces) require owner confirmation before linking.',
    ],
    ownershipAndLicensing: 'UNKNOWN_PENDING_RECOVERY',
    dependencies: [],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'TBD pending owner clarification of canonical repository or archive.',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:shannon-capacity',
    familyKey: 'shannon-capacity-zero-error-info-theory',
    originalResearchIdentity: 'Shannon Capacity & Zero-Error Information Theory',
    canonicalSourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/BT1607_witting_entropy_budget.json',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'PARTIALLY_RECOVERED',
    historicalVersions: [
      {
        label: 'W33-Theory entropy budget artifact',
        sourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/BT1607_witting_entropy_budget.json',
        revisionOrDigest: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
        note: 'Includes explicit self-correction note distinguishing S_min = log2(168/40) = 2.070389 from typo log2(2160/40) = 5.7549.',
      },
    ],
    exactSourceRevisionOrSha256: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
    mathematicalDefinitions: [
      'Zero-error Shannon capacity Theta(G) = sup_n alpha(G^{boxtimes n})^{1/n} (distinct from empirical ECA H1/H2 entropy).',
      'Exact rational ratios such as 168/40 = 21/5 and 2160/168 = 90/7 used inside entropy budgets.',
    ],
    executableImplementations: [
      'No standalone zero-error Shannon capacity solver recovered yet; Phase 2 ECA computes empirical H1/H2 entropy only.',
    ],
    existingTestVectors: [
      'BT1607_witting_entropy_budget.json (S_min=log2(21/5), S_T=log2(54), compression=90/7)',
    ],
    historicalExperimentalResults: [
      'BT1607_witting_entropy_budget.json documents correction_note fixing prior label typo between S_min and S_T.',
    ],
    counterexamplesAndKnownLimitations: [
      'Do NOT conflate Phase 2 empirical Shannon entropy (H1/H2) with zero-error graph Shannon capacity Theta(G).',
      'General computation of Theta(G) is open/intractable for arbitrary graphs; bounded independence-number/Lovasz theta relaxations must declare their bound type.',
    ],
    ownershipAndLicensing: 'JH9384/W33-Theory (MIT)',
    dependencies: ['Exact rational arithmetic', 'Graph strong-product bounds (future)'],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'Deferred pending dedicated zero-error capacity solver source archive.',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:obstruction-algebra',
    familyKey: 'obstruction-algebra',
    originalResearchIdentity: 'Obstruction Algebra & Cyclic/Topological Counterexample Calculus',
    canonicalSourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/PART_CCCCXXX_cyclic_cayley_obstruction_results.json',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'PARTIALLY_RECOVERED',
    historicalVersions: [
      {
        label: 'W33-Theory cyclic Cayley obstruction witness',
        sourceLocation: 'https://github.com/JH9384/W33-Theory/blob/master/PART_CCCCXXX_cyclic_cayley_obstruction_results.json',
        revisionOrDigest: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
        note: 'Documents explicit obstruction preventing global cyclic Cayley graph on Z_40 with involution 20 in an even 12-set (candidate space C(19,6)=27132).',
      },
      {
        label: 'JH9384/UOR-Atlas-UTQC (related candidate)',
        sourceLocation: 'https://github.com/JH9384/UOR-Atlas-UTQC',
        revisionOrDigest: 'b9717312e76c14c35ee7be88ac7ca71625448dff',
        note: 'MIT licensed topological quantum computing atlas; relation to Obstruction Algebra pending audit.',
      },
    ],
    exactSourceRevisionOrSha256: '481f9cae97aa4619b4ad5dbe1c6366fc963916b5',
    mathematicalDefinitions: [
      'Structured obstruction witness capturing violated axiom/invariant, finite candidate space, and non-destructive redirection.',
    ],
    executableImplementations: [
      'Phase 2 OBSTRUCTION_WITNESS descriptor and composition obstruction witnesses (src/shared/contracts/compositionContracts.ts).',
    ],
    existingTestVectors: [
      'PART_CCCCXXX_cyclic_cayley_obstruction_results.json (5 explicit checks over Z_40)',
    ],
    historicalExperimentalResults: [
      'All recorded Z_40 involution obstruction checks report passed=true, candidate space C(19,6)=27132.',
    ],
    counterexamplesAndKnownLimitations: [
      'Full algebraic formulation of Obstruction Algebra across standalone archives remains unaudited; JH9384/SPIRAL_CORE (9b4956d3) may contain Lean definitions pending inspection.',
    ],
    ownershipAndLicensing: 'JH9384/W33-Theory (MIT); JH9384/UOR-Atlas-UTQC (MIT)',
    dependencies: ['Lean 4 (for formal obstruction proofs, external only)'],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'Extend OBSTRUCTION_WITNESS contract once formal archive is audited.',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:invariant-escalation-engine',
    familyKey: 'invariant-escalation-engine',
    originalResearchIdentity: 'Invariant Escalation Engine',
    canonicalSourceLocation: 'PENDING_ARCHIVE_OR_MANIFEST',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'PENDING_ARCHIVE_OR_MANIFEST',
    historicalVersions: [],
    exactSourceRevisionOrSha256: 'PENDING_OWNER_SOURCE_MANIFEST',
    mathematicalDefinitions: [
      'Pending recovery of formal escalation rules and invariant-strength lattice from owner archives or supplied project files.',
    ],
    executableImplementations: [
      'Related planning contract: InvariantEpistemicTier (DECLARED < ASSUMED < TESTED < PROVED) in src/shared/contracts/compositionContracts.ts.',
    ],
    existingTestVectors: [],
    historicalExperimentalResults: [],
    counterexamplesAndKnownLimitations: [
      'Unlocated as a standalone repository in public GitHub namespaces (afflom, UOR-Foundation, JH9384). Does NOT imply non-existence.',
      'JH9384/theoremos (d625896c, NOASSERTION license) and JH9384/SPIRAL_CORE (9b4956d3, NOASSERTION license) remain candidate archives requiring audit.',
    ],
    ownershipAndLicensing: 'UNKNOWN_PENDING_RECOVERY',
    dependencies: [],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'TBD pending archive recovery; do not auto-promote invariant tiers without authenticated evidence.',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:uor-artifact-integrity-framework',
    familyKey: 'uor-artifact-integrity-framework',
    originalResearchIdentity: 'UOR Artifact Integrity Framework & Content Addressing',
    canonicalSourceLocation: 'https://github.com/JH9384/uor-addr',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'RECOVERED_AND_PINNED',
    historicalVersions: [
      {
        label: 'JH9384/uor-addr',
        sourceLocation: 'https://github.com/JH9384/uor-addr',
        revisionOrDigest: '41feae59daef647e018b1e4b0fb439c5c93a62f2',
        note: 'Apache-2.0 canonical content-addressing reference implementation.',
      },
      {
        label: 'JH9384/UOR-Workflow',
        sourceLocation: 'https://github.com/JH9384/UOR-Workflow',
        revisionOrDigest: '0341d23116edb3c60bd09e84d116919b1764d9ac',
        note: 'Public governance & qualification templates enforcing separation of duties and fail-closed qualification.',
      },
    ],
    exactSourceRevisionOrSha256: '41feae59daef647e018b1e4b0fb439c5c93a62f2',
    mathematicalDefinitions: [
      'Strict deterministic canonical JSON serialization (UOR-CJSON-SORTED-UTF8-INTEGRAL-NUMBERS-v1) rejecting ambiguous inputs.',
      'SHA-256 content addressing and append-only hash-chained journal integrity with checkpoint anchoring.',
    ],
    executableImplementations: [
      'src/shared/contracts/evidenceProtocol.ts (hardened Phase 3 canonicalization + protected issuer bindings + checkpoint anchoring)',
      'JH9384/uor-addr (upstream Apache-2.0 implementation, unaudited inside Foundry runtime)',
    ],
    existingTestVectors: [
      'src/tests/phase2Qualification.vitest.test.ts',
      'src/tests/phase3Prep.vitest.test.ts',
    ],
    historicalExperimentalResults: [
      'Foundry CI Run #19 Steps 1–13 verified canonical SHA-256 cross-validation across 261,120 ECA cases.',
    ],
    counterexamplesAndKnownLimitations: [
      'UOR-Workflow repository has an UNDECLARED license; verify reuse terms before vendoring templates.',
      'Symmetric HMAC-SHA256 proves shared-secret integrity only; asymmetric Ed25519 external verifier remains fail-closed pending key binding.',
    ],
    ownershipAndLicensing: 'JH9384/uor-addr (Apache-2.0); JH9384/UOR-Workflow (UNDECLARED)',
    dependencies: ['Web Crypto API (SubtleCrypto)'],
    qualificationStatus: 'TESTED',
    proposedFoundryAdapter: 'src/shared/contracts/evidenceProtocol.ts (active control-plane integrity layer)',
    executionEnabled: false,
  },
  {
    instrumentId: 'recovery:verdant-aqm',
    familyKey: 'verdant-aqm',
    originalResearchIdentity: 'Verdant AQM (Independent Quantum Engine)',
    canonicalSourceLocation: 'https://github.com/afflom/verdant-aqm',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'RECOVERED_AND_PINNED',
    historicalVersions: [
      {
        label: 'Pinned Phase 1 baseline (afflom/verdant-aqm)',
        sourceLocation: 'https://github.com/afflom/verdant-aqm',
        revisionOrDigest: '14894d5ade9e6d8bb75d6be1efecaf0d27853a8d',
        note: 'Apache-2.0. Canonical pinned baseline for AQ-01..AQ-23 capability/claim inventory.',
      },
      {
        label: 'JH9384 fork (JH9384/verdant-aqm)',
        sourceLocation: 'https://github.com/JH9384/verdant-aqm',
        revisionOrDigest: '6dff9940b60d3a582164f824214bc6b8af74963b',
        note: 'Apache-2.0. Distinct HEAD commit vs afflom baseline — explicitly flagged as fork drift, NOT silently merged.',
      },
    ],
    exactSourceRevisionOrSha256: '14894d5ade9e6d8bb75d6be1efecaf0d27853a8d',
    mathematicalDefinitions: [
      'Independent quantum algorithm/circuit definitions governed via AQ-01..AQ-23 capability records.',
    ],
    executableImplementations: [
      'Preserved externally in afflom/verdant-aqm; Foundry holds read-only governance and planning contracts only.',
    ],
    existingTestVectors: [
      'src/tests/projectStateTransitions.vitest.test.tsx',
      'e2e/verdant-aqm.spec.ts',
    ],
    historicalExperimentalResults: [
      'Phase 1 inventory records 14 explicitly flagged ID-description inconsistencies without silent repair.',
    ],
    counterexamplesAndKnownLimitations: [
      'FORK DRIFT: JH9384/verdant-aqm (6dff9940b60d3a582164f824214bc6b8af74963b) diverges from pinned afflom/verdant-aqm (14894d5ade9e6d8bb75d6be1efecaf0d27853a8d); do NOT overwrite pinned baseline without explicit review.',
      'Quantum execution, compiler dispatch, and release authority remain strictly disabled.',
    ],
    ownershipAndLicensing: 'afflom/verdant-aqm (Apache-2.0); JH9384/verdant-aqm (Apache-2.0)',
    dependencies: ['Independent Rust/Qiskit V2 runtime on Mac Studio (unbound)'],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'Existing read-only VerdantAqmProgramPanel + UniversalExperimentProtocol boundary',
    executionEnabled: false,
    driftFlagged: true,
    driftNote:
      'JH9384/verdant-aqm@6dff9940b60d3a582164f824214bc6b8af74963b diverges from pinned afflom/verdant-aqm@14894d5ade9e6d8bb75d6be1efecaf0d27853a8d.',
  },
  {
    instrumentId: 'recovery:math-maze',
    familyKey: 'math-maze',
    originalResearchIdentity: 'Math Maze',
    canonicalSourceLocation: 'PENDING_ARCHIVE_OR_MANIFEST',
    discoveryNamespacesSearched: ['afflom', 'UOR-Foundation', 'JH9384'],
    recoveryStatus: 'PENDING_ARCHIVE_OR_MANIFEST',
    historicalVersions: [],
    exactSourceRevisionOrSha256: 'PENDING_OWNER_SOURCE_MANIFEST',
    mathematicalDefinitions: [
      'Pending recovery of state-space rules, transition graph, and solvability/shortest-path oracle from owner archives.',
    ],
    executableImplementations: [],
    existingTestVectors: [],
    historicalExperimentalResults: [],
    counterexamplesAndKnownLimitations: [
      'Unlocated in public GitHub namespaces (afflom, UOR-Foundation, JH9384). Does NOT imply non-existence.',
    ],
    ownershipAndLicensing: 'UNKNOWN_PENDING_RECOVERY',
    dependencies: [],
    qualificationStatus: 'DECLARED',
    proposedFoundryAdapter: 'TBD pending archive recovery.',
    executionEnabled: false,
  },
] as const;

export function getRecoveryRegistrySummary(
  records: readonly ResearchInstrumentRecoveryRecord[] = RESEARCH_INSTRUMENT_RECOVERY_REGISTRY
) {
  return {
    schema: INSTRUMENT_RECOVERY_REGISTRY_SCHEMA,
    totalFamilies: records.length,
    recoveredAndPinned: records.filter((r) => r.recoveryStatus === 'RECOVERED_AND_PINNED').length,
    recoveredCandidateUnaudited: records.filter(
      (r) => r.recoveryStatus === 'RECOVERED_CANDIDATE_UNAUDITED'
    ).length,
    partiallyRecovered: records.filter((r) => r.recoveryStatus === 'PARTIALLY_RECOVERED').length,
    pendingArchiveOrManifest: records.filter(
      (r) => r.recoveryStatus === 'PENDING_ARCHIVE_OR_MANIFEST'
    ).length,
    driftFlaggedCount: records.filter((r) => r.driftFlagged).length,
    executionEnabledCount: records.filter((r) => r.executionEnabled).length,
  };
}
