import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  FileWarning,
  FlaskConical,
  GitCommit,
  Layers,
  Lock,
  Scale,
  Search,
  ShieldAlert,
} from 'lucide-react';
import {
  evaluateVerdantEvidenceClassTransition,
  refuseVerdantQuantumExecutionThroughSurfSense,
  VERDANT_AQM_BENCHMARK_PLANS,
  VERDANT_AQM_CAPABILITY_INVENTORY,
  VERDANT_AQM_EXPERIMENT_DEFINITIONS,
  VERDANT_AQM_PHASE_ROADMAP,
  VERDANT_AQM_QUALITY_MEASURES,
  VERDANT_AQM_REPO_IDENTITY,
  VERDANT_AQM_SURFSENSE_BOUNDARY,
  VERDANT_AQM_UTQC_LEDGER,
  VERDANT_EVIDENCE_CLASS_DEFINITIONS,
} from '../../data/verdantAqmProgramData';
import {
  VerdantEvidenceClass,
  VerdantSubstrateKind,
  VerdantUtqcHonestyTier,
} from '../../types/foundry';

export type VerdantPersonaView = 'researcher' | 'program-manager';

interface VerdantAqmProgramPanelProps {
  initialView?: VerdantPersonaView;
}

function evidenceBadgeClass(cls: VerdantEvidenceClass): string {
  switch (cls) {
    case 'FORMALLY_VERIFIED':
      return 'border-emerald-500/40 bg-emerald-950/35 text-emerald-300';
    case 'REPRODUCED':
      return 'border-cyan-500/40 bg-cyan-950/35 text-cyan-300';
    case 'TESTED':
      return 'border-sky-500/40 bg-sky-950/35 text-sky-300';
    case 'NOT_VERIFIED':
    default:
      return 'border-amber-500/40 bg-amber-950/35 text-amber-300';
  }
}

function tierBadgeClass(tier: VerdantUtqcHonestyTier): string {
  switch (tier) {
    case 'some-true':
      return 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300';
    case 'build':
      return 'border-sky-500/40 bg-sky-950/30 text-sky-300';
    case 'open':
      return 'border-amber-500/40 bg-amber-950/30 text-amber-300';
  }
}

export const VerdantAqmProgramPanel: React.FC<VerdantAqmProgramPanelProps> = ({
  initialView = 'researcher',
}) => {
  const [activePersona, setActivePersona] = useState<VerdantPersonaView>(initialView);
  const [inconsistencyFilter, setInconsistencyFilter] = useState<'all' | 'flagged' | 'consistent'>(
    'all'
  );
  const [substrateFilter, setSubstrateFilter] = useState<'all' | VerdantSubstrateKind>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Interactive Evidence Non-Promotion Guard state
  const [selectedClaimId, setSelectedClaimId] = useState<string>('AQ-18');
  const [simulatedCurrentClass, setSimulatedCurrentClass] =
    useState<VerdantEvidenceClass>('TESTED');
  const [simulatedTargetClass, setSimulatedTargetClass] =
    useState<VerdantEvidenceClass>('FORMALLY_VERIFIED');
  const [simulatedAutoPromotion, setSimulatedAutoPromotion] = useState<boolean>(true);
  const [surfsenseDispatchProbeMsg, setSurfsenseDispatchProbeMsg] = useState<string | null>(null);

  const flaggedCount = useMemo(
    () => VERDANT_AQM_CAPABILITY_INVENTORY.filter((c) => c.inconsistencyFlagged).length,
    []
  );
  const consistentCount = VERDANT_AQM_CAPABILITY_INVENTORY.length - flaggedCount;

  const filteredClaims = useMemo(() => {
    return VERDANT_AQM_CAPABILITY_INVENTORY.filter((claim) => {
      if (inconsistencyFilter === 'flagged' && !claim.inconsistencyFlagged) return false;
      if (inconsistencyFilter === 'consistent' && claim.inconsistencyFlagged) return false;
      if (substrateFilter !== 'all' && claim.substrate !== substrateFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          claim.id,
          claim.formalLeanTheoremName,
          claim.canonicalModelIdsTomlDescription,
          claim.docsAndConformanceSurfaceDescription,
          claim.inconsistencySeverity ?? '',
          claim.inconsistencySummary ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [inconsistencyFilter, substrateFilter, searchQuery]);

  const selectedClaim =
    VERDANT_AQM_CAPABILITY_INVENTORY.find((c) => c.id === selectedClaimId) ??
    VERDANT_AQM_CAPABILITY_INVENTORY[0];

  const promotionCheck = evaluateVerdantEvidenceClassTransition({
    claimId: selectedClaim.id,
    currentClass: simulatedCurrentClass,
    requestedClass: simulatedTargetClass,
    isAutomaticPromotion: simulatedAutoPromotion,
    utqcHonestyTier: selectedClaim.utqcHonestyTier,
    inconsistencyFlagged: selectedClaim.inconsistencyFlagged,
    hasAuthenticatedLeanKernelReceipt: false,
    hasCleanRoomReplayDigest: false,
    hasHumanQualificationSignoff: false,
  });

  const handleTestSurfSenseQuantumRefusal = () => {
    const refusal = refuseVerdantQuantumExecutionThroughSurfSense({
      operation: 'BackendV2.run / SamplerV2.run',
      substrate: selectedClaim.substrate,
      workspace: VERDANT_AQM_SURFSENSE_BOUNDARY.workspace,
    });
    setSurfsenseDispatchProbeMsg(
      `[${refusal.code}] sideEffectsExecuted: ${String(refusal.sideEffectsExecuted)} — ${refusal.message}`
    );
  };

  return (
    <section
      className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-5"
      data-testid="verdant-aqm-program-panel"
    >
      {/* Top Program Identity & Persona Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 pb-4 border-b border-slate-800">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border border-emerald-500/40 bg-emerald-950/35 text-emerald-300 rounded-sm">
              Phase 1 Program Baseline
            </span>
            <span className="px-2 py-0.5 text-[10px] font-mono border border-slate-700 bg-[#0B0F17] text-slate-300 rounded-sm">
              v{VERDANT_AQM_REPO_IDENTITY.packageVersion} · {VERDANT_AQM_REPO_IDENTITY.licenseSpdx}
            </span>
            <span
              className="px-2 py-0.5 text-[10px] font-mono border border-amber-500/40 bg-amber-950/35 text-amber-300 rounded-sm"
              data-testid="verdant-inconsistency-counter"
            >
              {flaggedCount}/23 AQ IDs Flagged for Upstream Inconsistency
            </span>
          </div>

          <h2 className="font-display font-semibold text-base text-slate-100">
            UOR × Verdant AQM Product Program — Control, Qualification &amp; Governance Plane
          </h2>

          <p className="text-xs text-slate-400 leading-relaxed max-w-4xl">
            {VERDANT_AQM_REPO_IDENTITY.ownershipBoundary} Source pinned to{' '}
            <a
              href={VERDANT_AQM_REPO_IDENTITY.canonicalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-blue-400 hover:underline"
            >
              <span>afflom/verdant-aqm</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>{' '}
            at commit{' '}
            <code
              className="px-1.5 py-0.5 bg-[#0B0F17] border border-slate-800 rounded text-slate-200 font-mono text-[11px]"
              data-testid="verdant-pinned-commit-sha"
            >
              {VERDANT_AQM_REPO_IDENTITY.baselineCommitSha}
            </code>
            .
          </p>
        </div>

        {/* Researcher vs Program Manager View Switcher */}
        <div
          className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded-md shrink-0"
          role="tablist"
          aria-label="Verdant AQM Program Perspective"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePersona === 'researcher'}
            data-testid="verdant-view-researcher-btn"
            onClick={() => setActivePersona('researcher')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded transition-colors ${
              activePersona === 'researcher'
                ? 'bg-blue-600 text-white font-medium'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Researcher View</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePersona === 'program-manager'}
            data-testid="verdant-view-program-manager-btn"
            onClick={() => setActivePersona('program-manager')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded transition-colors ${
              activePersona === 'program-manager'
                ? 'bg-blue-600 text-white font-medium'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Program Manager View</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="p-3.5 bg-[#0B0F17] border border-slate-800 rounded-md">
          <div className="text-[11px] text-slate-400">AQ-01..AQ-23 Claim Inventory</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-display font-semibold tabular-nums text-slate-100">
              23 Claims
            </span>
            <span className="text-[11px] font-mono text-amber-300 tabular-nums">
              {flaggedCount} Flagged · {consistentCount} Aligned
            </span>
          </div>
        </div>

        <div className="p-3.5 bg-[#0B0F17] border border-slate-800 rounded-md">
          <div className="text-[11px] text-slate-400">Explicit Evidence Classes</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-display font-semibold tabular-nums text-slate-100">
              4 Classes
            </span>
            <span className="text-[11px] font-mono text-rose-300">Auto-Promotion: FORBIDDEN</span>
          </div>
        </div>

        <div className="p-3.5 bg-[#0B0F17] border border-slate-800 rounded-md">
          <div className="text-[11px] text-slate-400">Experiments &amp; Benchmark Plans</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-xl font-display font-semibold tabular-nums text-slate-100">
              {VERDANT_AQM_EXPERIMENT_DEFINITIONS.length} Exp / {VERDANT_AQM_BENCHMARK_PLANS.length}{' '}
              Bench
            </span>
            <span className="text-[11px] font-mono text-sky-300">8 Ledger · 10 QM</span>
          </div>
        </div>

        <div className="p-3.5 bg-[#0B0F17] border border-slate-800 rounded-md">
          <div className="text-[11px] text-slate-400">Phase 1 SurfSense Quantum Execution</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span
              className="text-sm font-mono font-semibold text-rose-300"
              data-testid="verdant-surfsense-quantum-status"
            >
              DISABLED (READ-ONLY)
            </span>
            <span className="text-[11px] font-mono text-slate-400">uor-offline-foundry</span>
          </div>
        </div>
      </div>

      {/* Explicit Evidence Classes & Non-Promotion Guard */}
      <div
        className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-4"
        data-testid="verdant-evidence-classes-section"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
            <h3 className="font-display font-semibold text-xs text-slate-100 uppercase tracking-wider">
              Explicit Evidence Classes &amp; Non-Promotion Invariant
            </h3>
          </div>
          <span className="text-[11px] font-mono text-amber-300">
            TESTED / REPRODUCED never auto-promote to FORMALLY_VERIFIED
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
          {VERDANT_EVIDENCE_CLASS_DEFINITIONS.map((def) => (
            <div
              key={def.evidenceClass}
              data-testid={`verdant-evidence-class-card-${def.evidenceClass}`}
              className="p-3 bg-[#111827] border border-slate-800 rounded space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2 py-0.5 text-[10px] font-mono border rounded-sm ${evidenceBadgeClass(
                    def.evidenceClass
                  )}`}
                >
                  {def.evidenceClass}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  Auto-Promote: {def.autoPromotesTo}
                </span>
              </div>
              <div className="text-[11px] font-medium text-slate-200">{def.utqcAlignment}</div>
              <p className="text-[11px] text-slate-400 leading-relaxed">{def.description}</p>
            </div>
          ))}
        </div>

        {/* Interactive Non-Promotion Gate Evaluator */}
        <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs">
          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <span>Inspect Claim:</span>
              <select
                data-testid="verdant-promotion-claim-select"
                value={selectedClaimId}
                onChange={(e) => setSelectedClaimId(e.target.value)}
                className="px-2 py-1 bg-[#111827] border border-slate-700 rounded font-mono text-xs text-slate-100"
              >
                {VERDANT_AQM_CAPABILITY_INVENTORY.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} ({c.utqcHonestyTier}
                    {c.inconsistencyFlagged ? ' · FLAGGED' : ''})
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <span>From:</span>
              <select
                data-testid="verdant-promotion-from-select"
                value={simulatedCurrentClass}
                onChange={(e) =>
                  setSimulatedCurrentClass(e.target.value as VerdantEvidenceClass)
                }
                className="px-2 py-1 bg-[#111827] border border-slate-700 rounded font-mono text-xs text-slate-100"
              >
                <option value="NOT_VERIFIED">NOT_VERIFIED</option>
                <option value="TESTED">TESTED</option>
                <option value="REPRODUCED">REPRODUCED</option>
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-[11px] text-slate-300">
              <span>To:</span>
              <select
                data-testid="verdant-promotion-to-select"
                value={simulatedTargetClass}
                onChange={(e) =>
                  setSimulatedTargetClass(e.target.value as VerdantEvidenceClass)
                }
                className="px-2 py-1 bg-[#111827] border border-slate-700 rounded font-mono text-xs text-slate-100"
              >
                <option value="FORMALLY_VERIFIED">FORMALLY_VERIFIED</option>
                <option value="REPRODUCED">REPRODUCED</option>
                <option value="TESTED">TESTED</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                data-testid="verdant-promotion-auto-checkbox"
                checked={simulatedAutoPromotion}
                onChange={(e) => setSimulatedAutoPromotion(e.target.checked)}
                className="rounded border-slate-700 bg-[#111827]"
              />
              <span>Automatic Promotion Attempt</span>
            </label>
          </div>

          <div
            className="lg:col-span-5 p-2.5 bg-rose-950/25 border border-rose-500/35 rounded text-[11px] font-mono text-rose-200"
            data-testid="verdant-promotion-verdict"
          >
            <div>
              Allowed: <strong>{String(promotionCheck.allowed)}</strong> · Resulting Class:{' '}
              <strong>{promotionCheck.resultingClass}</strong>
              {promotionCheck.refusalCode ? ` (${promotionCheck.refusalCode})` : ''}
            </div>
            <div className="text-slate-300 font-sans mt-0.5">{promotionCheck.reason}</div>
          </div>
        </div>
      </div>

      {activePersona === 'researcher' ? (
        <div className="space-y-5" data-testid="verdant-researcher-view">
          {/* AQ-01..AQ-23 Capability & Claim Inventory with Explicit Inconsistency Flags */}
          <div className="space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-100">
                  AQ-01..AQ-23 Capability &amp; Claim Inventory (Inconsistencies Explicitly Flagged)
                </h3>
                <p className="text-xs text-slate-400">
                  Side-by-side audit of canonical <code className="font-mono">model/ids.toml</code>{' '}
                  (<code className="font-mono">app/src/Features.lex.tex</code>) definitions against{' '}
                  <code className="font-mono">CONFORMANCE.md</code>,{' '}
                  <code className="font-mono">docs/index.md</code>,{' '}
                  <code className="font-mono">model/measures.toml</code>, and{' '}
                  <code className="font-mono">src/aqm/prismKernel.ts</code>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter AQ ID, theorem, substrate..."
                    aria-label="Filter AQ-01..AQ-23 claims"
                    className="pl-8 pr-2.5 py-1 text-xs bg-[#0B0F17] border border-slate-700 rounded text-slate-100 placeholder-slate-500"
                  />
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#0B0F17] border border-slate-800 rounded">
                  {(
                    [
                      { id: 'all', label: `All (${VERDANT_AQM_CAPABILITY_INVENTORY.length})` },
                      { id: 'flagged', label: `Flagged (${flaggedCount})` },
                      { id: 'consistent', label: `Consistent (${consistentCount})` },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      data-testid={`verdant-filter-${btn.id}`}
                      onClick={() => setInconsistencyFilter(btn.id)}
                      className={`px-2 py-1 text-[11px] font-mono rounded transition-colors ${
                        inconsistencyFilter === btn.id
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <select
                  aria-label="Filter by quantum substrate"
                  value={substrateFilter}
                  onChange={(e) =>
                    setSubstrateFilter(e.target.value as 'all' | VerdantSubstrateKind)
                  }
                  className="px-2.5 py-1 text-xs bg-[#0B0F17] border border-slate-700 rounded text-slate-200 font-mono"
                >
                  <option value="all">All Substrates</option>
                  <option value="CyclotomicExact">CyclotomicExact</option>
                  <option value="StabilizerTableau">StabilizerTableau</option>
                  <option value="ExactMps">ExactMps</option>
                  <option value="AtlasHolospace">AtlasHolospace</option>
                  <option value="TopologicalSurfaceCode">TopologicalSurfaceCode</option>
                  <option value="CodedSlmAndCustody">CodedSlmAndCustody</option>
                  <option value="QiskitCompatibilityAndAdvantage">
                    QiskitCompatibilityAndAdvantage
                  </option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-lg bg-[#0B0F17]">
              <table className="w-full text-left border-collapse text-xs" data-testid="verdant-aq-table">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-mono text-slate-400 bg-[#0E1420]">
                    <th className="py-2.5 px-3">ID &amp; Theorem</th>
                    <th className="py-2.5 px-3">Substrate &amp; Tier</th>
                    <th className="py-2.5 px-3">Canonical model/ids.toml (Features.lex.tex)</th>
                    <th className="py-2.5 px-3">
                      Docs / CONFORMANCE.md / measures.toml / prismKernel.ts Surface
                    </th>
                    <th className="py-2.5 px-3">Audit Status &amp; Evidence Class</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredClaims.map((claim) => (
                    <tr
                      key={claim.id}
                      data-testid={`verdant-claim-row-${claim.id}`}
                      className="hover:bg-slate-900/50 align-top"
                    >
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-mono font-semibold text-slate-100">{claim.id}</div>
                        <div className="font-mono text-[10px] text-sky-300 mt-0.5">
                          {claim.formalLeanTheoremName}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap space-y-1">
                        <div className="font-mono text-[11px] text-slate-300">
                          {claim.substrate}
                        </div>
                        <span
                          className={`inline-block px-1.5 py-0.5 text-[10px] font-mono border rounded-sm ${tierBadgeClass(
                            claim.utqcHonestyTier
                          )}`}
                        >
                          tier: {claim.utqcHonestyTier}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-200 leading-relaxed max-w-xs">
                        {claim.canonicalModelIdsTomlDescription}
                      </td>
                      <td className="py-3 px-3 text-slate-300 leading-relaxed max-w-sm space-y-1.5">
                        <div>{claim.docsAndConformanceSurfaceDescription}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          Wasm Vector: {claim.wasmKernelVectorStatus}
                        </div>
                        {claim.inconsistencyFlagged && claim.inconsistencySummary && (
                          <div
                            className="p-2 bg-amber-950/30 border border-amber-500/40 rounded text-[11px] text-amber-200 flex items-start gap-1.5"
                            data-testid={`verdant-inconsistency-flag-${claim.id}`}
                          >
                            <FileWarning
                              className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <div>
                              <span className="font-mono font-semibold">
                                [{claim.inconsistencySeverity}]
                              </span>{' '}
                              {claim.inconsistencySummary}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono border rounded-sm ${evidenceBadgeClass(
                              claim.evidenceClass
                            )}`}
                          >
                            {claim.evidenceClass}
                          </span>
                          {claim.inconsistencyFlagged ? (
                            <span className="px-1.5 py-0.5 text-[10px] font-mono border border-rose-500/40 bg-rose-950/35 text-rose-300 rounded-sm">
                              INCONSISTENCY FLAGGED
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 text-[10px] font-mono border border-emerald-500/30 bg-emerald-950/25 text-emerald-300 rounded-sm">
                              REGISTER ALIGNED
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 leading-snug">
                          {claim.nonPromotionRule}
                        </p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Experiment Definitions & Benchmark Planning Records */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div
              className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-3"
              data-testid="verdant-experiments-section"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-semibold text-xs text-slate-100 uppercase tracking-wider">
                  Experiment Definitions ({VERDANT_AQM_EXPERIMENT_DEFINITIONS.length})
                </h3>
                <span className="text-[11px] font-mono text-slate-400">
                  SurfSense Execution: FALSE
                </span>
              </div>
              <div className="space-y-2.5">
                {VERDANT_AQM_EXPERIMENT_DEFINITIONS.map((exp) => (
                  <div
                    key={exp.id}
                    data-testid={`verdant-experiment-${exp.id}`}
                    className="p-3 bg-[#111827] border border-slate-800 rounded space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-sky-300">
                        {exp.id} · {exp.title}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-mono border rounded-sm ${evidenceBadgeClass(
                          exp.currentEvidenceClass
                        )}`}
                      >
                        {exp.currentEvidenceClass}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">{exp.circuitOrInputSpec}</p>
                    <div className="text-[10px] font-mono text-slate-400">
                      Oracle: {exp.verificationOracle}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-400">
                      <span>Claims: {exp.linkedCapabilityIds.join(', ')}</span>
                      <span>·</span>
                      <span>Measures: {exp.linkedQualityMeasureIds.join(', ')}</span>
                      <span>·</span>
                      <span>Ledger: {exp.linkedLedgerRowIds.join(', ')}</span>
                    </div>
                    <div className="text-[11px] text-amber-200 flex items-start gap-1.5">
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{exp.promotionBlocker}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-3"
              data-testid="verdant-benchmarks-section"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-semibold text-xs text-slate-100 uppercase tracking-wider">
                  Benchmark Planning Records ({VERDANT_AQM_BENCHMARK_PLANS.length})
                </h3>
                <span className="text-[11px] font-mono text-amber-300">
                  HonestyVerdict::RefuseBenchMarkedAsProof
                </span>
              </div>
              <div className="space-y-2.5">
                {VERDANT_AQM_BENCHMARK_PLANS.map((bench) => (
                  <div
                    key={bench.id}
                    data-testid={`verdant-benchmark-${bench.id}`}
                    className="p-3 bg-[#111827] border border-slate-800 rounded space-y-1.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-100">
                        {bench.id} · {bench.title}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono border rounded-sm ${tierBadgeClass(
                            bench.utqcHonestyTier
                          )}`}
                        >
                          tier: {bench.utqcHonestyTier}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono border rounded-sm ${evidenceBadgeClass(
                            bench.evidenceClass
                          )}`}
                        >
                          {bench.evidenceClass}
                        </span>
                      </div>
                    </div>
                    <div className="text-[11px] font-mono text-slate-300">
                      Scale: {bench.targetScale} · Route: {bench.substrateRoute}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Complexity: {bench.complexityClaim} · Target: {bench.pinnedBaselineMetric}
                    </div>
                    <div className="text-[11px] text-amber-200">{bench.honestyGateRule}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* UTQC Row-Honesty Ledger (LEDGER-01..08) & Quality Measures (QM-01..10) */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-2.5">
              <h3 className="font-display font-semibold text-xs text-slate-100 uppercase tracking-wider">
                UTQC Row-Honesty Ledger (model/ledger.toml · LEDGER-01..08)
              </h3>
              <div className="space-y-2 text-xs">
                {VERDANT_AQM_UTQC_LEDGER.map((row) => (
                  <div
                    key={row.id}
                    className="p-2.5 bg-[#111827] border border-slate-800 rounded space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-medium text-slate-200">
                        {row.id} ({row.claimId})
                      </span>
                      <span
                        className={`px-1.5 py-0.5 text-[10px] font-mono border rounded-sm ${tierBadgeClass(
                          row.tier
                        )}`}
                      >
                        {row.tier}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">{row.description}</p>
                    <div className="font-mono text-[10px] text-slate-500 break-all">
                      sha256: {row.pinnedSha256}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-2.5">
              <h3 className="font-display font-semibold text-xs text-slate-100 uppercase tracking-wider">
                ISO/IEC 25010 Quality Measures (model/measures.toml · QM-01..10)
              </h3>
              <div className="space-y-2 text-xs">
                {VERDANT_AQM_QUALITY_MEASURES.map((qm) => (
                  <div
                    key={qm.id}
                    className="p-2.5 bg-[#111827] border border-slate-800 rounded space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-medium text-slate-200">
                        {qm.id} · {qm.characteristic}
                      </span>
                      <span className="font-mono text-[10px] text-sky-300">
                        Claims: {qm.claimIds}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300">
                      {qm.metric} (Target: <span className="font-mono">{qm.target}</span>{' '}
                      {qm.unit})
                    </p>
                    {qm.auditNote && (
                      <p className="text-[11px] text-amber-300 font-mono">{qm.auditNote}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5" data-testid="verdant-program-manager-view">
          {/* Program Roadmap (Phase 1 Active vs Remaining Phases 2-4) */}
          <div className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-3">
            <h3 className="font-display font-semibold text-sm text-slate-100">
              UOR × Verdant AQM Multi-Phase Product Program Roadmap
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {VERDANT_AQM_PHASE_ROADMAP.map((phase) => (
                <div
                  key={phase.phaseId}
                  data-testid={`verdant-roadmap-${phase.phaseId}`}
                  className="p-3.5 bg-[#111827] border border-slate-800 rounded space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-semibold text-slate-100">
                      {phase.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[10px] font-mono border rounded-sm shrink-0 ${
                        phase.status === 'ACTIVE_BASELINE'
                          ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-300'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {phase.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {phase.scopeSummary}
                  </p>
                  <ul className="space-y-1 text-[11px] text-slate-400 list-disc pl-4">
                    {phase.deliverables.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                  <div className="pt-1.5 border-t border-slate-800/80 text-[11px] font-mono text-amber-200">
                    {phase.guardrailNote}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Read-Only API & SurfSense Boundary + Upstream Dependency Pins */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <div
              className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-3 text-xs"
              data-testid="verdant-surfsense-boundary-card"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <h3 className="font-display font-semibold text-xs text-slate-100 uppercase tracking-wider">
                    Phase 1 API &amp; SurfSense Integration Boundary (Initially Read-Only)
                  </h3>
                </div>
                <span className="px-2 py-0.5 text-[10px] font-mono border border-rose-500/40 bg-rose-950/35 text-rose-300 rounded-sm">
                  QUANTUM EXEC: DISABLED
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-[#111827] border border-slate-800 rounded p-3">
                <div>
                  quantumExecutionThroughSurfSense:{' '}
                  <strong className="text-rose-300">
                    {String(
                      VERDANT_AQM_SURFSENSE_BOUNDARY.disabledCapabilities
                        .quantumExecutionThroughSurfSense
                    )}
                  </strong>
                </div>
                <div>
                  compilerDispatchEnabled:{' '}
                  <strong className="text-rose-300">
                    {String(
                      VERDANT_AQM_SURFSENSE_BOUNDARY.disabledCapabilities.compilerDispatchEnabled
                    )}
                  </strong>
                </div>
                <div>
                  workflowExecutionEnabled:{' '}
                  <strong className="text-rose-300">
                    {String(
                      VERDANT_AQM_SURFSENSE_BOUNDARY.disabledCapabilities.workflowExecutionEnabled
                    )}
                  </strong>
                </div>
                <div>
                  documentIngestEnabled:{' '}
                  <strong className="text-rose-300">
                    {String(
                      VERDANT_AQM_SURFSENSE_BOUNDARY.disabledCapabilities.documentIngestEnabled
                    )}
                  </strong>
                </div>
                <div>
                  ragSynthesisEnabled:{' '}
                  <strong className="text-rose-300">
                    {String(
                      VERDANT_AQM_SURFSENSE_BOUNDARY.disabledCapabilities.ragSynthesisEnabled
                    )}
                  </strong>
                </div>
                <div>
                  triggersEnabled:{' '}
                  <strong className="text-rose-300">
                    {String(VERDANT_AQM_SURFSENSE_BOUNDARY.disabledCapabilities.triggersEnabled)}
                  </strong>
                </div>
                <div>
                  releaseAuthorityDelegated:{' '}
                  <strong className="text-rose-300">
                    {String(
                      VERDANT_AQM_SURFSENSE_BOUNDARY.disabledCapabilities.releaseAuthorityDelegated
                    )}
                  </strong>
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-medium text-slate-300">
                  Permitted Phase 1 Read-Only / Non-Executing Routes:
                </div>
                <ul className="space-y-1 text-[11px] font-mono text-slate-400 list-disc pl-4">
                  {VERDANT_AQM_SURFSENSE_BOUNDARY.permittedReadOnlyEndpoints.map((ep) => (
                    <li key={ep}>{ep}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  data-testid="verdant-test-surfsense-refusal-btn"
                  onClick={handleTestSurfSenseQuantumRefusal}
                  className="px-3 py-1.5 text-xs font-mono bg-[#111827] hover:bg-slate-800 border border-slate-700 rounded text-slate-200 transition-colors"
                >
                  Verify Fail-Closed SurfSense Quantum Dispatch Refusal
                </button>
              </div>

              {surfsenseDispatchProbeMsg && (
                <div
                  className="p-2.5 bg-rose-950/30 border border-rose-500/40 rounded text-[11px] font-mono text-rose-200"
                  data-testid="verdant-surfsense-refusal-banner"
                >
                  {surfsenseDispatchProbeMsg}
                </div>
              )}
            </div>

            <div className="p-4 bg-[#0B0F17] border border-slate-800 rounded-lg space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <GitCommit className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                <h3 className="font-display font-semibold text-xs text-slate-100 uppercase tracking-wider">
                  Upstream Dependency Pins &amp; Qualification Blockers
                </h3>
              </div>

              <div className="space-y-2">
                {VERDANT_AQM_REPO_IDENTITY.upstreamReferences.map((up) => (
                  <div
                    key={up.name}
                    className="p-3 bg-[#111827] border border-slate-800 rounded space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-100">{up.name}</span>
                      <span className="font-mono text-[11px] text-sky-300">
                        {up.pinnedCommitSha.slice(0, 12)}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 break-all">
                      SHA: {up.pinnedCommitSha}
                    </div>
                    <p className="text-[11px] text-slate-300">{up.role}</p>
                    {'note' in up && up.note && (
                      <p className="text-[11px] text-amber-200">{up.note}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="p-3 bg-amber-950/20 border border-amber-500/30 rounded space-y-1.5">
                <div className="flex items-center gap-1.5 font-medium text-amber-200">
                  <Lock className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Phase 1 Program Release &amp; Qualification Hold</span>
                </div>
                <ul className="space-y-1 text-[11px] text-slate-300 list-disc pl-4">
                  <li>
                    14 upstream <code className="font-mono">AQ-03..AQ-16</code> ID-description
                    collisions must be reconciled in Phase 2 before any formal qualification gate can
                    pass.
                  </li>
                  <li>
                    <code className="font-mono">LEDGER-01..08</code> placeholder SHA-256 digests in{' '}
                    <code className="font-mono">model/ledger.toml</code> must be replaced with
                    clean-room build commitments.
                  </li>
                  <li>
                    SurfSense credentials (<code className="font-mono">SURFSENSE_API_TOKEN</code>) remain
                    strictly server-side; zero quantum execution, ingest, RAG synthesis, or release authority is enabled.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
