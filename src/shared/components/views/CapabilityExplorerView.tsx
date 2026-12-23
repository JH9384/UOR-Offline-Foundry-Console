import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Layers, Search, Shield } from 'lucide-react';
import {
  analyzeCapabilityCompatibility,
  buildUniversalCapabilityRegistry,
  type CapabilityMaturityState,
  queryCapabilityRegistry,
} from '../../contracts/capabilityRegistry';
import type { FoundryProviderRole } from '../../contracts/foundryProviders';

const ROLE_OPTIONS: Array<{ id: FoundryProviderRole | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'All Roles' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'execution', label: 'Execution' },
  { id: 'advisory_ai', label: 'Advisory AI' },
  { id: 'verification_authority', label: 'Verification Authority' },
];

const MATURITY_ORDER: readonly CapabilityMaturityState[] = [
  'registered',
  'documented',
  'available',
  'executable',
  'tested',
  'qualified',
  'released',
];

export const CapabilityExplorerView: React.FC = () => {
  const registry = useMemo(() => buildUniversalCapabilityRegistry(), []);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<FoundryProviderRole | 'ALL'>('ALL');
  const [family, setFamily] = useState<string>('ALL');
  const [discrepancyOnly, setDiscrepancyOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(registry[0]?.capabilityId ?? '');

  const families = useMemo(
    () => ['ALL', ...Array.from(new Set(registry.map((c) => c.family)))],
    [registry]
  );

  const filtered = useMemo(
    () =>
      queryCapabilityRegistry(registry, {
        search,
        providerRole: role === 'ALL' ? undefined : role,
        family: family === 'ALL' ? undefined : family,
        discrepancyOnly,
      }),
    [registry, search, role, family, discrepancyOnly]
  );

  const selected = useMemo(
    () => filtered.find((c) => c.capabilityId === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const compatibility = useMemo(
    () =>
      selected ? analyzeCapabilityCompatibility(registry, selected.capabilityId) : null,
    [registry, selected]
  );

  return (
    <div className="space-y-6" data-testid="capability-explorer-view">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100">
            Capability Explorer
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Universal provider-independent capability catalog spanning pinned engines, optional Windmill adapter, and Verdant AQM claims (AQ-01..AQ-23).
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400 tabular-nums">
          {registry.length} registered · {registry.filter((c) => c.discrepancyFlagged).length} flagged discrepancies · 0 released
        </div>
      </div>

      {/* Maturity legend */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono bg-[#0B0F17] border border-slate-800 rounded-md px-3 py-2">
        <span className="text-slate-500 mr-1">LIFECYCLE:</span>
        {MATURITY_ORDER.map((m, idx) => (
          <React.Fragment key={m}>
            <span className={m === 'qualified' || m === 'released' ? 'text-amber-300' : 'text-slate-300'}>
              {m.toUpperCase()}
            </span>
            {idx < MATURITY_ORDER.length - 1 && <span className="text-slate-600">→</span>}
          </React.Fragment>
        ))}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <label className="relative flex items-center md:col-span-2">
          <Search className="w-4 h-4 text-slate-500 absolute left-3" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by ID, repository, contract, or discrepancy..."
            className="w-full pl-9 pr-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-md text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as FoundryProviderRole | 'ALL')}
          aria-label="Filter by provider role"
          className="px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-md text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r.id} value={r.id}>{r.label}</option>
          ))}
        </select>
        <select
          value={family}
          onChange={(e) => setFamily(e.target.value)}
          aria-label="Filter by capability family"
          className="px-3 py-2 bg-[#0B0F17] border border-slate-800 rounded-md text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {families.map((f) => (
            <option key={f} value={f}>{f === 'ALL' ? 'All Families' : f}</option>
          ))}
        </select>
      </div>

      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={discrepancyOnly}
          onChange={(e) => setDiscrepancyOnly(e.target.checked)}
          className="rounded border-slate-700 bg-[#0B0F17]"
        />
        Show flagged discrepancies only
      </label>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#0E131D] border border-slate-800 rounded-lg overflow-hidden">
          <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-800/80">
            {filtered.map((entry) => {
              const isSelected = selected?.capabilityId === entry.capabilityId;
              return (
                <button
                  key={entry.capabilityId}
                  type="button"
                  onClick={() => setSelectedId(entry.capabilityId)}
                  className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                    isSelected ? 'bg-slate-800/80' : 'hover:bg-slate-900/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Layers className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
                      <span className="font-mono text-xs text-blue-300 truncate">
                        {entry.capabilityId}
                      </span>
                    </div>
                    <div className="text-sm text-slate-200 mt-1 truncate">{entry.title}</div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1">
                      role={entry.providerRole} · maturity={entry.maturity.toUpperCase()} · license={entry.licenseSpdx}
                    </div>
                  </div>
                  {entry.discrepancyFlagged && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono bg-amber-500/10 text-amber-300 border border-amber-500/30 rounded shrink-0">
                      <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      DRIFT
                    </span>
                  )}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-6 text-center text-sm text-slate-500">
                No capabilities match the current filters.
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-4 h-fit">
          {selected ? (
            <>
              <div>
                <div className="text-[11px] font-mono text-slate-500 uppercase">Selected Capability</div>
                <div className="font-mono text-sm text-blue-300 mt-1 break-all">{selected.capabilityId}</div>
                <div className="text-sm text-slate-200 mt-1">{selected.title}</div>
              </div>

              <dl className="space-y-2 text-xs border-t border-slate-800 pt-3">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Provider Role</dt>
                  <dd className="font-mono text-slate-200">{selected.providerRole}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Preferred Provider</dt>
                  <dd className="font-mono text-slate-200">{selected.preferredProviderId}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Maturity State</dt>
                  <dd className="font-mono text-slate-200 uppercase">{selected.maturity}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-500">Execution Enabled</dt>
                  <dd className="font-mono text-amber-300">{selected.executionEnabled ? 'true' : 'false (BLOCKED)'}</dd>
                </div>
                {selected.pinnedCommitSha && (
                  <div>
                    <dt className="text-slate-500">Pinned Commit SHA</dt>
                    <dd className="font-mono text-[11px] text-slate-300 break-all mt-0.5">
                      {selected.pinnedCommitSha}
                    </dd>
                  </div>
                )}
              </dl>

              {selected.discrepancyFlagged && selected.discrepancySummary && (
                <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded text-xs text-amber-200">
                  <div className="font-semibold flex items-center gap-1.5 mb-1">
                    <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                    Flagged Discrepancy
                  </div>
                  <p>{selected.discrepancySummary}</p>
                </div>
              )}

              <div className="border-t border-slate-800 pt-3 space-y-1.5">
                <div className="text-[11px] font-mono text-slate-500 uppercase">Dependencies</div>
                {selected.dependencies.length > 0 ? (
                  selected.dependencies.map((d) => (
                    <div key={d} className="font-mono text-xs text-slate-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                      {d}
                    </div>
                  ))
                ) : (
                  <div className="text-xs text-slate-500">None declared</div>
                )}
              </div>

              {compatibility && (
                <div className="p-3 bg-[#0B0F17] border border-slate-800 rounded text-[11px] font-mono text-slate-300 space-y-1">
                  <div className="flex items-center gap-1.5 text-slate-200">
                    <Shield className="w-3.5 h-3.5 text-blue-400" aria-hidden="true" />
                    Governance Checks
                  </div>
                  <div>missingDependencies: {compatibility.missingDependencies.length}</div>
                  <div>canExecuteInBrowser: false</div>
                  <div>qualifiedForRelease: false</div>
                </div>
              )}
            </>
          ) : (
            <div className="text-sm text-slate-500">Select a capability to inspect its metadata.</div>
          )}
        </div>
      </div>
    </div>
  );
};
export default CapabilityExplorerView;
