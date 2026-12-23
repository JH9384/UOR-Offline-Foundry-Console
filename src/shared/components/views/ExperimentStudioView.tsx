import React, { useMemo, useState } from 'react';
import { FlaskConical, Lock, ShieldAlert } from 'lucide-react';
import {
  buildDemoExperimentFixtures,
  evaluateExperimentTransition,
  type ExperimentLifecycleState,
  type ExperimentTransitionDecision,
} from '../../contracts/experimentProtocol';

export const ExperimentStudioView: React.FC = () => {
  const [records, setRecords] = useState(() =>
    buildDemoExperimentFixtures().map((r) => ({ ...r }))
  );
  const [selectedId, setSelectedId] = useState(records[0]?.experimentId ?? '');
  const [lastDecision, setLastDecision] = useState<ExperimentTransitionDecision | null>(null);

  const selected = useMemo(
    () => records.find((r) => r.experimentId === selectedId) ?? records[0],
    [records, selectedId]
  );

  const attemptTransition = (targetState: ExperimentLifecycleState, spoofBooleans = false) => {
    if (!selected) return;
    const decision = evaluateExperimentTransition({
      record: selected,
      targetState,
      executionProviderQualified: spoofBooleans,
      hasIndependentVerificationReceipt: spoofBooleans,
      hasCleanRoomReplayReceipt: spoofBooleans,
      reason: `Operator studio probe (${targetState})`,
    });
    setLastDecision(decision);
    if (decision.allowed) {
      setRecords((prev) =>
        prev.map((r) =>
          r.experimentId === selected.experimentId ? { ...r, state: decision.resultingState } : r
        )
      );
    }
  };

  return (
    <div className="space-y-6" data-testid="experiment-studio-view">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100">
            Experiment Studio
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Provider-independent lifecycle planning. Boolean shortcuts cannot authorize execution, reproduction, or qualification without validated receipts.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-amber-500/10 border border-amber-500/30 text-amber-300 rounded">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          EXECUTION DISABLED · DEMO FIXTURES
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-[#0E131D] border border-slate-800 rounded-lg divide-y divide-slate-800/80 h-fit">
          {records.map((rec) => (
            <button
              key={rec.experimentId}
              type="button"
              onClick={() => {
                setSelectedId(rec.experimentId);
                setLastDecision(null);
              }}
              className={`w-full text-left px-4 py-3 transition-colors ${
                rec.experimentId === selected?.experimentId ? 'bg-slate-800/80' : 'hover:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-blue-300">{rec.experimentId}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded border ${
                    rec.state === 'BLOCKED'
                      ? 'bg-red-500/10 border-red-500/30 text-red-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {rec.state}
                </span>
              </div>
              <div className="text-xs text-slate-300 mt-1 line-clamp-2">{rec.title}</div>
            </button>
          ))}
        </div>

        {selected && (
          <div className="lg:col-span-2 bg-[#0E131D] border border-slate-800 rounded-lg p-5 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs text-blue-300">
                  <FlaskConical className="w-4 h-4" aria-hidden="true" />
                  {selected.experimentId}
                </div>
                <h3 className="text-base font-semibold text-slate-100 mt-1">{selected.title}</h3>
                <p className="text-xs font-mono text-slate-400 mt-1 break-all">
                  {selected.sourceRevision}
                </p>
              </div>
              <span className="font-mono text-xs px-2 py-1 bg-[#0B0F17] border border-slate-700 rounded text-slate-200 shrink-0">
                {selected.state}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-[#0B0F17] border border-slate-800 rounded space-y-1">
                <div className="text-slate-500 font-mono uppercase text-[10px]">Provider Bindings</div>
                <div className="font-mono text-slate-200">execution: {selected.executionProviderId}</div>
                <div className="font-mono text-slate-200">knowledge: {selected.knowledgeProviderIds.join(', ')}</div>
                <div className="font-mono text-slate-200">verifier: {selected.verificationAuthorityId}</div>
              </div>
              <div className="p-3 bg-[#0B0F17] border border-slate-800 rounded space-y-1">
                <div className="text-slate-500 font-mono uppercase text-[10px]">Verification Oracle</div>
                <div className="text-slate-300 font-mono break-words">{selected.oracleSpec}</div>
              </div>
            </div>

            {selected.blockerReason && (
              <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded text-xs text-amber-200">
                <span className="font-semibold">Blocker: </span>
                {selected.blockerReason}
              </div>
            )}

            <div className="border-t border-slate-800 pt-4 space-y-3">
              <div className="text-xs font-semibold text-slate-200">
                Test Lifecycle Gate Transitions
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => attemptTransition('ADMISSIBILITY_CHECKED')}
                  className="px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-100 rounded border border-slate-700"
                >
                  Check Admissibility
                </button>
                <button
                  type="button"
                  onClick={() => attemptTransition('BLOCKED')}
                  className="px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-amber-200 rounded border border-slate-700"
                >
                  Record BLOCKED (Non-Destructive)
                </button>
                <button
                  type="button"
                  onClick={() => attemptTransition('EXECUTED', true)}
                  className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
                >
                  Attempt EXECUTED (Expect Block)
                </button>
                <button
                  type="button"
                  onClick={() => attemptTransition('REPRODUCED', true)}
                  className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
                >
                  Attempt REPRODUCED (Boolean Only)
                </button>
                <button
                  type="button"
                  onClick={() => attemptTransition('QUALIFIED', true)}
                  className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
                >
                  Attempt QUALIFIED (Demo Fixture)
                </button>
              </div>
            </div>

            {lastDecision && (
              <div
                className={`p-3 rounded border text-xs font-mono space-y-1 ${
                  lastDecision.allowed
                    ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                    : 'bg-red-950/30 border-red-500/30 text-red-200'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                  {lastDecision.allowed ? 'ALLOWED' : `REFUSED (${lastDecision.refusalCode})`}
                </div>
                <div>{lastDecision.reason}</div>
                <div>preservedEvidenceCount: {lastDecision.preservedEvidenceCount}</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
export default ExperimentStudioView;
