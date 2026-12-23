import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, GitMerge, Lock } from 'lucide-react';
import {
  COMPOSITION_PLAN_SCHEMA,
  type CompositionPlan,
  evaluateCompositionPlan,
  REGISTERED_COMPOSABLE_INSTRUMENTS,
} from '../../contracts/compositionContracts';

const PRESET_PLANS: Array<{ id: string; label: string; plan: CompositionPlan }> = [
  {
    id: 'valid-eca-pipeline',
    label: 'Valid: ECA → Dynamics & Manifest',
    plan: {
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'plan-valid-eca',
      title: 'ECA Baseline → Dynamics Extractor + SHA-256 Manifest',
      instrumentIds: ['inst:eca-ts-ref', 'inst:dynamics-extractor', 'inst:evidence-manifest'],
      edges: [
        {
          edgeId: 'e1',
          fromInstrumentId: 'inst:eca-ts-ref',
          fromPortId: 'history',
          toInstrumentId: 'inst:dynamics-extractor',
          toPortId: 'history-in',
        },
        {
          edgeId: 'e2',
          fromInstrumentId: 'inst:eca-ts-ref',
          fromPortId: 'history',
          toInstrumentId: 'inst:evidence-manifest',
          toPortId: 'state-in',
        },
      ],
      budget: {
        maxCellBudget: 16384,
        maxStages: 5,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION',
      },
      planningOnly: true,
      executionEnabled: false,
    },
  },
  {
    id: 'invalid-knowledge-to-exec',
    label: 'Invalid: SurfSense Knowledge → ECA Execution',
    plan: {
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'plan-invalid-knowledge',
      title: 'Rejected: Knowledge Citation wired into Execution Input',
      instrumentIds: ['inst:surfsense-citations', 'inst:eca-ts-ref'],
      edges: [
        {
          edgeId: 'e-bad-1',
          fromInstrumentId: 'inst:surfsense-citations',
          fromPortId: 'doc-out',
          toInstrumentId: 'inst:eca-ts-ref',
          toPortId: 'ca-spec',
        },
      ],
      budget: {
        maxCellBudget: 16384,
        maxStages: 4,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION',
      },
      planningOnly: true,
      executionEnabled: false,
    },
  },
  {
    id: 'invalid-invariant-and-budget',
    label: 'Invalid: Dropped Invariant + Tight Budget + Missing Dep',
    plan: {
      schema: COMPOSITION_PLAN_SCHEMA,
      planId: 'plan-invalid-constraints',
      title: 'Rejected: Conservation Checker without conserved invariant & Lean ceiling exceeded',
      instrumentIds: ['inst:eca-ts-ref', 'inst:conservation-checker', 'inst:lean-proof-audit'],
      edges: [
        {
          edgeId: 'e-inv',
          fromInstrumentId: 'inst:eca-ts-ref',
          fromPortId: 'history',
          toInstrumentId: 'inst:conservation-checker',
          toPortId: 'history-in',
        },
      ],
      budget: {
        maxCellBudget: 10000,
        maxStages: 4,
        maxAllowedEvidenceTier: 'BROWSER_LOCAL_COMPUTATION',
      },
      planningOnly: true,
      executionEnabled: false,
    },
  },
];

export const CompositionPlannerView: React.FC = () => {
  const [selectedPresetId, setSelectedPresetId] = useState(PRESET_PLANS[0].id);

  const activePreset = PRESET_PLANS.find((p) => p.id === selectedPresetId) ?? PRESET_PLANS[0];
  const evaluation = useMemo(
    () => evaluateCompositionPlan(activePreset.plan),
    [activePreset]
  );

  return (
    <div className="space-y-6" data-testid="composition-planner-view">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100">
            Composition Planner (Planning-Only)
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Validates domain compatibility, invariant preservation, dependency closure, resource budgets, and evidence ceilings with explicit obstruction witnesses.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          PLANNING ONLY · NO EXECUTION
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESET_PLANS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => setSelectedPresetId(preset.id)}
            className={`px-3 py-1.5 text-xs rounded border transition-colors ${
              selectedPresetId === preset.id
                ? 'bg-slate-800 border-blue-500/50 text-white'
                : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <div
            className={`p-4 rounded-lg border text-xs space-y-2 ${
              evaluation.valid
                ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                : 'bg-red-950/30 border-red-500/30 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              {evaluation.valid ? (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              )}
              {evaluation.valid
                ? 'Composition Plan Admissible (Planning-Only)'
                : `Rejected with ${evaluation.obstructions.length} Obstruction Witness(es)`}
            </div>
            <div className="font-mono">
              budget: {evaluation.totalEstimatedCellBudget} / {activePreset.plan.budget.maxCellBudget} cells · evidence ceiling: {activePreset.plan.budget.maxAllowedEvidenceTier}
            </div>
            {evaluation.valid && (
              <div className="font-mono">
                topologicalOrder: {evaluation.topologicalOrder.join(' → ')}
              </div>
            )}
          </div>

          {evaluation.obstructions.length > 0 && (
            <div className="bg-[#0E131D] border border-slate-800 rounded-lg divide-y divide-slate-800">
              {evaluation.obstructions.map((obs, idx) => (
                <div key={idx} className="p-3.5 text-xs space-y-1">
                  <div className="font-mono text-red-300 font-semibold">
                    {obs.witnessCode}
                    {obs.edgeId ? ` · edge=${obs.edgeId}` : ''}
                    {obs.instrumentId ? ` · instrument=${obs.instrumentId}` : ''}
                  </div>
                  <div className="text-slate-300">{obs.detail}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 h-fit">
          <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
            <GitMerge className="w-4 h-4 text-blue-400" aria-hidden="true" />
            Registered Composable Instruments
          </div>
          <div className="space-y-2 text-[11px]">
            {REGISTERED_COMPOSABLE_INSTRUMENTS.map((inst) => (
              <div key={inst.instrumentId} className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded space-y-0.5">
                <div className="font-mono text-blue-300">{inst.instrumentId}</div>
                <div className="text-slate-300">{inst.label}</div>
                <div className="font-mono text-slate-500">
                  role={inst.providerRole} · tier={inst.requiredEvidenceClass} · budget={inst.estimatedCellBudget}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
export default CompositionPlannerView;
