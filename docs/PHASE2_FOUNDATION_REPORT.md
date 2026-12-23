# UOR Foundry — Phase 2 Foundation Report

- **Remote Baseline Preserved:** `cb55b0194104041fd135d095d76ac0cbc367f7af` (GitHub Actions run #18 green)
- **Local Runtime Scope:** Browser/Node build sandbox + Python `3.11.2` stdlib reference engine
- **Unqualified External Runtimes:** Mac Studio, Windmill (`127.0.0.1:8080`), SurfSense (`127.0.0.1:8000`), LM Studio, and quantum hardware remain unbound and **NOT** qualified.

## Work Package Preservation Inventory

| WP | Deliverable | Key Artifact |
| --- | --- | --- |
| WP1 | Universal Evidence Protocol + Hash-Chained Append-Only Journal | `src/shared/contracts/evidenceProtocol.ts` |
| WP2 | Generic Role-Based Provider Separation + Client-Flag Refusal + Separate Planning/Auth/Receipt/Verification Contracts | `src/shared/contracts/foundryProviders.ts`, `src/shared/contracts/experimentProtocol.ts` |
| WP3 | Universal Mathematical Object Model (12 families, exact `BigInt` rational arithmetic, morphism-only equivalence) | `src/shared/contracts/mathematicalObjects.ts` |
| WP4 | Deterministic Elementary Cellular Automaton Instrument (TS + independent Python 3 engines, 256 rules, SHA-256 manifests) | `src/shared/instruments/elementaryCellularAutomaton.ts`, `scripts/eca_reference_engine.py`, `src/shared/data/ecaTestVectors.ts`, `scripts/cross-validate-eca.mjs`, `docs/evidence/eca_cross_validation_manifest.json` |
| WP5 | Research Dynamics Descriptors (explicit definitions, coordinate systems, abstract vs physical separation, ECA extraction) | `src/shared/contracts/researchDynamics.ts` |
| WP6 | Planning-Only Composition Contracts Engine with explicit obstruction witnesses | `src/shared/contracts/compositionContracts.ts` |
| WP7 | 6 New Operator Views (`Capability Explorer`, `Experiment Studio`, `Mathematical Laboratory`, `Evidence Journal`, `Research Dynamics`, `Composition Planner`) | `src/shared/components/views/*View.tsx` |
| WP8 | Lazy-loaded routes via `React.lazy()` + `<Suspense>` reducing initial JS bundle size while preserving zero external font/network requests | `src/shared/App.tsx`, `src/shared/components/Sidebar.tsx`, `src/shared/components/TopBar.tsx` |
| WP9 | Executable adversarial, contract, math, dynamics, composition, and journal recovery tests | `src/tests/phase2Foundry.vitest.test.ts` |

## Cross-Validation Evidence Summary (WP4)
- Runner: `node --experimental-strip-types scripts/cross-validate-eca.mjs`
- Engines compared:
  - TypeScript: `uor-eca-ts-ref/v1.0.0` (Node 22)
  - Python 3: `uor-eca-python-ref/v1.0.0` (Python 3.11.2, stdlib only)
- Result: **8/8 reference vectors matched identically** on `inputDigestSha256`, `historyDigestSha256`, and `outputDigestSha256`.
- Bug caught & fixed during cross-validation: Python `json.dumps` serialized integral floats as `0.0`/`1.0` instead of canonical JSON `0`/`1`; resolved via `_normalize_canonical` in `scripts/eca_reference_engine.py`.
- Manifest artifact: `docs/evidence/eca_cross_validation_manifest.json` (`qualifiedExternalRuntime: false`).

## Known Limitations & Non-Qualification Boundaries
- HMAC-SHA256 receipt signing is implemented for local verification testing; production `ED25519_DETACHED` verification remains fail-closed pending an external public-key verifier binding.
- No real execution provider can be enabled via browser state, imported JSON, or client flags.
- Local Windmill remains an `OPTIONAL_UNBOUND` execution adapter with `executionEnabled: false`.
- Browser-local ECA computation is explicitly labeled `BROWSER_LOCAL_COMPUTATION` and never promoted to qualified external execution or release approval.
- Headless Chromium is absent from this sandbox container; full browser E2E re-verification must execute in GitHub Actions after synchronization.
