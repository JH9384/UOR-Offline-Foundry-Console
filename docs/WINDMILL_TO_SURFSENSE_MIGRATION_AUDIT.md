# Windmill → SurfSense Migration Audit & Provider Reconciliation

**Reviewed Baseline Before Migration:** `c309aba1b7bbeb7993ab3d6596d40c2c7d04dcc3`  
**Reviewed Migration Commit:** `15acc4347259a1f24037e46dba5ee8fbdd098a09`  
**Pinned SurfSense Upstream:** `MODSetter/SurfSense` @ `5d9e1294f59d58e8f037072fff5501885380101c` (`surfsense_local` v2.4.0, Apache-2.0)

## 1. Architectural Principle

Knowledge retrieval (`SurfSense`) and computational execution (`Windmill` / local toolchains) are distinct responsibilities. SurfSense does **not** replace Windmill's orchestration, compiler execution, workflow dispatch, or mathematical experiment execution capabilities.

UOR Offline Foundry now enforces four separated provider planes in `src/shared/contracts/foundryProviders.ts`:
1. **Knowledge Providers** (`surfsense-local`) — read-only documents, workspaces, document job-pack inspection, egress policy. Cannot execute workflows or establish truth.
2. **Execution Providers** (`windmill-local`, optional & recovered) — orchestration, CLI/compiler runners, experiment execution. Default `OPTIONAL_UNBOUND`, execution disabled.
3. **Advisory AI Providers** (`lm-studio-local` unbound, `mock-preview-chat` DEMO only) — drafts & explanations. Cannot mutate authoritative state or verify proofs.
4. **Verification Authorities** (`uor-independent-verifier`) — policy, digest, proof & replay evaluation, human release gate.

## 2. Files & Scripts Removed or Altered by the Windmill Migration

| Item at `c309aba1` | Status at `15acc434` | Reconciliation Action |
| --- | --- | --- |
| `src/shared/adapters/windmillAdapter.ts` (13,616 B) | Removed | Contract recovered in `src/shared/adapters/windmillOptionalExecutionAdapter.ts` (`OPTIONAL_UNBOUND`, port `8080`) |
| `src/shared/adapters/windmillCommandRegistry.ts` (18,101 B) | Removed | Replaced by `surfsenseCommandRegistry.ts`; canonical Windmill script names preserved in optional adapter config (`u/admin/worker_smoke_test`, `runtime_health`, `intake_validate`, `job_status`) |
| `src/shared/adapters/windmillExecutionService.ts` (60,866 B) | Removed | Replaced by `surfsenseExecutionService.ts`; execution capability decoupled behind `ExecutionProviderAdapter` |
| `src/shared/adapters/windmillLocalReadOnlyAdapter.ts` (54,786 B) | Removed | Replaced by `surfsenseLocalReadOnlyAdapter.ts` (port `8000` loopback strictly enforced) |
| `src/tests/windmillContracts.vitest.test.ts` | Removed | Replaced by `surfsenseContracts.vitest.test.ts`; modular provider & Windmill recovery tests added in `src/tests/modularFoundryContracts.vitest.test.ts` |
| `scripts/prepare-windmill-app.mjs` (16,949 B) | Removed | Preserved in git history at `c309aba1b7bbeb7993ab3d6596d40c2c7d04dcc3`; not retired without explicit approval |
| `scripts/windmill-local-test.mjs` (26,114 B) | Removed | Preserved in git history at `c309aba1`; `npm run surfsense:test` added for SurfSense loopback checks |
| `uor_foundry.raw_app/` | Removed | Preserved in git history at `c309aba1` |
| `package.json` scripts (`windmill:prepare`, `windmill:validate`, `windmill:test`) | Removed | Documented as unavailable until Mac Studio Windmill binding is explicitly re-authorized |

## 3. Capability Matrix (Lost vs. Retained vs. Reassigned)

| Capability | Windmill (`c309aba1`) | SurfSense (`15acc434`) | Reconciled Ownership |
| --- | --- | --- | --- |
| Read-only workspace/document/egress inspection | Not native | Supported (`modules/workspaces`, `documents`, `egress`) | **Knowledge Provider** (`surfsense-local`) |
| Document/workbook job-pack run inspection | Not native | Supported (`modules/jobs/router.py`) | **Knowledge Provider** (`surfsense-local`) |
| Workflow orchestration (`f/uor_foundry/*`) | Native (disabled in browser) | **Not supported** | **Execution Provider** (`windmill-local`, optional) |
| Compiler / CLI dispatch (`prismpm`, `lexlean`, `hologram`, `uorust`) | Native target (disabled in browser) | **Not supported** | **Execution Provider** (`windmill-local`, optional) |
| Mathematical / quantum experiment execution | Target runtime (disabled) | **Not supported** | **Execution Provider** (disabled pending qualification) |
| Local intake validation (`u/admin/intake_validate`) | Native script (`sideEffectsExecuted: false`) | **No upstream endpoint** (local proxy only) | **Execution Provider** / local non-executing validator |
| Independent proof / digest / release authority | Never delegated | Never delegated | **Verification Authority** (`uor-independent-verifier`) |

## 4. Direct Verification of SurfSense Upstream (`5d9e1294f59d58e8f037072fff5501885380101c`)

Inspected directly from `MODSetter/SurfSense` commit `5d9e1294f59d58e8f037072fff5501885380101c`:
- **Correction:** `surfsense_local/backend/modules/job_runs/router.py` does **not** exist. The real router is `surfsense_local/backend/modules/jobs/router.py`.
- **`GET /health`** (`modules/health/router.py`): Returns `{ status: "ok" }` (no workspace slug or auth check).
- **`GET /workspaces` / `GET /workspaces/{workspace_id}`** (`modules/workspaces/router.py`): Uses **integer** `workspace_id: int` (not string slug directly).
- **`GET /workspaces/{workspace_id}/job-runs` & `/job-runs/{artifact_id}`** (`modules/jobs/router.py`): Returns document/workbook job-pack runs (`JobRunRead`), not arbitrary workflow/compiler runs.
- **`GET /egress`** (`modules/egress/router.py`): Returns `list[DestinationRead]` (`{ destination, host, enabled, last_call_at }`).
- **Authentication:** `surfsense_local/backend/api/main.py` configures `CORSMiddleware` only — there is **no built-in bearer token middleware**. Any `SURFSENSE_API_TOKEN` assumes an external loopback reverse proxy.
- **No upstream `POST /intake/validate` route exists.**
