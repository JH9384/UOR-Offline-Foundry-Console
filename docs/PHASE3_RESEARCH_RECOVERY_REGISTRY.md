# Phase 3 Research Instrument Recovery Registry

> Schema: `uor.foundry.instrument-recovery-registry.v1`
> Source module: `src/shared/contracts/instrumentRecoveryRegistry.ts`
> Authorized discovery scope expanded to include `afflom`, `UOR-Foundation`, **`JH9384`** (108 public repositories paginated), historical research archives, supplied project files, and owner-provided source manifests.

## Epistemic Rules
1. An unsuccessful public GitHub search is **never** treated as evidence that an instrument does not exist.
2. Unlocated instruments are marked `PENDING_ARCHIVE_OR_MANIFEST` — never fabricated.
3. Fork drift is explicitly flagged rather than silently overwritten.
4. `executionEnabled` remains `false` for all 11 families pending explicit local qualification.

## Inventory Summary (11 Research Families)

| # | Family | Status | Canonical Location & Pinned Revision | Qualification | Key Notes / Drift / Limitations |
| --- | --- | --- | --- | --- | --- |
| 1 | **Prime Engine & Modular Arithmetic** | `RECOVERED_CANDIDATE_UNAUDITED` | `afflom/prime-router@cbf6ed3e4afac61809f17513fd14ba6b1a016e35` (+ `JH9384/W33-Theory@481f9cae...`) | `DECLARED` | Unaudited candidate mapping; Ollama Gemma stays advisory-only. |
| 2 | **Fano Plane PG(2,2)** | `RECOVERED_AND_PINNED` | `JH9384/W33-Theory@481f9cae97aa4619b4ad5dbe1c6366fc963916b5` (`master`, `heawood_fano7_tetra_alignment.json`) | `TESTED` | **Phase 3 2nd exact-arithmetic instrument** with TS + Python 3 cross-validation. `op_diff != 0` preserved. |
| 3 | **Octonion Algebra** | `PARTIALLY_RECOVERED` | `JH9384/W33-Theory@481f9cae...` (`octonion_derivations.json`, `octonion_g2_so7.json`) | `DECLARED` | Non-associative! Snapshot has `null_dim=14`, `fix_dim=8`, empty `killing_form=[]`. |
| 4 | **Shape Computation** | `PENDING_ARCHIVE_OR_MANIFEST` | Owner archive / manifest pending | `DECLARED` | Not found in public GitHub namespaces; does not imply non-existence. |
| 5 | **Field Computation** | `PENDING_ARCHIVE_OR_MANIFEST` | Owner archive / manifest pending | `DECLARED` | Clarify finite-field vs continuum scope; `hologram`/`holospaces` candidates unaudited. |
| 6 | **Shannon Capacity** | `PARTIALLY_RECOVERED` | `JH9384/W33-Theory@481f9cae...` (`BT1607_witting_entropy_budget.json`) | `DECLARED` | Preserves correction note (`S_min=log2(21/5)`). Distinct from empirical ECA `H1`/`H2`. |
| 7 | **Obstruction Algebra** | `PARTIALLY_RECOVERED` | `JH9384/W33-Theory@481f9cae...` (`PART_CCCCXXX_cyclic_cayley_obstruction_results.json`) | `DECLARED` | Explicit Z40 involution obstruction (`C(19,6)=27132`); `UOR-Atlas-UTQC@b9717312` unaudited. |
| 8 | **Invariant Escalation Engine** | `PENDING_ARCHIVE_OR_MANIFEST` | Owner archive / manifest pending | `DECLARED` | `theoremos@d625896c` & `SPIRAL_CORE@9b4956d3` (`NOASSERTION` license) remain unaudited candidates. |
| 9 | **UOR Artifact Integrity Framework** | `RECOVERED_AND_PINNED` | `JH9384/uor-addr@41feae59daef647e018b1e4b0fb439c5c93a62f2` (`Apache-2.0`) + `JH9384/UOR-Workflow@0341d231...` (`UNDECLARED`) | `TESTED` | Hardened canonical JSON, protected issuer bindings, checkpoint anchoring. |
| 10 | **Verdant AQM** | `RECOVERED_AND_PINNED` | `afflom/verdant-aqm@14894d5ade9e6d8bb75d6be1efecaf0d27853a8d` (`Apache-2.0`) | `DECLARED` | **FORK DRIFT:** `JH9384/verdant-aqm@6dff9940b60d3a582164f824214bc6b8af74963b` diverges; preserved separately. |
| 11 | **Math Maze** | `PENDING_ARCHIVE_OR_MANIFEST` | Owner archive / manifest pending | `DECLARED` | Not found in public GitHub namespaces; does not imply non-existence. |

## Additional Discovered Candidate Repositories (`JH9384`)
- `JH9384/SPIRAL_CORE` (`9b4956d35a5c9094bb0bbbfc26e9b6b0bdb499c9`, license: `NOASSERTION`) — Lean 4 + Rust.
- `JH9384/UOR-Atlas-UTQC` (`b9717312e76c14c35ee7be88ac7ca71625448dff`, license: `MIT`).
- `JH9384/theoremos` (`d625896c4cb2c18aa35f690d5dc1d8061979843b`, license: `NOASSERTION`).
- `JH9384/nemesis-uor-fork` (`MIT`), `JH9384/hologram` (`Apache-2.0`), `JH9384/holospaces` (`MIT`), `JH9384/matmul` (`Apache-2.0`), `JH9384/UOR-compression` (`Apache-2.0`).

## Notes on Unresolved Source Gaps
- Owner-provided manifests or private local archives are required to recover `Shape Computation`, `Field Computation`, `Invariant Escalation Engine`, and `Math Maze`, and to verify licensing/mapping for `UOR-Workflow`, `SPIRAL_CORE`, `theoremos`, and `afflom/prime-router`.
