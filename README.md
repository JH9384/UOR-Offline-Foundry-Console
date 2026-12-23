# UOR Offline Foundry Console

**Repository:** `https://github.com/JH9384/UOR-Offline-Foundry-Console`  
**Target SurfSense Local Backend:** `uor-offline-foundry` (`http://127.0.0.1:8000`, `MODSetter/SurfSense` `surfsense_local` v2.4.0)  
**Workspace Modes:** `Chat | Preview | Build | Verify & Release`

An offline-first, AI Studio-style engineering workspace built over five explicitly separated layers, preserving all UOR verification policies, provenance bindings, fail-closed SurfSense Local read-only adapters, and human release governance.

---

## 1. Local Development & Quality Commands

```bash
npm install
npm run dev               # Start local Vite dev server (port 3000) with /api/surfsense/* proxy
npm run typecheck         # Run TypeScript check across root workspace
SURFSENSE_API_TOKEN="<optional-token>" npm run surfsense:test # Run local read-only SurfSense acceptance suite against http://127.0.0.1:8000
npm run test:security     # Run Vitest + tsx security predicates & release gate regression suite
npm run test:unit         # Run Vitest + React Testing Library project state transition & UI tests
npm run test              # Run security, unit, SurfSense contract, and offline reliability suites
npm run build             # Build production Vite bundle (dist/)
npm run test:e2e          # Run headless Playwright Studio browser E2E suite
npm run check             # Execute typecheck + test + build
```

GitHub Actions CI (`.github/workflows/ci.yml`) runs root `typecheck`, `test:security`, `test:unit`, `test`, `build`, installs Playwright Chromium + OS deps, and executes `test:e2e`. (`npm run surfsense:test` connects to a local SurfSense instance at `http://127.0.0.1:8000` and is invoked explicitly on the local host, not in cloud CI.)

---

## 1b. UOR Source Review & Compliance Register

The `Source Review & Compliance` panel (accessible in `Verify & Release` and the Advanced Console) tracks all **10 authoritative upstream repositories** at their exact pinned commits with explicit epistemic states (`proved | built | tested | observed | untested | blocked | refuted`), license notices, and project-specific applicability gates:

| Source | Inspected Commit SHA | License | Integration Status | Key Constraints Preserved |
| --- | --- | --- | --- | --- |
| `UOR-Foundation/PrismPM` | `6c876017bffa0e770cffc2225cb2d2422c35a69a` | `MIT OR Apache-2.0` | `CANDIDATE` | `HOLO\x04\0` v4 & `UORC\x02\x01` v5 binaries; `PP3001` rejects JSON-as-`.holo`; `PP2011` Browser closed upstream |
| `UOR-Foundation/LexLean` | `71defb4c663aaec5b9a3aab04cbc6a03e7106227` | `MIT OR Apache-2.0` | `CANDIDATE` | `leanprover/lean4:v4.32.1`, closed `.lex.tex`; `fmt/check/build` never prove `verify` |
| `UOR-Foundation/foundry` | `760eaac29687628c7c66e8d492e126afa194656e` | `MIT OR Apache-2.0` | `REFERENCE ONLY` | Enforces `INV-001`..`INV-004` proof invalidation on source edit and strict release refusal |
| `Hologram-Technologies/hologram-live` | `cbbf97b5b8199f5701c621cd3ba0b26187417ffa` | `MIT OR Apache-2.0` | `CANDIDATE` | Import-free `hologram:guest/core-wasm@1` (`holo_run: (i32, i32) -> i64`); runtime unavailable in browser preview |
| `afflom/prism-devrel` | `8af99e96f6bd9f5865721171e582d8df6ad53166` | `MIT OR Apache-2.0` | `CANDIDATE` | Guided Product 7-facet drafts (`uor/template-contract/1`) require explicit human review before PrismPM compilation |
| `afflom/UORust` | `5868afe38012d647be00ad948949b1e384b87211` | `MIT OR Apache-2.0` | `CANDIDATE` | Cargo projection (`model/routes.toml`), typed `UorustError` span refusals; Cargo build never equals Prism verification |
| `afflom/rule30` | `e3be477fded263029479127363f7fb6a3597e7d4` | `MIT` | `REFERENCE ONLY` | Prize Problem 1 (`problem1`) & `aperiodic-compensation` remain open (`untested` / `blocked`); `{propext, Quot.sound}` only |
| `afflom/stitch` | `1607d53dfc5a34324f8102123d166d727cc66634` | `MIT` (package.json/README; root LICENSE missing) | `REFERENCE ONLY` | Untruncated SHA-256 commitments & pure-state hashes adopted; `C1..C6` blockers preserved; P2P/relay excluded |
| `afflom/verdant-aqm` | `14894d5ade9e6d8bb75d6be1efecaf0d27853a8d` | `Apache-2.0` | `CANDIDATE` | Phase 1 quantum engine; flags `AQ-03`..`AQ-16` drift; forbids quantum execution through SurfSense |
| `MODSetter/SurfSense` | `5d9e1294f59d58e8f037072fff5501885380101c` | `Apache-2.0` | `CANDIDATE` | Self-hosted `surfsense_local` v2.4.0 (`http://127.0.0.1:8000`); read-only proxy; ingest/RAG/compiler/release disabled |

---

## 2. Modular Four-Plane Provider Separation & Five-Layer Architecture

Knowledge retrieval and computational execution are strictly separated responsibilities (`src/shared/contracts/foundryProviders.ts`). SurfSense does **not** replace Windmill's orchestration, compiler execution, workflow dispatch, or experiment execution roles:

- **Knowledge Providers (`surfsense-local`)**: Read-only workspaces, documents, document/workbook job-pack inspection (`modules/jobs/router.py`), and egress policy on `http://127.0.0.1:8000` (exact port enforced). Never executes workflows or establishes truth.
- **Execution Providers (`windmill-local`, optional)**: Recovered contract from `c309aba1b7bbeb7993ab3d6596d40c2c7d04dcc3` (`src/shared/adapters/windmillOptionalExecutionAdapter.ts`, `http://127.0.0.1:8080`, exact port enforced). Default `OPTIONAL_UNBOUND` with execution, compiler dispatch, triggers, and release authority disabled.
- **Advisory AI Providers (`lm-studio-local`, `mock-preview-chat`)**: Advisory drafts/explanations only; never mutate authoritative state or verify claims.
- **Verification Authorities (`uor-independent-verifier`)**: Policy evaluation, digest/revision binding, and strict human release governance.

Extensible domain contracts built on these interfaces:
- **Universal Capability Registry (`src/shared/contracts/capabilityRegistry.ts`)** — `uor.foundry.capability-registry.v1`, cataloging all 10 pinned sources, optional `windmill-local`, and migrated Verdant AQM `AQ-01..AQ-23` claims (with all 14 discrepancies preserved).
- **Universal Experiment Protocol (`src/shared/contracts/experimentProtocol.ts`)** — `uor.foundry.experiment-protocol.v1`, with non-destructive negative outcomes and `executionEnabled: false` default.

Layers:
1. **Studio Presentation** (`src/shared/components/`, `src/shared/components/studio/`, `src/shared/components/views/`): Conversational workspace, element-referenced live sandbox preview, simulated build stage inspector, independent verify/release panels, and Advanced Console views (100% offline system font stacks — zero external font CDNs).
2. **Project, Conversation & Durable Local Services** (`src/shared/services/foundryService.ts`, `src/shared/services/durableLocalStore.ts`, `src/shared/services/syncService.ts`): Project creation/templates, conversation threads, approval-gated diffs, undo/redo + named checkpoints, IndexedDB (`uor_foundry_durable_v1`) + `localStorage` (`uor_foundry_console_state_v2`) caching, and allowlisted exports.
3. **AI & Preview Adapters** (`src/shared/adapters/chatProviderAdapter.ts`, `src/shared/adapters/artifactPreviewAdapter.ts`): Abortable chunked streaming (`MockPreviewChatProvider` in `DEMO`; `SurfSenseLocalRagChatProvider` fail-closed contract for `LOCAL`), plus sandboxed previews (`DEMO | DRAFT | BUILT | VERIFIED | UNAVAILABLE`).
4. **Provider-Separated Local Adapters** (`src/shared/adapters/surfsense*.ts` on `:8000`, `src/shared/adapters/windmillOptionalExecutionAdapter.ts` on `:8080`): Loopback-only, exact-port-enforced, server-side-only tokens, `redirect: 'error'`.
5. **Independent Verification & Release Authority** (`src/shared/services/verificationAuthorityService.ts`): Versioned policy enforcement (`VERIFICATION_POLICIES`), evidence authenticity checks, digest/revision binding, and strict human `APPROVED_FOR_RELEASE` (`PRODUCTION_RELEASE`) governance.

See [`docs/WINDMILL_TO_SURFSENSE_MIGRATION_AUDIT.md`](docs/WINDMILL_TO_SURFSENSE_MIGRATION_AUDIT.md) for the complete `c309aba1` → `15acc434` capability matrix and verified upstream SurfSense router contracts (`5d9e1294`).

---

## 3. Offline Persistence, Backups & Air-Gapped Exports

- **Local Workspace State vs Asset Caching**:
  - Workspace state (projects, conversations, previews, checkpoints, durable operations, offline queue, active selection) persists locally in IndexedDB (`uor_foundry_durable_v1`) with `localStorage` (`uor_foundry_console_state_v2`) fallback.
  - Legacy v1/unversioned `localStorage` snapshots migrate automatically to schema v2; malformed or partial JSON snapshots recover safely while retaining valid records.
  - `QuotaExceededError` conditions are detected and surfaced in both Chat autosave status and the Runtime boundary panel without crashing.
  - Note: Static application bundles (`index.html`, JS/CSS assets) are cached only by normal HTTP/Vite build delivery; no experimental Service Worker cache is installed in `DEMO`.
- **Manual Local Backup vs Air-Gapped Transfer Export vs Recovery**:
  - **Local Workspace Backup (`uor.foundry.workspace-backup.v1`)**: Full manual browser recovery JSON (projects, conversations, previews, checkpoints). Kept strictly separate from air-gapped exports.
  - **Sanitized Air-Gapped Export (`uor.foundry.air-gapped-bundle.v2`)**: Deny-by-default allowlisted plaintext metadata only. Automatically strips API credentials, chat bodies, drafts, checkpoints, raw artifacts, local paths, and unknown properties, and normalizes hostile control characters/prototype keys. Explicitly rejected by the local backup restore loader (`UNENCRYPTED_UNSIGNED_METADATA_ONLY`; imports remain disabled).
  - **Queued Local Intents**: Tagged with `idempotencyKey` and `retryRequiresConfirmation: true`. Automatic replay on reconnect is disabled; operators must confirm manual retry checks.

---

## 4. Security & Verification Policies

- **Fail-Closed Verification**: Simulated `PASS` suites, untrusted issuers, duplicate authorities, stale suite versions, missing mandatory policy suites, and SHA-256 digest or source revision mismatches force `NOT VERIFIED` and block release.
- **Unambiguous Release Authorization**: `APPROVED_FOR_TEST_SIMULATION`, `PENDING`, `DEFERRED`, `BLOCKED`, `REJECTED`, and `APPROVED_FOR_QUALIFICATION` never satisfy production release. Production release requires an explicit `APPROVED_FOR_RELEASE` record with `PRODUCTION_RELEASE` scope bound to exact project ID, artifact SHA-256 digest, source revision, policy version, mandatory evidence IDs, timestamp, and authenticated human approver identity.
- **Browser Offline vs Runtime Status**: `navigator.onLine` indicates only browser network status and never equates to SurfSense Local (`http://127.0.0.1:8000`) availability.

---

## 5. SurfSense Local Integration Boundaries

- **Server-Side Proxy (`VITE_AUTHENTICATED_LOCAL_PROXY`)**: Vite dev middleware serves read-only `GET` routes (`/api/surfsense/health`, `/api/surfsense/workspaces`, `/api/surfsense/documents`, `/api/surfsense/jobs`, `/api/surfsense/jobs/:jobId`, `/api/surfsense/egress`) plus strictly non-executing `POST /api/surfsense/intake/validate` (`sideEffectsExecuted: false`, 64 KB limit, field allowlist, forbids script/endpoint/token overrides).
- **Zero Browser Credentials**: `SURFSENSE_API_TOKEN` is read exclusively server-side (`process.env.SURFSENSE_API_TOKEN`) and redacted from diagnostics and logs.
- **Read-Only Default**: Document ingestion, RAG synthesis/chat generation, compiler execution, quantum execution through SurfSense, automated triggers, and release authority all remain **disabled**.

---

## 6. Known Limitations in Browser Preview

- **Direct Download & `.holo` Binary Safety**: Direct `.holo` binary, source archive, `Core-Wasm`, `HOLOVIEW`, and evidence bundle downloads remain strictly disabled unless `fileExistsOnDisk && sha256Verified && artifactState === 'VERIFIED'`. The built-in archive preflight inspector checks `HOLO\x04\0` (v4) and `UORC\x02\x01` (v5) headers (`STRUCTURAL PREFLIGHT PASS` only — never independent verification) and rejects unsupported HOLO versions and legacy JSON disguised as `.holo` (`PP3001`).
- Full-detail engineering and Mac Studio setup documentation lives in [`docs/INTEGRATION_BOUNDARIES.md`](docs/INTEGRATION_BOUNDARIES.md), [`docs/MAC_STUDIO_QUALIFICATION.md`](docs/MAC_STUDIO_QUALIFICATION.md), and [`docs/VERDANT_AQM_PHASE1.md`](docs/VERDANT_AQM_PHASE1.md).
