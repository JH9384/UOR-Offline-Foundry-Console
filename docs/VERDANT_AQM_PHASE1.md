# UOR × Verdant AQM Product Program — Phase 1 Governance, Capability Inventory & Integration Boundary

## 1. Program Scope & Architectural Separation

Phase 1 of the **UOR × Verdant AQM** product program registers **Verdant AQM** as an independent hybrid quantum engine while establishing **UOR Offline Foundry Console** as the control, qualification, and governance plane.

### Architectural Invariants
- **Verdant AQM (`afflom/verdant-aqm`)**: Independent Rust + Lean 4 + WebAssembly algebraic quantum simulation engine (`crates/verdant`, `lean/Verdant`, `src/aqm`, `model/`). Owns quantum substrate routing (`CliffordTableau`, `DecisionDiagram`, `MatrixProductState`, `StateVector`, `DensityMatrix`, `RelationalHilbert`, `ContinuousVariable`, `StreamingRegister`), Qiskit `QuantumCircuit` ingest, and Lean 4 formal algebraic models.
- **UOR Offline Foundry (`JH9384/UOR-Offline-Foundry-Console`)**: Control, qualification, provenance custody, and governance plane. Owns commit-pinned source registration, capability/claim discrepancy auditing (`AQ-01`..`AQ-23`), experiment and benchmark planning, explicit evidence classification (`TESTED`, `REPRODUCED`, `FORMALLY_VERIFIED`, `NOT_VERIFIED`), and fail-closed SurfSense Local read-only boundaries.
- **Zero Duplication / Zero Quantum Execution in SurfSense (Phase 1)**: Foundry never duplicates Verdant's Rust/Lean workspace and never dispatches quantum simulation, compiler builds, document ingestion, RAG synthesis, triggers, or release authority through SurfSense in Phase 1.

---

## 2. Versioned Repository Identity & Upstream Pins

| Field | Value |
| --- | --- |
| **Canonical Repository** | `https://github.com/afflom/verdant-aqm` |
| **Pinned Baseline Commit SHA** | `14894d5ade9e6d8bb75d6be1efecaf0d27853a8d` |
| **Commit Timestamp** | `2026-11-17T12:55:39Z` |
| **Release Version** | `0.3.0` |
| **SPDX License** | `Apache-2.0` |
| **Foundry Project Record ID** | `proj-verdant-aqm` (`verdant-aqm-engine`) |
| **Pinned Upstream Reference 1** | `https://github.com/Qiskit/qiskit` @ `c68ee295b6fa403c67216eeb0f0fbbe12cc98b28` (`model/qiskit-pin.toml`) |
| **Pinned Upstream Reference 2** | `https://github.com/afflom/prism-devrel` @ `ace153e37c7c29646f3efa6e273c3c4f8c9fb8bc` (`model/prism-pin.toml`) |
| **Formal Proof Toolchain** | `leanprover/lean4:v4.32.1` (`lean/lean-toolchain`) |

---

## 3. Explicit Evidence Classes & Non-Promotion Policy

Phase 1 enforces four mutually exclusive evidence classes across all `AQ-01`..`AQ-23` capabilities, `EXP-AQM-01..05` experiments, and `BENCH-AQM-*` benchmark plans:

1. **`TESTED`**: Covered by deterministic Rust/TypeScript unit, property, or oracle tests at the pinned revision, but not independently replayed on an air-gapped Mac Studio verifier node or kernel-checked as a formal theorem.
2. **`REPRODUCED`**: Independently replayed from locked source and deterministic seed on a qualified local verifier with matching SHA-256 execution digest. Does not imply formal mathematical proof (`FORMALLY_VERIFIED`) or production release authorization.
3. **`FORMALLY_VERIFIED`**: Checked by the Lean 4 (`leanprover/lean4:v4.32.1`) kernel with zero `sorry`, zero `admit`, and constructive axioms (`{}` or `{propext, Quot.sound}`). Never granted automatically from `TESTED` or `REPRODUCED` runtime runs.
4. **`NOT_VERIFIED`**: Unverified, open-tier benchmark (`open`), or blocked by an unresolved `AQ-03`..`AQ-16` ID-description inconsistency across `model/ids.toml`, `CONFORMANCE.md`, `docs/index.md`, `model/measures.toml`, or `src/aqm/prismKernel.ts`.

### Non-Promotion Guard (`evaluateVerdantEvidenceClassTransition`)
- **Rule 1 (`AUTO_PROMOTION_FORBIDDEN`)**: Automatic or non-human-reviewed evidence promotion is unconditionally refused.
- **Rule 2 (`OPEN_TIER_BENCHMARK_CANNOT_BE_PROOF`)**: Any capability or ledger row with UTQC honesty tier `open` (e.g., `AQ-18` / `LEDGER-06`) is barred from `FORMALLY_VERIFIED`, enforcing `HonestyVerdict::RefuseBenchMarkedAsProof`.
- **Rule 3 (`INCONSISTENCY_FLAGGED_BLOCKS_PROMOTION`)**: All 14 capabilities with unresolved ID-description collisions (`AQ-03`..`AQ-16`) are blocked from promotion to `FORMALLY_VERIFIED` until upstream `afflom/verdant-aqm` reconciles `model/ids.toml` (`Features.lex.tex`) with `CONFORMANCE.md`, `docs/index.md`, `model/measures.toml`, and `src/aqm/prismKernel.ts`.
- **Rule 4 (`LEAN4_KERNEL_RECEIPT_REQUIRED` / `REPLAY_RECEIPT_REQUIRED`)**: Promotion to `FORMALLY_VERIFIED` requires an authenticated Lean 4 kernel receipt; promotion to `REPRODUCED` requires a deterministic replay receipt.

---

## 4. `AQ-01`..`AQ-23` Capability Inventory & Flagged ID-Description Inconsistencies

Inspection of `afflom/verdant-aqm@14894d5ade9e6d8bb75d6be1efecaf0d27853a8d` identified **9 consistent IDs** (`AQ-01`, `AQ-02`, `AQ-17`, `AQ-18`, `AQ-19`, `AQ-20`, `AQ-21`, `AQ-22`, `AQ-23`) and **14 concrete ID-description inconsistencies (`AQ-03`..`AQ-16`)** caused by a numbering shift between `model/ids.toml` (`Features.lex.tex`) and `CONFORMANCE.md` / `docs/index.md` / `model/measures.toml` / `src/aqm/prismKernel.ts`.

Per governance policy, **UOR Foundry explicitly flags every inconsistency and never silently repairs or overwrites upstream IDs**:

| ID | `model/ids.toml` (`Features.lex.tex`) | `CONFORMANCE.md` / `docs/index.md` | Flagged Status & Additional Drift | Evidence Class |
| --- | --- | --- | --- | --- |
| `AQ-01` | Algebraic Quantum Register (`QuantumRegister`) | Same | Consistent (`proved`) | `FORMALLY_VERIFIED` |
| `AQ-02` | Exact Algebraic Amplitude Ring (`AmplitudeRing` `Z[i, 1/sqrt(2)]`) | Same | Consistent (`proved`) | `FORMALLY_VERIFIED` |
| `AQ-03` | Unitary Operator Algebra & Dagger Involution (`UnitaryAlgebra`) | Universal Gate Set & Parametric Rotations | **FLAGGED (`HIGH`)** — Omitted from `src/aqm/prismKernel.ts` | `TESTED` |
| `AQ-04` | Universal Gate Set & Parametric Rotations (`UniversalGateSet`) | Multi-Controlled & Phase Kickback Gates | **FLAGGED (`HIGH`)** — Shifted by +1 vs `CONFORMANCE.md` | `TESTED` |
| `AQ-05` | Multi-Controlled & Phase Kickback Gates (`ControlledOps`) | Adaptive Measurement & Classical Feedforward | **FLAGGED (`HIGH`)** — Shifted by +1 vs `CONFORMANCE.md` | `TESTED` |
| `AQ-06` | Adaptive Measurement & Classical Feedforward (`MeasurementFeedforward`) | Canonical Circuit IR & DAG Topological Hash | **FLAGGED (`HIGH`)** — `model/measures.toml` `QM-04` cites `AQ-06` for DAG canonicalization | `TESTED` |
| `AQ-07` | Canonical Circuit IR & DAG Topological Hash (`CanonicalCircuitIR`) | Hybrid Execution Engine: Statevector & Stabilizer | **FLAGGED (`HIGH`)** — `CONFORMANCE.md` row `AQ-07` also cites `#vdnt=` wire prefix while `AQ-22` & `prismKernel.ts` use `#uorc=` | `TESTED` |
| `AQ-08` | Quantum Fourier Transform & Phase Estimation (`QFTAndPhaseEstimation`) | Tensor Network / Decision Diagram Contraction | **FLAGGED (`HIGH`)** — `model/measures.toml` `QM-03` cites `AQ-08` for MPS/DD contraction | `TESTED` |
| `AQ-09` | Variational Eigensolver & Pauli Expectation (`VariationalPauliEngine`) | Quantum Fourier Transform & Phase Estimation | **FLAGGED (`HIGH`)** — Shifted vs `CONFORMANCE.md` | `TESTED` |
| `AQ-10` | Lindblad Open-System & Noise Channel Engine (`NoiseChannelEngine`) | Variational Eigensolver & Pauli Expectation | **FLAGGED (`HIGH`)** — Omitted from `src/aqm/prismKernel.ts` | `TESTED` |
| `AQ-11` | Stabilizer Tableau & Pauli Frame Tracker (`StabilizerTableau`) | Lindblad Open-System & Noise Channel Engine | **FLAGGED (`HIGH`)** — `model/measures.toml` `QM-06` cites `AQ-11` for CPTP trace preservation | `TESTED` |
| `AQ-12` | ZX-Calculus Graph Simplifier & T-Count Reducer (`ZXSimplifier`) | ZX-Calculus Graph Simplifier & T-Count Reducer + `SurfaceCodeDecoder` | **FLAGGED (`MEDIUM`)** — `CONFORMANCE.md` merges `SurfaceCodeDecoder` (`AQ-13` in `ids.toml`) into `AQ-12` | `TESTED` |
| `AQ-13` | Surface Code Syndrome & Pauli Frame Decoder (`SurfaceCodeDecoder`) | OpenQASM 2.0 / 3.0 Bidirectional Bridge | **FLAGGED (`HIGH`)** — Shifted vs `CONFORMANCE.md` | `TESTED` |
| `AQ-14` | OpenQASM 2.0 / 3.0 Bidirectional Bridge (`OpenQASMBridge`) | Interactive Bloch, Hinton & Entanglement Telemetry | **FLAGGED (`HIGH`)** — Shifted vs `CONFORMANCE.md` | `TESTED` |
| `AQ-15` | Deterministic Replay & Content-Addressed Receipt (`DeterministicReceipt`) | Deterministic Replay & Content-Addressed Receipt | **FLAGGED (`MEDIUM`)** — Omitted from `src/aqm/prismKernel.ts` (`PRISM_CAPABILITY_MANIFEST` has 20/23 IDs) | `TESTED` |
| `AQ-16` | Interactive Bloch, Hinton & Entanglement Telemetry (`InteractiveTelemetry`) | Zero-Allocation Typed-Array Complex Kernel | **FLAGGED (`HIGH`)** — `docs/index.md` replaces `InteractiveTelemetry` with `Zero-Allocation Typed-Array Complex Kernel` | `TESTED` |
| `AQ-17` | UTQC Algebraic Substrate: Ribbon Fusion, Witt Class & Spectral Triple (`UtqcAlgebraicSubstrate`) | Same | Consistent (`proved` in `lean/Verdant/UTQC.lean`) | `FORMALLY_VERIFIED` |
| `AQ-18` | Hybrid Representation Router: Clifford, DD, MPS, Statevector & Density Matrix (`HybridRepresentationRouter`) | Same | Consistent (`tested`, UTQC tier `open`) | `TESTED` |
| `AQ-19` | Relational Hilbert Space & Sparse Continuum Lattice (`RelationalHilbertContinuum`) | Same | Consistent (`proved` in `lean/Verdant/Substrate.lean`) | `FORMALLY_VERIFIED` |
| `AQ-20` | Symplectic Gaussian & GKP Continuous-Variable Engine (`SymplecticGaussianGkp`) | Same | Consistent (`proved` in `lean/Verdant/Substrate.lean`) | `FORMALLY_VERIFIED` |
| `AQ-21` | Streaming 10M+ Qubit Stabilizer & MPS Chunk Engine (`StreamingLargeScaleEngine`) | Same | Consistent (`tested`) | `TESTED` |
| `AQ-22` | UOR PRISM `.lex.tex` Kernel Bridge & `#uorc=` Hash Fragment (`PrismKernelBridge`) | Same | Consistent (`tested`) | `TESTED` |
| `AQ-23` | Qiskit `QuantumCircuit` Parity & Cross-Verification Bridge (`QiskitParityBridge`) | Same | Consistent (`tested` against `Qiskit/qiskit@c68ee295b6fa403c67216eeb0f0fbbe12cc98b28`) | `TESTED` |

---

## 5. Experiment Definitions (`EXP-AQM-01..05`) & Benchmark Plans (`BENCH-AQM-*`)

### Experiment Definitions
- **`EXP-AQM-01`**: Lean 4 Kernel Replay of Exact Amplitude Ring, UTQC Ribbon/Witt/Spectral Triple, and Relational/Symplectic Substrates (`AQ-01`, `AQ-02`, `AQ-17`, `AQ-19`, `AQ-20`).
- **`EXP-AQM-02`**: Qiskit `c68ee295` 9-Family Cross-Verification Oracle & OpenQASM 2.0/3.0 Round-Trip (`AQ-14`, `AQ-23`).
- **`EXP-AQM-03`**: 1024-Qubit Clifford Tableau & Distance-9 Rotated Surface Code Syndrome Decoding (`AQ-11`, `AQ-13`, `AQ-18`).
- **`EXP-AQM-04`**: 100k-Site Relational Sparse Continuum & 10M-Qubit Streaming Bell Memory-Ceiling Audit (`AQ-19`, `AQ-20`, `AQ-21`).
- **`EXP-AQM-05`**: Upstream `AQ-03`..`AQ-16` ID-Description & `#vdnt=` / `#uorc=` Wire-Tag Discrepancy Audit (`AQ-03`, `AQ-06`, `AQ-07`, `AQ-08`, `AQ-10`, `AQ-11`, `AQ-12`, `AQ-13`, `AQ-14`, `AQ-15`, `AQ-16`, `AQ-22`).

### Benchmark Planning Records
- **`BENCH-AQM-1024Q-CLIFFORD`**: `1,024 qubits, 10,000 Clifford gates` (`CliffordTableau`, `< 50 ms`, observed `14.2 ms`, tier `verified`, class `TESTED`).
- **`BENCH-AQM-D9-SURFACE-CODE`**: `Distance d = 9 rotated surface code (161 physical qubits, 9 rounds)` (`CliffordTableau`, `< 5 ms / round`, observed `1.8 ms / round`, tier `verified`, class `TESTED`).
- **`BENCH-AQM-100K-SPARSE-CONTINUUM`**: `100,000-site 1D continuum lattice (8 active excitations)` (`RelationalHilbert`, `< 10 ms`, observed `3.4 ms`, tier `verified`, class `TESTED`).
- **`BENCH-AQM-10M-STREAMING-BELL`**: `10,000,000 qubits (156,250 chunks of 64 qubits)` (`StreamingRegister`, `< 250 ms, <= 64 MiB RSS`, observed `118.0 ms (2.1 MiB RSS)`, tier `verified`, class `TESTED`).

---

## 6. Read-Only API & SurfSense Local Boundary (Phase 1)

| Boundary Control | Phase 1 State | Enforcement |
| --- | --- | --- |
| **Workspace** | `uor-offline-foundry` (`http://127.0.0.1:8000`) | Strictly validated on every server proxy call |
| **Permitted Read-Only Routes** | `GET /api/surfsense/health`, `/workspaces`, `/documents`, `/jobs`, `/jobs/:jobId`, `/egress`, plus non-executing `POST /api/surfsense/intake/validate` | Fixed server-side allowlist |
| **Quantum Execution via SurfSense** | `false` (`DISABLED`) | `refuseVerdantQuantumExecutionThroughSurfSense` returns `QUANTUM_EXECUTION_DISABLED_PHASE1` (`sideEffectsExecuted: false`) |
| **Compiler / Cargo / Lean Dispatch** | `false` (`DISABLED`) | Blocked in runtime health and adapter |
| **Document Ingest & RAG Synthesis** | `false` (`DISABLED`) | Strictly read-only inspection only |
| **Automated Triggers / Schedules** | `false` (`DISABLED`) | Zero background triggers |
| **Release Authority Delegation** | `false` (`RELEASE BLOCKED`) | Requires independent human governance board sign-off |

---

## 7. Multi-Phase Program Roadmap

- **Phase 1 (`IN_PROGRESS — PHASE 1 DELIVERED`)**: Governance Registration, `AQ-01`..`AQ-23` Discrepancy Flagging, Researcher/PM Views & Read-Only SurfSense Boundary.
- **Phase 2 (`PLANNED — BLOCKED ON PHASE 1 SIGN-OFF`)**: Upstream `afflom/verdant-aqm` ID-Table Reconciliation (`AQ-03`..`AQ-16`, `#uorc=` vs `#vdnt=`, `prismKernel.ts` 23/23 parity) & Local Offline Replay Verifier.
- **Phase 3 (`PLANNED — FUTURE MILESTONE`)**: Read-Only SurfSense Evidence Metadata Indexing for Signed Verdant Receipts (`#uorc=`).
- **Phase 4 (`PLANNED — FUTURE MILESTONE`)**: Multi-Verifier Qualification & Human Release Governance Board Sign-Off.
