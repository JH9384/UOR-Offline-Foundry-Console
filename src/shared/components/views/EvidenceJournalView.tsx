import React, { useState } from 'react';
import { CheckCircle2, Download, Plus, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  appendJournalEntry,
  createEvidenceJournal,
  DEFAULT_EVIDENCE_POLICY_VERSION,
  EVIDENCE_PROTOCOL_SCHEMA,
  type EvidenceJournal,
  type EvidenceReceipt,
  type JournalIntegrityResult,
  type ReceiptValidationResult,
  recoverEvidenceJournalFromJson,
  validateEvidenceReceipt,
  verifyEvidenceJournalIntegrity,
} from '../../contracts/evidenceProtocol';

const ZERO_DIGEST = 'a'.repeat(64);
const ALT_DIGEST = 'b'.repeat(64);

function buildSampleReceipt(
  scenario: 'BROWSER_LOCAL' | 'SIMULATION' | 'REVOKED' | 'EXPIRED' | 'WRONG_ROLE' | 'UNKNOWN_PROVIDER'
): EvidenceReceipt {
  const base: EvidenceReceipt = {
    schema: EVIDENCE_PROTOCOL_SCHEMA,
    receiptId: `rcpt-${scenario.toLowerCase()}-${Date.now()}`,
    evidenceClass: scenario === 'SIMULATION' ? 'SIMULATION' : scenario === 'BROWSER_LOCAL' ? 'BROWSER_LOCAL_COMPUTATION' : 'LOCAL_EXECUTION',
    experimentId: 'EXP-ECA-BASELINE-01',
    capabilityId: 'instrument:eca-1d',
    providerId: scenario === 'WRONG_ROLE' ? 'surfsense-local' : scenario === 'UNKNOWN_PROVIDER' ? 'rogue-provider-x' : 'windmill-local',
    providerRole: scenario === 'WRONG_ROLE' ? 'knowledge' : 'execution',
    sourceRevision: 'cb55b0194104041fd135d095d76ac0cbc367f7af',
    inputDigest: ZERO_DIGEST,
    outputDigest: ALT_DIGEST,
    environment: {
      runtimeId: 'browser-sandbox',
      platform: 'web',
      arch: 'wasm',
      offlineMode: true,
      airGapped: true,
    },
    toolchainVersions: { 'uor-eca-ts-ref': '1.0.0' },
    verificationMethod: 'canonical-sha256-check',
    issuerId: 'uor-independent-verifier',
    issuerRole: 'verification_authority',
    auth: {
      mode: scenario === 'SIMULATION' ? 'UNSIGNED_SIMULATION' : 'BROWSER_LOCAL_SHA256',
    },
    policyVersion: DEFAULT_EVIDENCE_POLICY_VERSION,
    replayLineage: {
      replayIndex: 0,
      independentImplementation: false,
      implementationId: 'uor-eca-ts-ref/v1.0.0',
    },
    revocationState: scenario === 'REVOKED' ? 'REVOKED' : 'ACTIVE',
    revokedReason: scenario === 'REVOKED' ? 'Superseded due to source drift' : undefined,
    issuedAt: '2026-12-22T00:00:00.000Z',
    expiresAt: scenario === 'EXPIRED' ? '2020-01-01T00:00:00.000Z' : undefined,
  };
  return base;
}

export const EvidenceJournalView: React.FC = () => {
  const [journal, setJournal] = useState<EvidenceJournal>(() => createEvidenceJournal());
  const [integrity, setIntegrity] = useState<JournalIntegrityResult | null>(null);
  const [lastValidation, setLastValidation] = useState<ReceiptValidationResult | null>(null);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);

  const runScenario = async (
    scenario: 'BROWSER_LOCAL' | 'SIMULATION' | 'REVOKED' | 'EXPIRED' | 'WRONG_ROLE' | 'UNKNOWN_PROVIDER',
    requireExternal: boolean
  ) => {
    const receipt = buildSampleReceipt(scenario);
    const result = await validateEvidenceReceipt(receipt, {
      experimentId: 'EXP-ECA-BASELINE-01',
      capabilityId: 'instrument:eca-1d',
      sourceRevision: 'cb55b0194104041fd135d095d76ac0cbc367f7af',
      policyVersion: DEFAULT_EVIDENCE_POLICY_VERSION,
      requireAuthenticatedExternal: requireExternal,
    });
    setLastValidation(result);
    try {
      const next = await appendJournalEntry(journal, {
        entryId: `entry-${journal.entries.length + 1}-${Date.now()}`,
        eventType: result.valid ? 'RECEIPT_RECORDED' : 'COUNTEREXAMPLE_RECORDED',
        receipt,
        note: `Scenario ${scenario} (requireExternal=${String(requireExternal)})`,
      });
      setJournal(next);
      setIntegrity(await verifyEvidenceJournalIntegrity(next));
      setDiagnostic(null);
    } catch (err) {
      setDiagnostic(err instanceof Error ? err.message : 'Failed to append journal entry.');
    }
  };

  const simulateCorruptionRecovery = async () => {
    const recovered = await recoverEvidenceJournalFromJson('{ "schema": "corrupt", "entries": [1,2,3] }');
    setDiagnostic(recovered.diagnostic);
  };

  const exportJournal = () => {
    const blob = new Blob([JSON.stringify(journal, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'uor-evidence-journal.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6" data-testid="evidence-journal-view">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100">
            Evidence Journal & Receipt Authority
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Hash-chained append-only evidence log enforcing full receipt binding, role authorization, revocation, expiry, and simulation separation.
          </p>
        </div>
        <button
          type="button"
          onClick={exportJournal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-100 rounded border border-slate-700"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          Export Journal JSON
        </button>
      </div>

      {/* Adversarial receipt checks */}
      <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-200">
          Record & Validate Receipts (Adversarial Authority Probes)
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void runScenario('BROWSER_LOCAL', false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-blue-600/20 hover:bg-blue-600/30 text-blue-200 rounded border border-blue-500/40"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Record Browser-Local Receipt
          </button>
          <button
            type="button"
            onClick={() => void runScenario('SIMULATION', true)}
            className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
          >
            Probe Simulation as External Auth
          </button>
          <button
            type="button"
            onClick={() => void runScenario('REVOKED', true)}
            className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
          >
            Probe Revoked Receipt
          </button>
          <button
            type="button"
            onClick={() => void runScenario('EXPIRED', true)}
            className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
          >
            Probe Expired Receipt
          </button>
          <button
            type="button"
            onClick={() => void runScenario('WRONG_ROLE', true)}
            className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
          >
            Probe Knowledge Provider Execution
          </button>
          <button
            type="button"
            onClick={() => void runScenario('UNKNOWN_PROVIDER', true)}
            className="px-3 py-1.5 text-xs bg-red-950/40 hover:bg-red-900/50 text-red-200 rounded border border-red-500/40"
          >
            Probe Unknown Provider
          </button>
          <button
            type="button"
            onClick={() => void simulateCorruptionRecovery()}
            className="px-3 py-1.5 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700"
          >
            Test Corruption Recovery
          </button>
        </div>
      </div>

      {diagnostic && (
        <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded text-xs font-mono text-amber-200">
          {diagnostic}
        </div>
      )}

      {lastValidation && (
        <div
          className={`p-4 rounded-lg border text-xs font-mono space-y-1.5 ${
            lastValidation.valid
              ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
              : 'bg-red-950/30 border-red-500/30 text-red-200'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {lastValidation.valid ? (
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            )}
            valid={String(lastValidation.valid)} · authenticatedExternal={String(lastValidation.authenticatedExternal)} · isSimulationOrBrowserLocal={String(lastValidation.isSimulationOrBrowserLocal)}
          </div>
          {lastValidation.failureCodes.length > 0 && (
            <div>failureCodes: {lastValidation.failureCodes.join(', ')}</div>
          )}
          {lastValidation.reasons.map((reason, idx) => (
            <div key={idx} className="text-[11px] opacity-90">- {reason}</div>
          ))}
        </div>
      )}

      <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-100">
            Append-Only Journal Entries ({journal.entries.length})
          </span>
          {integrity && (
            <span className={`font-mono flex items-center gap-1 ${integrity.valid ? 'text-emerald-300' : 'text-red-300'}`}>
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Chain integrity: {integrity.valid ? 'VERIFIED' : 'BROKEN'}
            </span>
          )}
        </div>
        {journal.entries.length === 0 ? (
          <div className="text-sm text-slate-500 py-4 text-center">
            Journal is empty. Run a receipt probe above to append a hash-chained entry.
          </div>
        ) : (
          <div className="divide-y divide-slate-800 max-h-80 overflow-y-auto">
            {journal.entries.map((e) => (
              <div key={e.entryId} className="py-2.5 text-xs font-mono space-y-0.5">
                <div className="flex justify-between gap-2 text-slate-200">
                  <span>#{e.index} · {e.eventType} · {e.receipt.evidenceClass}</span>
                  <span className="text-slate-500">{e.receipt.providerId}</span>
                </div>
                <div className="text-[10px] text-slate-400 break-all">
                  entryHash: {e.entryHash}
                </div>
                <div className="text-[10px] text-slate-500 break-all">
                  prevHash: {e.previousEntryHash}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
export default EvidenceJournalView;
