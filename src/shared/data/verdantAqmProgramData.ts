import type {
  VerdantBenchmarkPlanRecord,
  VerdantCapabilityClaimRecord,
  VerdantEvidenceClass,
  VerdantExperimentDefinition,
  VerdantUtqcHonestyTier,
} from '../types/foundry.ts';

/**
 * Authoritative UOR × Verdant AQM Product Program — Phase 1 Governance & Qualification Register.
 *
 * Grounded against:
 * - Source repository: `afflom/verdant-aqm`
 * - Pinned baseline commit: `14894d5ade9e6d8bb75d6be1efecaf0d27853a8d` (2026-11-17T12:55:39Z, v0.3.0)
 * - Control plane repository: `JH9384/UOR-Offline-Foundry-Console`
 *
 * Architectural boundary:
 * - Verdant AQM (`afflom/verdant-aqm`) remains an independent algebraic quantum substrate & Qiskit V2 engine.
 * - UOR Offline Foundry Console acts strictly as the control, qualification, evidence-classification,
 *   and release-governance plane.
 * - Detected upstream `AQ-01`..`AQ-23` ID-description inconsistencies across `model/ids.toml`,
 *   `app/src/Features.lex.tex`, `features/suites/aqm.feature`, `model/measures.toml`, `CONFORMANCE.md`,
 *   `docs/index.md`, `src/aqm/devrelGuides.ts`, and `src/aqm/prismKernel.ts` are EXPLICITLY FLAGGED,
 *   never silently repaired or normalized away.
 */

export const VERDANT_AQM_REPO_IDENTITY = {
  projectId: 'proj-verdant-aqm',
  sourceId: 'verdant-aqm' as const,
  componentId: 'verdant-aqm-engine' as const,
  name: 'Verdant AQM — Algebraic Quantum Substrates & Qiskit V2 Engine',
  owner: 'afflom',
  canonicalUrl: 'https://github.com/afflom/verdant-aqm',
  baselineCommitSha: '14894d5ade9e6d8bb75d6be1efecaf0d27853a8d',
  shortSha: '14894d5a',
  baselineCommitDate: '2026-11-17T12:55:39Z',
  packageVersion: '0.3.0',
  prismModelName: 'VerdantAqm',
  prismPackageNamespace: 'UOR-Foundation/VerdantAqm',
  licenseSpdx: 'Apache-2.0',
  rustVersion: '1.95',
  leanToolchain: 'leanprover/lean4:v4.32.1',
  lexleanVersion: '0.4.0',
  holoArchiveFormat: 'HOLO\\x04\\0 (VerdantAqm.holo v4 · hologram:guest/core-wasm@1)',
  wireCodecHeader: 'UORC\\x02\\x01 (UORC-SHA256-CHAIN-v1)',
  ownershipBoundary:
    'Verdant AQM is an independent quantum engine (afflom/verdant-aqm); UOR Foundry is the control, qualification, and governance plane.',
  upstreamReferences: [
    {
      name: 'Qiskit/qiskit',
      url: 'https://github.com/Qiskit/qiskit',
      pinnedCommitSha: 'c68ee295b6fa403c67216eeb0f0fbbe12cc98b28',
      role: 'BackendV2, Target, SamplerV2, EstimatorV2, PassManager & SabreLayout API compatibility baseline (AQ-17, AQ-21)',
    },
    {
      name: 'afflom/prism-devrel',
      url: 'https://github.com/afflom/prism-devrel',
      pinnedCommitSha: 'ace153e37c7c29646f3efa6e273c3c4f8c9fb8bc',
      note: 'Pinned in afflom/verdant-aqm/upstream.toml (Foundry workspace pins 8af99e96f6bd9f5865721171e582d8df6ad53166 for root DevRel catalog; drift tracked explicitly)',
      role: 'Diataxis documentation & conformance structure reference (AQ-20)',
    },
  ],
} as const;

export const VERDANT_EVIDENCE_CLASS_DEFINITIONS: ReadonlyArray<{
  evidenceClass: VerdantEvidenceClass;
  label: string;
  utqcAlignment: string;
  description: string;
  autoPromotesTo: 'NONE';
  prohibitedInferences: string[];
}> = [
  {
    evidenceClass: 'TESTED',
    label: 'TESTED (Implementation / Oracle Tested)',
    utqcAlignment: 'UTQC `build` / `open` empirical test vector',
    description:
      'Verified by unit, property, or Qiskit BackendV2/SamplerV2/EstimatorV2 oracle test suites (`npm test`, `cargo test`) on a specific revision.',
    autoPromotesTo: 'NONE',
    prohibitedInferences: [
      'Never auto-promotes to REPRODUCED without independent clean-room replay receipt.',
      'Never auto-promotes to FORMALLY_VERIFIED (`some-true`) without Lean 4.32.1 `leanchecker` kernel proof.',
      'Never authorizes production release.',
    ],
  },
  {
    evidenceClass: 'REPRODUCED',
    label: 'REPRODUCED (Deterministic Clean-Room Replay)',
    utqcAlignment: 'UTQC `build` / `open` deterministic digest reproduction',
    description:
      'Independently re-executed across clean build directories or locked environments producing identical SHA-256 / `UORC-SHA256-CHAIN-v1` commitments.',
    autoPromotesTo: 'NONE',
    prohibitedInferences: [
      'Never auto-promotes to FORMALLY_VERIFIED (`some-true`); per `LEDGER-06` & `AQ-16` (`HonestyVerdict::RefuseBenchMarkedAsProof`), empirical or benchmark reproduction is NOT a mathematical theorem proof.',
      'Never substitutes for human technical qualification or release approval.',
    ],
  },
  {
    evidenceClass: 'FORMALLY_VERIFIED',
    label: 'FORMALLY_VERIFIED (Kernel-Checked Proof Receipt)',
    utqcAlignment: 'UTQC `some-true` (`leanchecker` + `#print axioms`)',
    description:
      'Constructively proved in `.lex.tex` / Lean 4.32.1, replayed by `leanchecker` with zero `sorry` and zero `Classical.choice` (`scripts/check_no_choice.py`), with an authenticated verifier receipt bound to the exact current commit SHA.',
    autoPromotesTo: 'NONE',
    prohibitedInferences: [
      'Applies strictly to the formal theorem statement at the pinned source revision (`INV-003` invalidates on any edit).',
      'Does not automatically clear ID-description inconsistencies or grant `APPROVED_FOR_RELEASE`.',
    ],
  },
  {
    evidenceClass: 'NOT_VERIFIED',
    label: 'NOT_VERIFIED (Unverified / Open / Flagged Inconsistency)',
    utqcAlignment: 'Unverified in local Foundry workspace or blocked by inconsistency',
    description:
      'No authenticated local verifier receipt exists in UOR Offline Foundry, or the capability carries an unresolved upstream ID-description collision or open scalability obligation.',
    autoPromotesTo: 'NONE',
    prohibitedInferences: [
      'Fail-closed: blocks technical qualification and production release until independently verified on Mac Studio.',
    ],
  },
] as const;

/**
 * Complete AQ-01..AQ-23 Capability & Claim Inventory for `afflom/verdant-aqm@14894d5ade9e6d8bb75d6be1efecaf0d27853a8d`.
 *
 * Cross-checked across:
 * 1. `model/ids.toml` (declared single source of truth in `CONFORMANCE.md` §1)
 * 2. `app/src/Features.lex.tex` (`aq01DeterministicPureStateKernel` .. `aq23MultiSubstrateAdvantageSuite`)
 * 3. `features/suites/aqm.feature` & `features/targets/advantage.feature`
 * 4. `model/measures.toml` (`QM-01`..`QM-10`)
 * 5. `CONFORMANCE.md` (§2.1–§2.10)
 * 6. `docs/index.md` (`[[entries]]` `AQ-01`..`AQ-20`) & `docs/**`
 * 7. `src/aqm/devrelGuides.ts` (`DEVREL_GUIDES`)
 * 8. `src/aqm/prismKernel.ts` (`CORE_WASM_ACCEPTANCE_VECTORS`)
 *
 * CRITICAL GOVERNANCE RULE:
 * 14 of the 23 IDs (`AQ-03` through `AQ-16`) exhibit concrete ID-description collisions,
 * wire-tag drift (`#vdnt=` vs `#uorc=`), or acceptance-vector omissions across upstream files.
 * Every inconsistency is explicitly flagged below and NEVER silently repaired.
 */
export const VERDANT_AQM_CAPABILITY_INVENTORY: readonly VerdantCapabilityClaimRecord[] = [
  {
    id: 'AQ-01',
    formalLeanTheoremName: 'aq01DeterministicPureStateKernel',
    substrate: 'CyclotomicExact',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Pure-state vectors over 1..10 qubits normalize to unit norm and produce bit-identical probability distributions across repeated runs.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`deterministic_pure_state_kernel`) & CONFORMANCE.md §2.1: Deterministic Pure-State Kernel over 1..10 qubits.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-01 Deterministic 3-qubit GHZ state preparation and Born probabilities',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:ghz`, expectedDigest `0x03eb159dc5308bd5`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'Documented upstream in Features.lex.tex & unit tests, but remains NOT_VERIFIED in UOR Foundry until local Mac Studio `leanchecker` + `just vv` receipt is bound.',
  },
  {
    id: 'AQ-02',
    formalLeanTheoremName: 'aq02ParametricGateUnitaryExactness',
    substrate: 'CyclotomicExact',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Single-, two-, and three-qubit gates (I, X, Y, Z, H, S, Sdg, T, Tdg, SX, RX, RY, RZ, CNOT, CZ, SWAP, CCX) satisfy U^dagger U = I within 1e-12.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`parametric_gate_algebra`) & CONFORMANCE.md §2.1: Parametric 17-gate unitary algebra & Kahn DAG topological scheduling.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-02 Gate algebra unitarity and involutive self-inverse cancellation',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:dag`, expectedDigest `0x348ab3651f336966`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'Passing float/cyclotomic unit tests (`TESTED`) never auto-promotes to `FORMALLY_VERIFIED` without authenticated Lean 4.32.1 kernel replay.',
  },
  {
    id: 'AQ-03',
    formalLeanTheoremName: 'aq03KahnAcyclicCircuitDag',
    substrate: 'CyclotomicExact',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      "Circuit DAG dependency resolution uses Kahn's algorithm and rejects cyclic wire dependencies with a typed refusal.",
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`exact_cyclotomic_amplitudes`), CONFORMANCE.md §2.3, docs/explanation/cyclotomic-ring.md & devrelGuides.ts assign AQ-03 to Sparse BigInt Cyclotomic Z[zeta_8]/sqrt(2)^k State Engine.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-03 Kahn topological circuit DAG layering and cycle refusal',
    wasmKernelVectorStatus: 'OMITTED as standalone ID in prismKernel.ts CORE_WASM_ACCEPTANCE_VECTORS (DAG vector labeled AQ-02)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml & Features.lex.tex define AQ-03 as Kahn acyclic DAG scheduling, whereas CONFORMANCE.md §2.3, docs/index.md, and devrelGuides.ts assign AQ-03 to the Exact Cyclotomic Z[zeta_8] ring engine. Also omitted as a standalone vector ID in prismKernel.ts.',
    conflictingSources: [
      'model/ids.toml (AQ-03 = Kahn DAG scheduler)',
      'app/src/Features.lex.tex (aq03KahnAcyclicCircuitDag)',
      'CONFORMANCE.md §2.3 & docs/index.md (AQ-03 = exact_cyclotomic_amplitudes)',
      'src/aqm/devrelGuides.ts & src/aqm/prismKernel.ts',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: upstream ID-description collision between Kahn DAG scheduling and Cyclotomic ring must be reconciled before qualification.',
  },
  {
    id: 'AQ-04',
    formalLeanTheoremName: 'aq04SparseCyclotomicExact',
    substrate: 'CyclotomicExact',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Sparse BigInt cyclotomic Z[zeta_8]/(sqrt(2))^k engine executes Clifford+T circuits with zero IEEE-754 rounding drift.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`symplectic_stabilizer_tableau`), CONFORMANCE.md §2.5, model/measures.toml (`QM-03` cites AQ-04 for symplectic Clifford step), and devrelGuides.ts assign AQ-04 to Symplectic Stabilizer Tableau.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-04 Exact cyclotomic Z[zeta_8] zero-drift execution',
    wasmKernelVectorStatus: 'Split into `AQ-04` (`aqm:cyclotomic`) and non-canonical `AQ-04b` (`aqm:unitary`) in prismKernel.ts',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml, Features.lex.tex, and QM-01 define AQ-04 as Sparse BigInt Cyclotomic Z[zeta_8], whereas CONFORMANCE.md §2.5, docs/index.md, devrelGuides.ts, and QM-03 in model/measures.toml assign AQ-04 to the Symplectic Stabilizer Tableau.',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-04 = Sparse Cyclotomic Z[zeta_8])',
      'model/measures.toml QM-01 (AQ-04 = cyclotomic) vs QM-03 (AQ-04 = symplectic Clifford step)',
      'CONFORMANCE.md §2.5 & docs/index.md (AQ-04 = symplectic_stabilizer_tableau)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: internal contradiction inside model/measures.toml (QM-01 vs QM-03) and docs/index.md prevents unambiguous claim binding.',
  },
  {
    id: 'AQ-05',
    formalLeanTheoremName: 'aq05BitPackedSymplecticTableau',
    substrate: 'StabilizerTableau',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      '64-bit word-packed Gottesman-Knill symplectic tableau over F_2 scales Clifford simulation and Pauli expectation to 1,024+ qubits.',
    docsAndConformanceSurfaceDescription:
      'Three-way split: docs/index.md assigns AQ-05 to `tropical_lightcone_and_qec`, while CONFORMANCE.md §2.6 & model/measures.toml (`QM-04`) assign AQ-05 to Odd-Distance `[[d^2, 1, d]]` Rotated Surface Code.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-05 Symplectic stabilizer tableau scaling past 30 qubits',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:stabilizer`, expectedDigest `0x05e604f0791846b8`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'Three-way ID collision: model/ids.toml defines AQ-05 as Symplectic Stabilizer Tableau; docs/index.md defines AQ-05 as Tropical Lightcone & QEC; CONFORMANCE.md §2.6 and model/measures.toml (QM-04) define AQ-05 as Parametric Odd-Distance Surface Code.',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-05 = Symplectic Stabilizer Tableau)',
      'docs/index.md (AQ-05 = tropical_lightcone_and_qec)',
      'CONFORMANCE.md §2.6 & model/measures.toml QM-04 (AQ-05 = [[d^2,1,d]] Rotated Surface Code)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: three-way disagreement across ids.toml, docs/index.md, and CONFORMANCE.md/measures.toml.',
  },
  {
    id: 'AQ-06',
    formalLeanTheoremName: 'aq06TropicalLightconeAndQec',
    substrate: 'TopologicalSurfaceCode',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Tropical (min, +) and (max, +) semiring contractions compute exact backward causal lightcones and minimum-weight syndrome decoding.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md assigns AQ-06 to `coded_zero_decode_slm_guard` (`src/aqm/slm.ts`) and CONFORMANCE.md §3.1 assigns AQ-06 to Tropical Semiring Lightcone.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-06 Tropical min-plus lightcone pruning and syndrome decoding',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:tropical`, expectedDigest `0xf2715479ca4c0949`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml & CONFORMANCE.md §3.1 define AQ-06 as Tropical (min,+) Lightcone & QEC, whereas docs/index.md assigns AQ-06 to Coded Zero-Decode SLM Guard (`slm.ts`).',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-06 = Tropical lightcone & QEC)',
      'docs/index.md (AQ-06 = coded_zero_decode_slm_guard)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: docs/index.md shifts AQ-06 to Coded SLM Guard.',
  },
  {
    id: 'AQ-07',
    formalLeanTheoremName: 'aq07JournalRollbackAndVdntUrl',
    substrate: 'CodedSlmAndCustody',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'DeterministicInputJournal records seed, step, and gate edits, supports step-accurate rollback, and round-trips #vdnt= URLs.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`reversible_measurement_journal`), CONFORMANCE.md §4.1, and AQ-22 require `#uorc=` URLs under the pure UORC wire rule (VE-36), conflicting with `#vdnt=` in AQ-07.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-07 Deterministic input journal rollback and URL state round-trip',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:rollback`, description still cites `#vdnt=`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'WIRE_TAG_DRIFT',
    inconsistencySummary:
      'Wire-tag drift: model/ids.toml AQ-07, Features.lex.tex (`aq07JournalRollbackAndVdntUrl`), and prismKernel.ts specify `#vdnt=` URL snapshots, whereas AQ-22, CONFORMANCE.md §4.1, and VE-36 forbid legacy wire tags in favor of `#uorc=`.',
    conflictingSources: [
      'model/ids.toml AQ-07 & prismKernel.ts (`#vdnt=` URL tag)',
      'model/ids.toml AQ-22 & CONFORMANCE.md §4.1 (`#uorc=` pure UORC wire rule VE-36)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: `#vdnt=` vs `#uorc=` wire-tag discrepancy must be resolved in upstream model/ids.toml.',
  },
  {
    id: 'AQ-08',
    formalLeanTheoremName: 'aq08UorcProgressiveAndStitch',
    substrate: 'CodedSlmAndCustody',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Progressive UORC-SHA256-CHAIN-v1 packer emits LOD0..LOD4 chunks, OrderRope causal sequences, and 2-of-3 Stitch XOR parity shards.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md assigns AQ-08 to `bloch_and_lattice_3d_manifold` (`src/components/QuantumViewport3D.tsx`), whereas CONFORMANCE.md §4.1 assigns AQ-08 to Progressive UORC & Stitch custody.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-08 Progressive UORC-SHA256-CHAIN-v1 LOD0..LOD4 and 2-of-3 Stitch erasure recovery',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:uorc`, expectedDigest `0x05b5d882a2e2c8be`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml & Features.lex.tex define AQ-08 as Progressive UORC LOD0..LOD4 & 2-of-3 Stitch XOR custody, whereas docs/index.md assigns AQ-08 to the 3D Bloch & Lattice Manifold viewport.',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-08 = UORC LOD0..LOD4 & Stitch XOR)',
      'docs/index.md (AQ-08 = bloch_and_lattice_3d_manifold)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: docs/index.md and model/ids.toml map AQ-08 to different subsystems.',
  },
  {
    id: 'AQ-09',
    formalLeanTheoremName: 'aq09CodedSlmDenialWins',
    substrate: 'CodedSlmAndCustody',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'CodedSlmDirector runs 4-bit nibble zero-decode contractions, enforces DenialWins safety boundaries, and tracks salience delta F_t.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`software_tile_raster_parity`) and model/measures.toml (`QM-06` 16x16 tile rasterizer alignment) assign AQ-09 to the Software Tile PBR Rasterizer (`src/aqm/tileRasterizer.ts`).',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-09 Coded SLM zero-decode contraction and DenialWins safety boundary',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:slm`, expectedDigest `0xcf5920232ccfa8dd`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml & Features.lex.tex define AQ-09 as CodedSlmDirector DenialWins, whereas docs/index.md and model/measures.toml (QM-06) assign AQ-09 to the 16x16 Software Tile PBR Rasterizer.',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-09 = CodedSlmDirector DenialWins)',
      'docs/index.md & model/measures.toml QM-06 (AQ-09 = 16x16 software tile rasterizer)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: QM-06 in model/measures.toml binds tile rasterization to AQ-09 instead of AQ-10.',
  },
  {
    id: 'AQ-10',
    formalLeanTheoremName: 'aq10DualWebgl2AndTile16Bench',
    substrate: 'CodedSlmAndCustody',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Spatial 3D Studio pairs WebGL2 PBR rendering with a deterministic 16x16 software tile rasterizer and audio-rate Phrygian/Lydian sonification.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md assigns AQ-10 to `uorc_progressive_state_lod` (`LOD0`–`LOD4`), while CONFORMANCE.md §4.1 assigns AQ-10 to Deterministic 16x16 Tile Rasterizer.',
    bddFeatureScenarioRef: 'OMITTED from features/suites/aqm.feature scenario headers (jumps from AQ-09 to AQ-11)',
    wasmKernelVectorStatus: 'OMITTED from prismKernel.ts CORE_WASM_ACCEPTANCE_VECTORS',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision & BDD/Wasm omission: model/ids.toml defines AQ-10 as Dual WebGL2 + 16x16 Tile Rasterizer + Sonification, docs/index.md assigns AQ-10 to UORC Progressive State LOD, and AQ-10 is absent from both features/suites/aqm.feature scenario headers and prismKernel.ts vectors.',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-10 = WebGL2 + 16x16 Tile Rasterizer)',
      'docs/index.md (AQ-10 = uorc_progressive_state_lod)',
      'features/suites/aqm.feature & src/aqm/prismKernel.ts (AQ-10 scenario/vector omitted)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: missing BDD scenario header in aqm.feature and missing Core-Wasm acceptance vector.',
  },
  {
    id: 'AQ-11',
    formalLeanTheoremName: 'aq11ExactCyclotomicMpsTrain',
    substrate: 'ExactMps',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Exact cyclotomic Z[zeta_8] Matrix Product State (ExactMps) tensor train compresses low-entanglement non-Clifford circuits with exact BigInt bond rank.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md assigns AQ-11 to `stitch_erasure_quantum_custody` (2-of-3 XOR shards), whereas CONFORMANCE.md §2.4 & devrelGuides.ts assign ExactMps to AQ-14.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-11 Exact cyclotomic Matrix Product State (MPS) tensor-train contraction',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:mps`, expectedDigest `0x05283ef0cc29b8da`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml, Features.lex.tex, and QM-01 define AQ-11 as Exact Cyclotomic MPS (`ExactMps`), whereas docs/index.md assigns AQ-11 to Stitch 2-of-3 XOR Custody, and CONFORMANCE.md §2.4 + devrelGuides.ts assign ExactMps to AQ-14.',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-11 = ExactMps tensor train)',
      'docs/index.md (AQ-11 = stitch_erasure_quantum_custody)',
      'CONFORMANCE.md §2.4 & devrelGuides.ts (ExactMps assigned to AQ-14)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: ExactMps is split across AQ-11 (ids.toml) and AQ-14 (CONFORMANCE.md / docs).',
  },
  {
    id: 'AQ-12',
    formalLeanTheoremName: 'aq12ParametricOddSurfaceCode',
    substrate: 'TopologicalSurfaceCode',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Parametric odd-distance [[d^2, 1, d]] rotated surface code (d in {3, 5, 7, 9}) corrects up to floor((d-1)/2) Pauli errors via tropical MWPM.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md assigns AQ-12 to `cybernetic_salience_observer` (`src/aqm/slm.ts`), whereas CONFORMANCE.md §2.6 assigns Surface Code to AQ-05 & AQ-12.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-12 Parametric odd-distance [[d^2,1,d]] rotated surface code decoding',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:surface`, expectedDigest `0xe4742038922668fb`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml & Features.lex.tex define AQ-12 as Parametric [[d^2,1,d]] Rotated Surface Code, whereas docs/index.md assigns AQ-12 to Cybernetic Salience Observer (`slm.ts`).',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-12 = [[d^2,1,d]] Surface Code)',
      'docs/index.md (AQ-12 = cybernetic_salience_observer)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: docs/index.md misroutes AQ-12 to SLM salience.',
  },
  {
    id: 'AQ-13',
    formalLeanTheoremName: 'aq13AtlasMtcAndHoloBraid',
    substrate: 'AtlasHolospace',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'UOR Atlas (q=4, T=3, O=8) 96-class holospace verifies pointed Modular Tensor Category pentagon, hexagon, and modular S^4 = I axioms.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md assigns AQ-13 to `modal_quantum_sonification` (`src/aqm/sonification.ts`), whereas CONFORMANCE.md §2.7 assigns UOR Atlas UTQC to AQ-16.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-13 UOR Atlas (4,3,8) modular tensor category and holographic boundary law',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:atlas`, expectedDigest `0x04a8c50cf96fa74d`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml, Features.lex.tex, and QM-02 define AQ-13 as UOR Atlas (4,3,8) MTC & Holographic Braid, whereas docs/index.md assigns AQ-13 to Modal Quantum Sonification and CONFORMANCE.md §2.7 assigns Atlas UTQC to AQ-16.',
    conflictingSources: [
      'model/ids.toml, Features.lex.tex & QM-02 (AQ-13 = UOR Atlas MTC & Holo Braid)',
      'docs/index.md (AQ-13 = modal_quantum_sonification)',
      'CONFORMANCE.md §2.7 & devrelGuides.ts (Atlas UTQC assigned to AQ-16)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: Atlas MTC claim ID is split between AQ-13 (ids.toml) and AQ-16 (CONFORMANCE.md).',
  },
  {
    id: 'AQ-14',
    formalLeanTheoremName: 'aq14OpenQasmSkWeaverCompiler',
    substrate: 'AtlasHolospace',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'OpenQASM 2.0 SkWeaver compiler decomposes arbitrary U(2) rotations into Verified PU(22) ZXZ Euler braids with exact provenance.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`exact_cyclotomic_mps_compression`), CONFORMANCE.md §2.4, docs/explanation/mps-tensor-network.md, and devrelGuides.ts assign AQ-14 to Exact Cyclotomic Matrix Product State (`ExactMps`, `src/aqm/mps.ts`).',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-14 OpenQASM 2.0 and Solovay-Kitaev braid compilation into UOR Atlas',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:qasm`, expectedDigest `0x16db7a939445f643`)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml & Features.lex.tex define AQ-14 as OpenQASM 2.0 SkWeaver Compiler, whereas CONFORMANCE.md §2.4, docs/index.md, and devrelGuides.ts assign AQ-14 to Exact Cyclotomic MPS Compression (`mps.ts`).',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-14 = OpenQASM 2.0 SkWeaver Compiler)',
      'CONFORMANCE.md §2.4, docs/index.md & devrelGuides.ts (AQ-14 = ExactMps tensor network)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: direct swap between OpenQASM SkWeaver compiler and ExactMps across model vs conformance docs.',
  },
  {
    id: 'AQ-15',
    formalLeanTheoremName: 'aq15HoloV4RealCoreWasmGuest',
    substrate: 'CodedSlmAndCustody',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Hologram v4 VerdantAqm.holo archive embeds a real zero-import wasm32-unknown-unknown Core-Wasm guest exporting holo_run:(i32,i32)->i64.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`portable_hologram_v4_wasm_guest`) & CONFORMANCE.md §2.2 agree on VerdantAqm.holo v4 guest, but prismKernel.ts omits AQ-15 from CORE_WASM_ACCEPTANCE_VECTORS.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-15 Real zero-import wasm32 Core-Wasm guest inside Hologram v4 archive',
    wasmKernelVectorStatus: 'OMITTED as a vector ID in prismKernel.ts CORE_WASM_ACCEPTANCE_VECTORS (substituted by AQ-04b and AQ-21b)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'VECTOR_OMISSION',
    inconsistencySummary:
      'Vector ID omission: prismKernel.ts claims 23 acceptance vectors for AQ-01..AQ-23, but omits AQ-03, AQ-10, and AQ-15 as vector IDs while inserting non-canonical IDs AQ-04b and AQ-21b.',
    conflictingSources: [
      'model/ids.toml (AQ-15 = VerdantAqm.holo Core-Wasm guest)',
      'src/aqm/prismKernel.ts CORE_WASM_ACCEPTANCE_VECTORS (AQ-15 omitted; AQ-04b & AQ-21b inserted)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: physical `VerdantAqm.holo` archive must be verified via `hologram --json verify --path` on Mac Studio.',
  },
  {
    id: 'AQ-16',
    formalLeanTheoremName: 'aq16ZeroDecodeMatmulAndHonesty',
    substrate: 'CodedSlmAndCustody',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'uor-matmul zero-decode kernels execute in 128-bit BigInt accumulators and enforce UTQC Row-Honesty (some-true, build, open).',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`uor_atlas_topological_utqc`), CONFORMANCE.md §2.7, docs/explanation/atlas-utqc-braiding.md, and devrelGuides.ts assign AQ-16 to UOR Atlas Topological Holospace & Solovay-Kitaev SkWeaver (`src/aqm/atlasUtqc.ts`).',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-16 Zero-decode uor-matmul algebraic kernel and UTQC row-honesty gate',
    wasmKernelVectorStatus: 'Partial in prismKernel.ts (`aqm:honesty` tests row-honesty only; zero-decode matmul kernel not exercised in vector)',
    inconsistencyFlagged: true,
    inconsistencySeverity: 'ID_DESCRIPTION_COLLISION',
    inconsistencySummary:
      'ID collision: model/ids.toml & Features.lex.tex define AQ-16 as Zero-Decode `uor-matmul` + UTQC Row-Honesty, whereas CONFORMANCE.md §2.7, docs/index.md, and devrelGuides.ts assign AQ-16 to UOR Atlas Topological Holospace & SkWeaver (`atlasUtqc.ts`).',
    conflictingSources: [
      'model/ids.toml & Features.lex.tex (AQ-16 = uor-matmul + UTQC Row-Honesty)',
      'CONFORMANCE.md §2.7, docs/index.md & devrelGuides.ts (AQ-16 = UOR Atlas UTQC & SkWeaver)',
    ],
    nonPromotionRule:
      'Hold at NOT_VERIFIED: upstream CONFORMANCE.md and model/ids.toml assign different subsystems to AQ-16.',
  },
  {
    id: 'AQ-17',
    formalLeanTheoremName: 'aq17QiskitV2ContractParity',
    substrate: 'QiskitCompatibilityAndAdvantage',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Qiskit compatibility layer implements BackendV2, Target, SamplerV2, EstimatorV2, PassManager, SabreLayout, and OpenQASM 2.0/3.0 import/export.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`qiskit_v2_primitives_and_transpiler`), CONFORMANCE.md §2.8, and devrelGuides.ts agree on Qiskit V2 contract parity.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-17 Qiskit BackendV2 Target SamplerV2 EstimatorV2 and OpenQASM 3.0 parity',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:qiskit`, expectedDigest `0x04a8a5ab2cc1d0bc`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'UTQC `build` tier: Qiskit V2 API oracle compatibility tests (`TESTED`) never auto-promote to `FORMALLY_VERIFIED`.',
  },
  {
    id: 'AQ-18',
    formalLeanTheoremName: 'aq18QuantumAdvantageBenchmarkSuite',
    substrate: 'QiskitCompatibilityAndAdvantage',
    utqcHonestyTier: 'open',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Quantum Advantage & Scalability Benchmark Suite executes 1,024-qubit Clifford GHZ, 128-qubit TFIM Trotter, and d=9 (161-qubit) surface code in sub-second wall time.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`quantum_advantage_benchmark_suite`), CONFORMANCE.md §2.9, and LEDGER-06 agree on the benchmark suite and its `open` honesty tier.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-18 Quantum advantage and scalability benchmark suite (1024-qubit GHZ, 128-qubit TFIM, d=9 surface code)',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:advantage`, expectedDigest `0x8dc2d95c30bbddfd`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'UTQC `open` tier (`LEDGER-06` & `HonestyVerdict::RefuseBenchMarkedAsProof`): empirical benchmark timings may reach `TESTED` or `REPRODUCED`, but are strictly forbidden from promoting to `FORMALLY_VERIFIED` (`some-true`).',
  },
  {
    id: 'AQ-19',
    formalLeanTheoremName: 'aq19MultiBackendSubstrateCrossCheck',
    substrate: 'QiskitCompatibilityAndAdvantage',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Multi-Backend Substrate Cross-Verification proves exact state/expectation agreement across Statevector, Cyclotomic, Stabilizer, MPS, and Atlas backends.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`multi_backend_cross_verification`), CONFORMANCE.md §2.9, and QM-05 agree on 5-substrate cross-verification.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-19 Multi-backend substrate cross-verification agreement',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:crosscheck`, expectedDigest `0x05a5d42a1b4cb902`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'Cross-backend agreement on finite circuits (` <= 10` qubits) does not prove universal equivalence without Lean 4.32.1 kernel verification.',
  },
  {
    id: 'AQ-20',
    formalLeanTheoremName: 'aq20DevRelDiataxisCatalogClosure',
    substrate: 'QiskitCompatibilityAndAdvantage',
    utqcHonestyTier: 'build',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'DevRel Diataxis Interactive Guide Catalog provides 100% AQ-01..AQ-23 coverage across Tutorials, How-To Guides, Explanations, and Reference.',
    docsAndConformanceSurfaceDescription:
      'docs/index.md (`diataxis_devrel_guide_catalog`) & CONFORMANCE.md §2.8: note that docs/index.md only lists `[[entries]]` up to AQ-20 while claiming AQ-01..AQ-23 coverage.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-20 DevRel Diataxis interactive guide catalog completeness',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:devrel`, expectedDigest `0x170ce0b7683e9f9c`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'Documentation catalog completeness (`build` tier) never substitutes for substrate theorem proof or release authorization.',
  },
  {
    id: 'AQ-21',
    formalLeanTheoremName: 'aq21QiskitOracleCompatibilitySuite',
    substrate: 'QiskitCompatibilityAndAdvantage',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Qiskit V2 Oracle Compatibility Suite verifies 24 canonical Qiskit reference vectors (Bell, GHZ, QFT, Grover, VQE, QAOA, Trotter, Stabilizer, SabreLayout, OpenQASM 2/3) with zero drift.',
    docsAndConformanceSurfaceDescription:
      'CONFORMANCE.md §2.10 & LEDGER-07: 24 pinned Qiskit V2 oracle vectors + ExactSparseContinuum arbitrary-angle engine.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-21 Qiskit V2 24-vector reference oracle compatibility suite',
    wasmKernelVectorStatus: 'Split into `AQ-21` (`aqm:oracle`) and `AQ-21b` (`aqm:continuum`) in prismKernel.ts',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'Requires offline reproduction against pinned `Qiskit/qiskit@c68ee295b6fa403c67216eeb0f0fbbe12cc98b28` vectors on Mac Studio.',
  },
  {
    id: 'AQ-22',
    formalLeanTheoremName: 'aq22PureUorcWireCodecRoundTrip',
    substrate: 'CodedSlmAndCustody',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Pure UORC wire codec round-trips quantum state snapshots and #uorc= URLs with zero legacy wire tags.',
    docsAndConformanceSurfaceDescription:
      'CONFORMANCE.md §4.1 & LEDGER-08: enforces `#uorc=` URL prefix and `UORC-SHA256-CHAIN-v1` header (note conflict with AQ-07 `#vdnt=` description).',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-22 Pure UORC wire codec and #uorc= URL snapshot round-trip',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:uorcwire`, expectedDigest `0xf2fa629d4c26cfbb`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'Must be audited alongside AQ-07 to ensure zero `#vdnt=` wire-tag leakage.',
  },
  {
    id: 'AQ-23',
    formalLeanTheoremName: 'aq23MultiSubstrateAdvantageSuite',
    substrate: 'QiskitCompatibilityAndAdvantage',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    canonicalModelIdsTomlDescription:
      'Multi-Substrate Advantage & Exact Continuum Suite executes 4,096-qubit Clifford GHZ, 1,000-qubit MPS W-state, 100,000-qubit sparse GHZ, 10,000,000-qubit streaming stabilizer Bell pairs, and ExactSparseContinuum arbitrary-angle circuits.',
    docsAndConformanceSurfaceDescription:
      'CONFORMANCE.md §2.10, features/targets/advantage.feature & LEDGER-08: structured low-rank/Clifford/sparse scaling up to 10,000,000 streaming stabilizer qubits.',
    bddFeatureScenarioRef: 'features/suites/aqm.feature :: AQ-23 Multi-substrate advantage and exact continuum scaling suite',
    wasmKernelVectorStatus: 'Present in prismKernel.ts (`aqm:megascale`, expectedDigest `0x05fd903ff1c01a32`)',
    inconsistencyFlagged: false,
    inconsistencySeverity: 'NONE',
    nonPromotionRule:
      'Structured family scaling (`StabilizerTableau`, `ExactMps`, `ExactSparseContinuum`) must never be misrepresented as dense $2^n$ universal statevector simulation.',
  },
] as const;

export const VERDANT_AQM_EXPERIMENT_DEFINITIONS: readonly VerdantExperimentDefinition[] = [
  {
    id: 'EXP-AQM-01',
    title: 'Exact Cyclotomic Z[zeta_8]/(sqrt(2))^k Zero-Drift Clifford+T Evolution',
    substrate: 'CyclotomicExact',
    linkedCapabilityIds: ['AQ-01', 'AQ-02', 'AQ-04', 'AQ-19'],
    linkedQualityMeasureIds: ['QM-01', 'QM-05'],
    linkedLedgerRowIds: ['LEDGER-01'],
    circuitOrInputSpec:
      '8-qubit Clifford+T circuit (H, T, Tdg, CNOT, CCX) with 1,000 involutive cancellation layers over Sparse BigInt Z[zeta_8]/(sqrt(2))^k.',
    verificationOracle:
      'Exact algebraic ring identity `norm_num == norm_sqrt2_den` (`cyclotomic_norm_Residual == 0`) + Lean `aq04SparseCyclotomicExact`.',
    currentEvidenceClass: 'NOT_VERIFIED',
    utqcTier: 'some-true',
    surfsenseExecutionPermitted: false,
    promotionBlocker:
      'Requires local Mac Studio `lexlean verify` (`leanchecker`) execution and resolution of AQ-04 ID collision in `model/measures.toml` (`QM-03`).',
  },
  {
    id: 'EXP-AQM-02',
    title: '64-Bit Word-Packed Symplectic Stabilizer Tableau Scaling & Pauli Expectation',
    substrate: 'StabilizerTableau',
    linkedCapabilityIds: ['AQ-05', 'AQ-18', 'AQ-23'],
    linkedQualityMeasureIds: ['QM-03', 'QM-08'],
    linkedLedgerRowIds: ['LEDGER-02', 'LEDGER-06'],
    circuitOrInputSpec:
      '1,024-qubit and 4,096-qubit Clifford GHZ & 128-qubit 20-step TFIM Clifford Trotter circuits (`H`, `S`, `CNOT`, `<Z_0 Z_{n-1}>`).',
    verificationOracle:
      'Gottesman-Knill F_2 symplectic commutation invariant + `<Z_0 Z_{n-1}> == +1` parity check.',
    currentEvidenceClass: 'NOT_VERIFIED',
    utqcTier: 'open',
    surfsenseExecutionPermitted: false,
    promotionBlocker:
      'Wall-clock latency (`QM-03`, `QM-08`) is classified `open` (`LEDGER-06`): benchmark runs can reach `TESTED` or `REPRODUCED` offline, never `FORMALLY_VERIFIED`.',
  },
  {
    id: 'EXP-AQM-03',
    title: 'Exact Cyclotomic Matrix Product State (ExactMps) Area-Law Tensor Contraction',
    substrate: 'ExactMps',
    linkedCapabilityIds: ['AQ-11', 'AQ-19', 'AQ-23'],
    linkedQualityMeasureIds: ['QM-01', 'QM-05'],
    linkedLedgerRowIds: ['LEDGER-04', 'LEDGER-08'],
    circuitOrInputSpec:
      '64-qubit GHZ + local Z[zeta_8] phase braid and 1,000-qubit W-state tensor train with exact Galois-norm RREF bond compression (`chi <= 64`).',
    verificationOracle:
      'Exact bond-dimension rank check (`chi == 2`) + 10-qubit cross-check against `CyclotomicExact` and `ExactSparseContinuum` (`Delta < 1e-12`).',
    currentEvidenceClass: 'NOT_VERIFIED',
    utqcTier: 'some-true',
    surfsenseExecutionPermitted: false,
    promotionBlocker:
      'Blocked by AQ-11 vs AQ-14 ID-description collision between `model/ids.toml` and `CONFORMANCE.md` §2.4.',
  },
  {
    id: 'EXP-AQM-04',
    title: 'UOR Atlas (q=4, T=3, O=8) 96-Class Pointed MTC & Solovay-Kitaev SkWeaver Braid',
    substrate: 'AtlasHolospace',
    linkedCapabilityIds: ['AQ-13', 'AQ-14', 'AQ-16'],
    linkedQualityMeasureIds: ['QM-02'],
    linkedLedgerRowIds: ['LEDGER-05'],
    circuitOrInputSpec:
      '96-class Abelian grading group G = Z_4 x Z_3 x Z_8 pentagon/hexagon/modular S^4 = I check + OpenQASM 2.0 arbitrary rotation compilation.',
    verificationOracle:
      '`verifyPointedMtcAxioms() == true` + `S^4 == I` + ZXZ Euler synthesis distance `< 1e-6`.',
    currentEvidenceClass: 'NOT_VERIFIED',
    utqcTier: 'some-true',
    surfsenseExecutionPermitted: false,
    promotionBlocker:
      'Blocked by AQ-13 / AQ-14 / AQ-16 ID-description collisions across `model/ids.toml`, `docs/index.md`, and `CONFORMANCE.md`.',
  },
  {
    id: 'EXP-AQM-05',
    title: 'Qiskit V2 24-Vector Reference Oracle & ExactSparseContinuum Parity',
    substrate: 'QiskitCompatibilityAndAdvantage',
    linkedCapabilityIds: ['AQ-17', 'AQ-19', 'AQ-21', 'AQ-23'],
    linkedQualityMeasureIds: ['QM-05', 'QM-07', 'QM-10'],
    linkedLedgerRowIds: ['LEDGER-07', 'LEDGER-08'],
    circuitOrInputSpec:
      '24 canonical Qiskit V2 circuits (Bell, GHZ, QFT, Grover, VQE, QAOA, Trotter, Stabilizer, SabreLayout, OpenQASM 2.0/3.0) + arbitrary-angle `RZ(theta)` / `RY(phi)` continuum circuits.',
    verificationOracle:
      'Pinned `Qiskit/qiskit@c68ee295b6fa403c67216eeb0f0fbbe12cc98b28` reference oracle (`max L_inf probability delta <= 1e-12`).',
    currentEvidenceClass: 'NOT_VERIFIED',
    utqcTier: 'some-true',
    surfsenseExecutionPermitted: false,
    promotionBlocker:
      'Requires offline execution receipt on Mac Studio; Qiskit oracle pass (`TESTED` / `REPRODUCED`) never auto-promotes without Lean kernel verification.',
  },
] as const;

export const VERDANT_AQM_BENCHMARK_PLANS: readonly VerdantBenchmarkPlanRecord[] = [
  {
    id: 'BENCH-AQM-1024Q-CLIFFORD',
    title: '1,024-Qubit Clifford GHZ & 128-Qubit TFIM Trotter Wall-Clock Plan',
    targetScale: '1,024 qubits (1,024 gates) / 128 qubits (2,560 gates)',
    substrateRoute: 'StabilizerTableau (64-bit word-packed F_2 symplectic tableau)',
    complexityClaim: 'O(n^2 / 64) bitwise word operations per Clifford gate; O(n) memory words',
    pinnedBaselineMetric: 'QM-03 target <= 50 us/step; QM-08 suite target <= 500 ms (model/content.json records ~32 ms empirical reference)',
    linkedCapabilityIds: ['AQ-05', 'AQ-18'],
    linkedLedgerRowId: 'LEDGER-06',
    utqcHonestyTier: 'open',
    evidenceClass: 'NOT_VERIFIED',
    honestyGateRule:
      'Enforced by `LEDGER-06` & `HonestyVerdict::RefuseBenchMarkedAsProof`: wall-clock measurements remain `open` empirical records and can NEVER promote to `FORMALLY_VERIFIED` (`some-true`).',
    executionStatus: 'PINNED_REFERENCE_RECORD',
  },
  {
    id: 'BENCH-AQM-D9-SURFACE-CODE',
    title: 'Odd-Distance [[d^2, 1, d]] Rotated Surface Code (d = 3, 5, 7, 9 -> 161 Qubits)',
    targetScale: 'd = 9 (81 data + 80 syndrome = 161 physical qubits)',
    substrateRoute: 'TopologicalSurfaceCode + Tropical (min, +) MWPM Decoder',
    complexityClaim: 'Exact weight <= floor((d-1)/2) = 4 Pauli fault correction',
    pinnedBaselineMetric: 'QM-04 target: 100% weight <= 4 logical parity preservation',
    linkedCapabilityIds: ['AQ-06', 'AQ-12', 'AQ-18'],
    linkedLedgerRowId: 'LEDGER-03',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    honestyGateRule:
      'Combinatorial distance bound `floor((d-1)/2)` is `some-true` when kernel-proved, while syndrome decoding throughput remains `open`.',
    executionStatus: 'PLANNED_OFFLINE_ONLY',
  },
  {
    id: 'BENCH-AQM-100K-SPARSE-CONTINUUM',
    title: '100,000-Qubit ExactSparseContinuum GHZ & Arbitrary-Angle Rotation Plan',
    targetScale: '100,000 qubits (k = 2 non-zero computational basis determinants)',
    substrateRoute: 'ExactSparseContinuum (BigInt-indexed sparse complex map)',
    complexityClaim: 'O(k) active determinant scaling for sparse subspaces (k << 2^n)',
    pinnedBaselineMetric: 'QM-10 target: 1.0 parity across 100,000q sparse GHZ + arbitrary-angle rotations',
    linkedCapabilityIds: ['AQ-21', 'AQ-23'],
    linkedLedgerRowId: 'LEDGER-08',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    honestyGateRule:
      'Must explicitly disclose subspace sparsity constraint (`k` active basis states); never claim dense $2^{100,000}$ statevector storage.',
    executionStatus: 'PINNED_REFERENCE_RECORD',
  },
  {
    id: 'BENCH-AQM-10M-STREAMING-BELL',
    title: '10,000,000-Qubit Disjoint Streaming Stabilizer Bell-Pair Plan',
    targetScale: '10,000,000 qubits (5,000,000 disjoint 2-qubit stabilizer blocks)',
    substrateRoute: 'Streaming Stabilizer Partition (`runMultiSubstrateAdvantageSuite`)',
    complexityClaim: 'O(N) partitioned stabilizer block streaming with bounded memory',
    pinnedBaselineMetric: 'QM-10 target: 5,000,000 Bell pairs verified (`<Z_0 Z_1> = +1, <X_0 X_1> = +1`)',
    linkedCapabilityIds: ['AQ-23'],
    linkedLedgerRowId: 'LEDGER-08',
    utqcHonestyTier: 'some-true',
    evidenceClass: 'NOT_VERIFIED',
    honestyGateRule:
      'Must explicitly label block-partitioned stabilizer structure; empirical runtime stays in `open` tier (`TESTED` / `REPRODUCED` only).',
    executionStatus: 'PINNED_REFERENCE_RECORD',
  },
] as const;

export const VERDANT_AQM_UTQC_LEDGER: ReadonlyArray<{
  id: string;
  claimId: string;
  tier: VerdantUtqcHonestyTier;
  pinnedSha256: string;
  description: string;
}> = [
  {
    id: 'LEDGER-01',
    claimId: 'AQ-04',
    tier: 'some-true',
    pinnedSha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    description:
      'Exact cyclotomic Z[zeta_8] Clifford+T evolution preserves algebraic unit norm with zero IEEE-754 drift (note: pinned SHA-256 in upstream model/ledger.toml is the empty-string SHA-256 placeholder).',
  },
  {
    id: 'LEDGER-02',
    claimId: 'AQ-05',
    tier: 'some-true',
    pinnedSha256: 'a1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00',
    description:
      'Symplectic F_2 stabilizer tableau executes 128-qubit GHZ and 64-qubit Clifford bricks in O(n^2) bit-packed words.',
  },
  {
    id: 'LEDGER-03',
    claimId: 'AQ-12',
    tier: 'some-true',
    pinnedSha256: 'b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff0011',
    description:
      'Rotated [[d^2, 1, d]] odd-distance surface code corrects all single-qubit X/Z faults for d in {3, 5, 7}.',
  },
  {
    id: 'LEDGER-04',
    claimId: 'AQ-11',
    tier: 'some-true',
    pinnedSha256: 'c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff001122',
    description:
      'Exact Q(zeta_8) Galois-norm RREF MPS tensor train compresses 64-qubit GHZ + local T-phase circuits at exact bond dimension chi = 2.',
  },
  {
    id: 'LEDGER-05',
    claimId: 'AQ-13',
    tier: 'some-true',
    pinnedSha256: 'd4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff00112233',
    description:
      'UOR Atlas 96-class pointed MTC satisfies pentagon, hexagon, modular S^4 = I, and Solovay-Kitaev braid synthesis.',
  },
  {
    id: 'LEDGER-06',
    claimId: 'AQ-10',
    tier: 'open',
    pinnedSha256: 'f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff001122334455',
    description:
      'Dual WebGL2 / 16x16 software tile rasterizer and 1024-qubit Quantum Advantage latency benchmarks are classified as `open` (never promoted to `some-true`).',
  },
  {
    id: 'LEDGER-07',
    claimId: 'AQ-21',
    tier: 'some-true',
    pinnedSha256: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    description:
      'Qiskit V2 24-vector reference oracle compatibility suite (Bell, GHZ, QFT, Grover, VQE, QAOA, Trotter, Stabilizer, SabreLayout, OpenQASM 2.0/3.0).',
  },
  {
    id: 'LEDGER-08',
    claimId: 'AQ-23',
    tier: 'some-true',
    pinnedSha256: 'fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210',
    description:
      'Multi-substrate advantage suite (4,096q Clifford, 1,000q MPS W-state, 100,000q Sparse Continuum, 10,000,000q Streaming Stabilizer) and pure `#uorc=` wire round-trip (AQ-22).',
  },
] as const;

export const VERDANT_AQM_QUALITY_MEASURES: ReadonlyArray<{
  id: string;
  characteristic: string;
  metric: string;
  target: string;
  unit: string;
  claimIds: string;
  auditNote?: string;
}> = [
  {
    id: 'QM-01',
    characteristic: 'Functional Suitability',
    metric: 'Exact cyclotomic Z[zeta_8] norm residual across 1,000 Clifford+T steps',
    target: '0',
    unit: 'exact_ring_delta',
    claimIds: 'AQ-04, AQ-11',
  },
  {
    id: 'QM-02',
    characteristic: 'Functional Correctness',
    metric: 'Pointed MTC pentagon, hexagon, and modular S^4 = I identity pass rate',
    target: '1.0',
    unit: 'ratio',
    claimIds: 'AQ-13',
  },
  {
    id: 'QM-03',
    characteristic: 'Performance Efficiency',
    metric: 'Bit-packed 1,024-qubit symplectic Clifford step latency',
    target: '<= 50',
    unit: 'microseconds',
    claimIds: 'AQ-04, AQ-18',
    auditNote:
      'Inconsistency flagged: QM-03 cites AQ-04 instead of AQ-05 for symplectic Clifford step.',
  },
  {
    id: 'QM-04',
    characteristic: 'Reliability & Fault Tolerance',
    metric: 'Parametric odd-distance [[d^2, 1, d]] surface code syndrome correction up to weight floor((d-1)/2)',
    target: '1.0',
    unit: 'ratio',
    claimIds: 'AQ-05, AQ-12',
    auditNote:
      'Inconsistency flagged: QM-04 cites AQ-05 alongside AQ-12 for surface code.',
  },
  {
    id: 'QM-05',
    characteristic: 'Compatibility & Interoperability',
    metric: 'Multi-backend probability distribution agreement (Statevector, Cyclotomic, Stabilizer, MPS, Atlas)',
    target: '<= 1e-12',
    unit: 'max_abs_delta',
    claimIds: 'AQ-17, AQ-19',
  },
  {
    id: 'QM-06',
    characteristic: 'Portability & Determinism',
    metric: 'Software rasterizer 16x16 tile alignment & Hologram v4 Core-Wasm export parity',
    target: '16',
    unit: 'pixels',
    claimIds: 'AQ-09, AQ-15',
    auditNote:
      'Inconsistency flagged: QM-06 cites AQ-09 instead of AQ-10 for 16x16 tile rasterizer.',
  },
  {
    id: 'QM-07',
    characteristic: 'Compatibility & Interoperability',
    metric: 'Qiskit V2 24-vector reference oracle pass rate',
    target: '1.0',
    unit: 'ratio',
    claimIds: 'AQ-17, AQ-21',
  },
  {
    id: 'QM-08',
    characteristic: 'Performance Efficiency',
    metric: 'Quantum Advantage Benchmark Suite (1,024q GHZ, 128q TFIM, d=9 surface code) total wall time',
    target: '<= 500',
    unit: 'milliseconds',
    claimIds: 'AQ-18',
  },
  {
    id: 'QM-09',
    characteristic: 'Security & Integrity',
    metric: 'Pure UORC wire codec round-trip fidelity with zero legacy wire tags',
    target: '1.0',
    unit: 'ratio',
    claimIds: 'AQ-08, AQ-22',
  },
  {
    id: 'QM-10',
    characteristic: 'Scalability & Exactness',
    metric: 'Multi-substrate advantage suite (4,096q Clifford, 1,000q MPS, 100,000q Sparse, 10,000,000q Streaming) pass rate',
    target: '1.0',
    unit: 'ratio',
    claimIds: 'AQ-21, AQ-23',
  },
] as const;

export const VERDANT_AQM_PHASE_ROADMAP: ReadonlyArray<{
  phaseId: 'PHASE_1' | 'PHASE_2' | 'PHASE_3' | 'PHASE_4';
  title: string;
  status: 'ACTIVE_BASELINE' | 'PLANNED_LOCKED' | 'FUTURE_GATED';
  scopeSummary: string;
  deliverables: string[];
  guardrailNote: string;
}> = [
  {
    phaseId: 'PHASE_1',
    title: 'Phase 1 — Versioned Record, AQ-01..AQ-23 Audit, Evidence Classes & Read-Only Boundary',
    status: 'ACTIVE_BASELINE',
    scopeSummary:
      'Establish versioned Verdant AQM project identity (@ 14894d5a), explicit AQ-01..AQ-23 capability & inconsistency inventory, Researcher/Program-Manager views, experiment/benchmark records, non-promoting evidence classes, and read-only SurfSense boundary.',
    deliverables: [
      'Pinned `afflom/verdant-aqm@14894d5ade9e6d8bb75d6be1efecaf0d27853a8d` source & project record (`proj-verdant-aqm`).',
      'Full `AQ-01`..`AQ-23` register with all 14 ID-description inconsistencies explicitly flagged.',
      'Researcher View & Program Manager View in UOR Foundry Console.',
      'Experiment definitions (`EXP-AQM-01..05`) and benchmark planning records (`BENCH-AQM-*`).',
      'Strict `TESTED` / `REPRODUCED` / `FORMALLY_VERIFIED` / `NOT_VERIFIED` evidence classes with zero automatic promotion.',
      'Read-only SurfSense boundary (`quantumExecutionThroughSurfSense: false`).',
    ],
    guardrailNote:
      'Active in this commit. Zero quantum execution, compiler dispatch, LM Studio, triggers, or release authority enabled.',
  },
  {
    phaseId: 'PHASE_2',
    title: 'Phase 2 — Upstream AQ-03..AQ-16 Register Reconciliation & Read-Only Artifact Ingestion',
    status: 'PLANNED_LOCKED',
    scopeSummary:
      'Reconcile upstream `model/ids.toml` vs `CONFORMANCE.md` / `docs/index.md` / `measures.toml` ID collisions in `afflom/verdant-aqm` and ingest read-only `model/content.json` + `VerdantAqm.holo` digests.',
    deliverables: [
      'Upstream PR in `afflom/verdant-aqm` aligning `AQ-03`..`AQ-16` across `model/ids.toml`, `CONFORMANCE.md`, `docs/index.md`, `measures.toml`, and `prismKernel.ts`.',
      'Replace placeholder SHA-256 hex strings in `model/ledger.toml` (`LEDGER-01..08`) with computed artifact digests.',
      'Read-only `hologram --json inspect` verification of `VerdantAqm.holo` on Mac Studio.',
    ],
    guardrailNote: 'Remains locked until upstream `afflom/verdant-aqm` ID collisions are resolved.',
  },
  {
    phaseId: 'PHASE_3',
    title: 'Phase 3 — Offline Mac Studio Verifier Replay (`just vv` & Qiskit V2 Oracle Receipt Binding)',
    status: 'FUTURE_GATED',
    scopeSummary:
      'Execute `just vv` (`lexlean verify` + `leanchecker` + `scripts/check_no_choice.py` + `prismpm verify` + 24-vector Qiskit V2 oracle) on controlled Mac Studio hardware and bind signed receipts.',
    deliverables: [
      'Signed `AUTHENTICATED_BY_VERIFIER` receipts for `LexLean` (`leanprover/lean4:v4.32.1`) and `PrismPM`.',
      'Clean-room reproduction receipts (`REPRODUCED`) for `EXP-AQM-01..05` and `BENCH-AQM-*` (preserving `open` tier non-promotion on `LEDGER-06`).',
    ],
    guardrailNote: 'Requires operator-authorized offline Mac Studio runner; never executed in cloud CI or browser preview.',
  },
  {
    phaseId: 'PHASE_4',
    title: 'Phase 4 — Independent Qualification Review & Human Release Governance Gate',
    status: 'FUTURE_GATED',
    scopeSummary:
      'Human Technical Qualification and Release Governance Board review of verified `.holo` v4 archive, `UORC-SHA256-CHAIN-v1` custody shards, and full 5-authority acceptance closure.',
    deliverables: [
      'Explicit human `APPROVED_FOR_QUALIFICATION` and `APPROVED_FOR_RELEASE` decision records.',
      'Air-gapped release bundle export with verified on-disk SHA-256 commitments.',
    ],
    guardrailNote: 'AI systems and automated scripts are permanently prohibited from granting release approval.',
  },
] as const;

export const VERDANT_AQM_SURFSENSE_BOUNDARY = {
  workspace: 'uor-offline-foundry' as const,
  endpoint: 'http://127.0.0.1:8000' as const,
  phase1Mode: 'READ_ONLY_GOVERNANCE_AND_INTAKE_VALIDATION_ONLY' as const,
  permittedReadOnlyEndpoints: [
    'GET /api/surfsense/health (SurfSense Local /health)',
    'GET /api/surfsense/workspaces (read-only workspace list)',
    'GET /api/surfsense/documents (read-only indexed evidence metadata)',
    'GET /api/surfsense/jobs (read-only job run list)',
    'GET /api/surfsense/jobs/:jobId (read-only job run detail)',
    'GET /api/surfsense/egress (egress allowlist inspection)',
    'POST /api/surfsense/intake/validate (local non-executing schema check, sideEffectsExecuted: false)',
  ],
  disabledCapabilities: {
    quantumExecutionThroughSurfSense: false,
    compilerDispatchEnabled: false,
    workflowExecutionEnabled: false,
    documentIngestEnabled: false,
    ragSynthesisEnabled: false,
    triggersEnabled: false,
    releaseAuthorityDelegated: false,
  },
  prohibitedOperations: [
    'Dispatching `VerdantAqm` quantum circuits, `BackendV2.run`, `SamplerV2.run`, or `EstimatorV2.run` through SurfSense.',
    'Running `cargo`, `lexlean`, `prismpm`, `hologram`, or Python Qiskit runners from browser preview.',
    'Exposing `SURFSENSE_API_TOKEN` to browser client code, console logs, or committed files.',
    'Promoting completed SurfSense ingestion/job runs to `BUILT`, `VERIFIED`, or `FORMALLY_VERIFIED`.',
  ],
} as const;

export interface VerdantEvidencePromotionAttemptResult {
  allowed: boolean;
  resultingClass: VerdantEvidenceClass;
  refusalCode?:
    | 'AUTO_PROMOTION_FORBIDDEN'
    | 'OPEN_TIER_BENCHMARK_CANNOT_BE_PROOF'
    | 'INCONSISTENCY_FLAGGED_BLOCKS_PROMOTION'
    | 'MISSING_AUTHENTICATED_LEAN_KERNEL_RECEIPT'
    | 'MISSING_CLEAN_ROOM_REPLAY_DIGEST';
  reason: string;
}

/**
 * Enforces the Phase 1 invariant that `TESTED`, `REPRODUCED`, `FORMALLY_VERIFIED`,
 * and `NOT_VERIFIED` evidence classes NEVER automatically promote into a higher class.
 *
 * Specifically:
 * - Automatic promotion (`isAutomaticPromotion: true`) is unconditionally refused.
 * - Claims with `utqcHonestyTier === 'open'` (e.g., `AQ-18`, `LEDGER-06` benchmarks) can
 *   NEVER be promoted to `FORMALLY_VERIFIED` (`HonestyVerdict::RefuseBenchMarkedAsProof`).
 * - Claims with `inconsistencyFlagged === true` (`AQ-03`..`AQ-16`) cannot be promoted
 *   to `FORMALLY_VERIFIED` while upstream ID-description collisions remain unresolved.
 * - Promotion to `FORMALLY_VERIFIED` requires an explicit authenticated Lean 4.32.1
 *   `leanchecker` + `#print axioms` verifier receipt (`hasAuthenticatedLeanKernelReceipt: true`)
 *   and human technical qualification review (`hasHumanQualificationSignoff: true`).
 */
export function evaluateVerdantEvidenceClassTransition(params: {
  claimId: string;
  currentClass: VerdantEvidenceClass;
  requestedClass: VerdantEvidenceClass;
  isAutomaticPromotion: boolean;
  utqcHonestyTier: VerdantUtqcHonestyTier;
  inconsistencyFlagged: boolean;
  hasAuthenticatedLeanKernelReceipt?: boolean;
  hasCleanRoomReplayDigest?: boolean;
  hasHumanQualificationSignoff?: boolean;
}): VerdantEvidencePromotionAttemptResult {
  if (params.requestedClass === params.currentClass) {
    return {
      allowed: true,
      resultingClass: params.currentClass,
      reason: `Evidence class for ${params.claimId} remains ${params.currentClass}.`,
    };
  }

  if (params.isAutomaticPromotion) {
    return {
      allowed: false,
      resultingClass: params.currentClass,
      refusalCode: 'AUTO_PROMOTION_FORBIDDEN',
      reason: `Refused automatic promotion of ${params.claimId} from ${params.currentClass} to ${params.requestedClass}: UOR × Verdant AQM governance forbids automatic evidence promotion.`,
    };
  }

  if (params.requestedClass === 'FORMALLY_VERIFIED') {
    if (params.utqcHonestyTier === 'open') {
      return {
        allowed: false,
        resultingClass: params.currentClass,
        refusalCode: 'OPEN_TIER_BENCHMARK_CANNOT_BE_PROOF',
        reason: `Refused promotion of ${params.claimId} to FORMALLY_VERIFIED (HonestyVerdict::RefuseBenchMarkedAsProof): 'open'-tier empirical benchmarks (LEDGER-06 / AQ-18) can never be promoted to formal theorem proofs.`,
      };
    }

    if (params.inconsistencyFlagged) {
      return {
        allowed: false,
        resultingClass: params.currentClass,
        refusalCode: 'INCONSISTENCY_FLAGGED_BLOCKS_PROMOTION',
        reason: `Refused promotion of ${params.claimId} to FORMALLY_VERIFIED: upstream ID-description inconsistency is flagged and must be reconciled before formal qualification.`,
      };
    }

    if (!params.hasAuthenticatedLeanKernelReceipt || !params.hasHumanQualificationSignoff) {
      return {
        allowed: false,
        resultingClass: params.currentClass,
        refusalCode: 'MISSING_AUTHENTICATED_LEAN_KERNEL_RECEIPT',
        reason: `Refused promotion of ${params.claimId} to FORMALLY_VERIFIED: requires both an authenticated Lean 4.32.1 leanchecker + #print axioms receipt and human qualification sign-off.`,
      };
    }
  }

  if (params.requestedClass === 'REPRODUCED' && !params.hasCleanRoomReplayDigest) {
    return {
      allowed: false,
      resultingClass: params.currentClass,
      refusalCode: 'MISSING_CLEAN_ROOM_REPLAY_DIGEST',
      reason: `Refused promotion of ${params.claimId} to REPRODUCED: requires an independent clean-room replay SHA-256 commitment receipt.`,
    };
  }

  return {
    allowed: true,
    resultingClass: params.requestedClass,
    reason: `Explicitly recorded ${params.requestedClass} for ${params.claimId} with required verifier evidence.`,
  };
}

/**
 * Enforces the Phase 1 SurfSense boundary for Verdant AQM:
 * any attempt to dispatch quantum circuit execution, compiler runs, or benchmark jobs
 * through SurfSense is deterministically refused fail-closed.
 */
export function refuseVerdantQuantumExecutionThroughSurfSense(request: {
  operation: string;
  substrate?: string;
  workspace?: string;
}): {
  ok: false;
  code: 'QUANTUM_EXECUTION_DISABLED_PHASE1';
  sideEffectsExecuted: false;
  message: string;
} {
  return {
    ok: false,
    code: 'QUANTUM_EXECUTION_DISABLED_PHASE1',
    sideEffectsExecuted: false,
    message: `Refused Verdant AQM operation "${request.operation}" (${request.substrate ?? 'unspecified substrate'}): quantum execution through SurfSense, compiler dispatch, document ingest, RAG synthesis, triggers, and release authority are strictly DISABLED in Phase 1.`,
  };
}
