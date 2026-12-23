# UOR Foundry — Phase 3 Instrument Onboarding Specification

> Status: **SPECIFICATION ONLY — Phase 3 implementation has NOT begun.**
> No source code, proofs, or runtime receipts are fabricated for any uninspected instrument.

## 1. Common Adapter Qualification Template

Every Phase 3 mathematical or computational instrument must supply a versioned qualification record satisfying all six gates before onboarding beyond `registered`:

| Gate | Required Contract |
| --- | --- |
| **Mathematical Semantics** | `MathematicalObjectDescriptor` (`uor.foundry.math-object.v1`) declaring domain, codomain, representation, arithmetic mode (`EXACT_INTEGER` / `EXACT_RATIONAL` / `EXACT_FINITE_FIELD` / `SYMBOLIC`), applicable algebraic laws only, and `structuralEquivalencePolicy: 'EXPLICIT_MORPHISM_ONLY'`. |
| **Execution Boundary** | Provider role binding (`execution` or `verification_authority` — never `knowledge` or `advisory_ai`), exact pinned commit SHA, license SPDX, loop/sandbox constraints, `executionEnabled: false` until locally qualified. |
| **Verification Oracle** | Independent second implementation or formal proof checker (e.g., Lean 4.32.1 + `leanchecker`), reproducible finite-domain test vectors, explicit boundary & negative cases, and preserved mismatch witnesses. |
| **Evidence Manifest** | Canonical serialization rule (`UOR-CJSON-SORTED-UTF8-INTEGRAL-NUMBERS-v1`), SHA-256 input/history/output digests, issuer trust binding, attestation class (`UNSIGNED_LOCAL` / `SYMMETRIC_SHARED_SECRET_HMAC` / future `ED25519_DETACHED`), and append-only journal checkpoint anchoring. |
| **Resource Limits** | Explicit max input dimension, max evaluation steps/fuel, max memory bytes, deterministic timeout ceiling, and bounded output size. |
| **Known Obstructions** | Non-destructive list of open conjectures, non-associativity/zero-divisor caveats, finite-horizon truncations, ID-description drift, or missing upstream references. |

## 2. Requested Phase 3 Instrument Inventory (Grounded in Actual Remote Inspection)

Inspected GitHub namespaces via read-only API on `2026-12-22`:
- `github.com/afflom`
- `github.com/UOR-Foundation`

| # | Requested Instrument | Inspected Remote Status | Required Next Step Before Onboarding |
| --- | --- | --- | --- |
| 1 | **Verdant AQM** | **INSPECTED & PINNED** — `afflom/verdant-aqm` @ `14894d5ade9e6d8bb75d6be1efecaf0d27853a8d` (`Apache-2.0`). Existing Phase 1 inventory preserves `AQ-01..AQ-23` and flags 14 ID-description discrepancies. | Resolve flagged AQ discrepancies upstream, bind local Rust/Qiskit V2 oracle on Mac Studio, keep quantum execution disabled until qualified. |
| 2 | **Prime Engine** | **CANDIDATE REPO LOCATED (UNAUDITED)** — `afflom/prime-router` exists (`cli.py`, `prime_router_package.py`, `server.py`, `zeta_data`, `tests`). Not yet confirmed whether this is the exact intended "Prime Engine" implementation. | Audit `afflom/prime-router` commit SHA, license, and mathematical contract; confirm exact mapping with program owner. |
| 3 | **Fano plane** | **NOT_FOUND_IN_INSPECTED_REMOTES — PENDING_SOURCE_PIN** (GitHub search across `afflom` and `UOR-Foundation` returned no dedicated repository). | Supply canonical repository URL/path or historical spec before writing adapter code. |
| 4 | **Octonions** | **NOT_FOUND_IN_INSPECTED_REMOTES — PENDING_SOURCE_PIN** (no dedicated repository found; note: non-associative algebra — future qualification MUST NOT assert associativity, only alternativity / Moufang laws where applicable). | Supply canonical repository URL/path; verify exact Cayley–Dickson multiplication table & norm multiplicativity. |
| 5 | **Shape Compute** | **NOT_FOUND_IN_INSPECTED_REMOTES — PENDING_SOURCE_PIN**. | Supply canonical repository URL/path and exact geometric/discrete invariant specification. |
| 6 | **Field Computation** | **NOT_FOUND_IN_INSPECTED_REMOTES — PENDING_SOURCE_PIN**. | Supply canonical repository URL/path; clarify finite field vs continuum PDE scope and exact arithmetic requirements. |
| 7 | **Shannon capacity** | **NOT_FOUND_IN_INSPECTED_REMOTES — PENDING_SOURCE_PIN** (note: distinct from the ECA `H1`/`H2` empirical Shannon entropy metrics already implemented in Phase 2). | Supply canonical repository URL/path; specify zero-error graph/channel capacity oracle vs empirical entropy bounds. |
| 8 | **Obstruction Algebra** | **NOT_FOUND_IN_INSPECTED_REMOTES — PENDING_SOURCE_PIN** (note: `afflom/UOR-Atlas-UTQC` contains crates `tqc-core`, `tqc-mtc`, `tqc-atlas`, `tqc-vv` which may relate to topological obstructions — unverified until inspected). | Audit `afflom/UOR-Atlas-UTQC` and supply canonical source mapping for Obstruction Algebra. |
| 9 | **Math Maze** | **NOT_FOUND_IN_INSPECTED_REMOTES — PENDING_SOURCE_PIN**. | Supply canonical repository URL/path, state-space representation, and solvability/shortest-path oracle spec. |

## 3. Non-Negotiable Preconditions for Phase 3 Start
1. Phase 2 remote commit pushed and GitHub Actions CI green (including mandatory 261,120-case TS/Python cross-validation and all 6 Phase 2 browser E2E views).
2. Independent review sign-off on Phase 2 Evidence Authority Audit limitations (symmetric HMAC vs pending Ed25519 asymmetric verifier).
3. Canonical source pins supplied and inspected for each instrument marked `PENDING_SOURCE_PIN`.
