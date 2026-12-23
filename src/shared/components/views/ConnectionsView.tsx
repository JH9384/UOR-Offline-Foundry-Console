import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RefreshCw, Search, ShieldCheck, Unplug } from 'lucide-react';
import {
  LEXLEAN_MCP_HOST_EFFECTS,
  SURFSENSE_DEPLOYMENT_OPTIONS,
  SURFSENSE_TARGET_CONFIG,
} from '../../adapters/surfsenseAdapter';
import {
  classifySurfSenseJobEvidenceStage,
  evaluateSurfSenseReadOnlyConnectivity,
  FailClosedLocalSurfSenseService,
  SurfSenseExecutionService,
} from '../../adapters/surfsenseExecutionService';
import { createBrowserProxySurfSenseTransport } from '../../adapters/surfsenseLocalReadOnlyAdapter';
import {
  SurfSenseConnectionDiagnostic,
  SurfSenseDocumentRecord,
  SurfSenseEgressRule,
  SurfSenseHealthStatus,
  SurfSenseJobRecord,
  SurfSenseWorkspaceSummary,
  SystemConnectionRecord,
} from '../../types/foundry';
import { StatusTag } from '../StatusTag';

interface ConnectionsViewProps {
  connections: SystemConnectionRecord[];
  surfsenseService?: SurfSenseExecutionService;
  onHealthStatusChange?: (health: SurfSenseHealthStatus) => void;
}

const SURFSENSE_READONLY_ROUTES = [
  { id: 'health', route: 'GET /api/surfsense/health', role: 'Proxies SurfSense Local GET /health liveness check' },
  { id: 'workspaces', route: 'GET /api/surfsense/workspaces', role: 'Lists workspace metadata scoped to uor-offline-foundry' },
  { id: 'documents', route: 'GET /api/surfsense/documents', role: 'Lists indexed evidence document metadata (read-only)' },
  { id: 'jobs', route: 'GET /api/surfsense/jobs', role: 'Lists historical SurfSense job runs (no dispatch)' },
  { id: 'job_detail', route: 'GET /api/surfsense/jobs/:jobId', role: 'Authenticated read-only job run status lookup' },
  { id: 'egress', route: 'GET /api/surfsense/egress', role: 'Inspects SurfSense outbound egress allowlist rules' },
  { id: 'intake_validate', route: 'POST /api/surfsense/intake/validate', role: 'Local non-executing intake schema check (sideEffectsExecuted: false)' },
] as const;

export const ConnectionsView: React.FC<ConnectionsViewProps> = ({
  connections,
  surfsenseService,
  onHealthStatusChange,
}) => {
  const [probeMessage, setProbeMessage] = useState<string | null>(null);
  const proxyTransport = useMemo(() => createBrowserProxySurfSenseTransport(), []);
  const defaultLocalService = useMemo(
    () =>
      new FailClosedLocalSurfSenseService(
        'VITE_AUTHENTICATED_LOCAL_PROXY',
        proxyTransport
      ),
    [proxyTransport]
  );
  const localService = surfsenseService ?? defaultLocalService;
  const [healthSnapshot, setHealthSnapshot] = useState<SurfSenseHealthStatus | null>(
    () => localService.getLastVerifiedHealth?.() ?? null
  );
  const [lookupJobId, setLookupJobId] = useState('ss-job-calc-001');
  const [jobLookupResult, setJobLookupResult] = useState<
    | { ok: true; record: SurfSenseJobRecord }
    | { ok: false; diagnostic: SurfSenseConnectionDiagnostic }
    | null
  >(null);
  const [recentJobsResult, setRecentJobsResult] = useState<{
    ok: boolean;
    records: SurfSenseJobRecord[];
    diagnostic?: SurfSenseConnectionDiagnostic;
  } | null>(null);
  const [knowledgeSummary, setKnowledgeSummary] = useState<{
    workspaces: SurfSenseWorkspaceSummary[];
    documents: SurfSenseDocumentRecord[];
    egressRules: SurfSenseEgressRule[];
    error?: string;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const cached = localService.getLastVerifiedHealth?.() ?? null;
    if (cached) {
      setHealthSnapshot(cached);
      onHealthStatusChange?.(cached);
    }
    localService.checkRuntimeHealth().then((health) => {
      if (!cancelled) {
        setHealthSnapshot(health);
        onHealthStatusChange?.(health);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [localService, onHealthStatusChange]);

  const connectivity = useMemo(
    () => evaluateSurfSenseReadOnlyConnectivity(healthSnapshot),
    [healthSnapshot]
  );

  const handleCheckConnection = async (name: string) => {
    const health = await localService.checkRuntimeHealth();
    setHealthSnapshot(health);
    onHealthStatusChange?.(health);
    const evalState = evaluateSurfSenseReadOnlyConnectivity(health);
    if (evalState.isReadOnlyConnected) {
      setProbeMessage(
        `${name}: LOCAL READ-ONLY CONNECTED (${health.workspace} @ ${health.endpoint}) — ${health.diagnosticMessage} [Document ingest: DISABLED · RAG synthesis: DISABLED · Compiler execution: DISABLED · Release authority: RELEASE BLOCKED]`
      );
    } else {
      setProbeMessage(
        `${name}: NOT CONNECTED / ${evalState.availabilityBadge} (${evalState.failureKind}) — ${health.diagnosticMessage}`
      );
    }
  };

  const handleReadOnlyJobLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupJobId.trim()) return;
    const res = await localService.getJobStatusAndResult(lookupJobId.trim());
    setJobLookupResult(res);
  };

  const handleFetchRecentJobRegistry = async () => {
    const history = await localService.listApprovedExecutionHistory();
    setRecentJobsResult(history);
  };

  const handleFetchKnowledgeMetadata = async () => {
    try {
      const [wsRes, docRes, egressRes] = await Promise.all([
        proxyTransport.listWorkspaces?.() ??
          Promise.resolve({ ok: false as const, code: 'NOT_CONNECTED' as const, message: 'Workspace listing unavailable.' }),
        proxyTransport.listDocuments?.(SURFSENSE_TARGET_CONFIG.workspace) ??
          Promise.resolve({ ok: false as const, code: 'NOT_CONNECTED' as const, message: 'Document listing unavailable.' }),
        proxyTransport.getEgressPolicy?.() ??
          Promise.resolve({ ok: false as const, code: 'NOT_CONNECTED' as const, message: 'Egress policy unavailable.' }),
      ]);
      const errMsg = !wsRes.ok
        ? wsRes.message
        : !docRes.ok
          ? docRes.message
          : !egressRes.ok
            ? egressRes.message
            : undefined;
      setKnowledgeSummary({
        workspaces: wsRes.ok ? wsRes.workspaces : [],
        documents: docRes.ok ? docRes.documents : [],
        egressRules: egressRes.ok ? egressRes.rules : [],
        error: errMsg,
      });
    } catch {
      setKnowledgeSummary({
        workspaces: [],
        documents: [],
        egressRules: [],
        error: 'SurfSense Local proxy is unavailable.',
      });
    }
  };

  const recentJobCounts = useMemo(() => {
    const records = recentJobsResult?.records ?? [];
    let running = 0;
    let built = 0;
    let verified = 0;
    for (const job of records) {
      const stage = classifySurfSenseJobEvidenceStage(job);
      if (stage === 'RUNNING') running += 1;
      else if (stage === 'BUILT') built += 1;
      else if (stage === 'VERIFIED') verified += 1;
    }
    return { running, built, verified, total: records.length };
  }, [recentJobsResult]);

  const reconciledConnections = useMemo(() => {
    return connections.map((conn) => {
      if (conn.id === 'conn-surfsense') {
        return {
          ...conn,
          status: connectivity.isReadOnlyConnected
            ? ('LOCAL READ-ONLY CONNECTED' as const)
            : ('NOT CONNECTED' as const),
          authMode: connectivity.isReadOnlyConnected
            ? 'Server-Side Proxy Validated (uor-offline-foundry · Token Never in Browser)'
            : conn.authMode,
          diagnosticNote: connectivity.isReadOnlyConnected
            ? 'Authenticated local read-only health and metadata inspection confirmed. Document ingest, RAG synthesis, compiler execution, and release authority remain disabled.'
            : connectivity.diagnosticMessage,
        };
      }
      return conn;
    });
  }, [connections, connectivity]);

  return (
    <div className="space-y-6">
      <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div
              className="flex flex-wrap items-center gap-2"
              data-testid="connections-header-status"
            >
              <h2 className="font-display font-semibold text-sm text-slate-100">
                System Connections &amp; SurfSense Local Integration
              </h2>
              <StatusTag value={connectivity.primaryBadge} />
              {!connectivity.isReadOnlyConnected &&
                connectivity.availabilityBadge === 'UNAVAILABLE' && (
                  <StatusTag value="UNAVAILABLE" />
                )}
            </div>
            <p
              className="text-xs text-slate-400 leading-relaxed max-w-3xl"
              data-testid="connections-header-summary"
            >
              {connectivity.isReadOnlyConnected ? (
                <>
                  Authenticated local read-only connection confirmed for self-hosted SurfSense Local (
                  <span className="font-mono text-emerald-300">
                    {SURFSENSE_TARGET_CONFIG.baseUrl}
                  </span>
                  , workspace{' '}
                  <span className="font-mono text-emerald-300">
                    {SURFSENSE_TARGET_CONFIG.workspace}
                  </span>
                  ). Document ingest, RAG synthesis, compiler execution, and release authority remain separately gated and disabled.
                </>
              ) : (
                <>
                  Read-only SurfSense Local connectivity fails closed to{' '}
                  <span className="font-mono text-rose-300">NOT CONNECTED</span> /{' '}
                  <span className="font-mono text-rose-300">UNAVAILABLE</span> unless{' '}
                  <span className="font-mono">reachable</span>,{' '}
                  <span className="font-mono">authenticated</span>,{' '}
                  <span className="font-mono">permissionsValidated</span>, and workspace{' '}
                  <span className="font-mono">{SURFSENSE_TARGET_CONFIG.workspace}</span> are all confirmed at{' '}
                  <span className="font-mono">{SURFSENSE_TARGET_CONFIG.baseUrl}</span>.
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            data-testid="check-adapter-status-btn"
            onClick={() => handleCheckConnection('SurfSense Local Probe')}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 border border-slate-700 hover:border-slate-600 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Check Adapter Status</span>
          </button>
        </div>

        {/* Separate Subsystem Status Strip */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5 pt-3 border-t border-slate-800/80 text-xs"
          data-testid="connections-subsystem-status-strip"
        >
          <div
            className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded flex items-center justify-between gap-2"
            data-testid="status-readonly-connectivity"
          >
            <span className="text-slate-400">Read-Only Connectivity</span>
            <StatusTag value={connectivity.readOnlyConnectivityStatus} />
          </div>
          <div
            className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded flex items-center justify-between gap-2"
            data-testid="status-document-ingest"
          >
            <span className="text-slate-400">Document Ingest</span>
            <StatusTag value={connectivity.documentIngestStatus} />
          </div>
          <div
            className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded flex items-center justify-between gap-2"
            data-testid="status-rag-synthesis"
          >
            <span className="text-slate-400">RAG / Synthesis</span>
            <StatusTag value={connectivity.ragSynthesisStatus} />
          </div>
          <div
            className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded flex items-center justify-between gap-2"
            data-testid="status-compiler-execution"
          >
            <span className="text-slate-400">Compiler Execution</span>
            <StatusTag value={connectivity.compilerExecutionStatus} />
          </div>
          <div
            className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded flex items-center justify-between gap-2"
            data-testid="status-release-authority"
          >
            <span className="text-slate-400">Release Authority</span>
            <StatusTag value={connectivity.releaseAuthorityStatus} />
          </div>
        </div>
      </section>

      {probeMessage && (
        <div
          data-testid="connections-probe-banner"
          className={`p-3.5 bg-[#111827] border rounded-md text-xs flex items-center gap-2 ${
            connectivity.isReadOnlyConnected
              ? 'border-emerald-500/35 text-emerald-200'
              : 'border-rose-500/35 text-rose-200'
          }`}
        >
          {connectivity.isReadOnlyConnected ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
          ) : (
            <Unplug className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
          )}
          <span>{probeMessage}</span>
        </div>
      )}

      {/* SurfSense Local Read-Only Inspector */}
      <section
        className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4"
        data-testid="surfsense-readonly-job-inspector"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div>
            <h3 className="font-display font-semibold text-sm text-slate-100">
              SurfSense Local Read-Only Client — Health, Evidence &amp; Job Inspector
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Connects via loopback-only server proxy to <span className="font-mono">MODSetter/SurfSense</span> (<span className="font-mono">surfsense_local</span> v{SURFSENSE_TARGET_CONFIG.version}, {SURFSENSE_TARGET_CONFIG.licenseSpdx}) on workspace <span className="font-mono">uor-offline-foundry</span>.
            </p>
          </div>
          <div className="flex items-center gap-2" data-testid="inspector-health-badges">
            <StatusTag value="PREPARED" />
            <StatusTag value={connectivity.availabilityBadge} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-[#0B0F17] border border-slate-800 rounded space-y-2.5">
            <div className="font-medium text-slate-200">
              Read-Only Server Proxy Routes (`/api/surfsense/*`)
            </div>
            <ul className="space-y-1.5 font-mono text-[11px] text-slate-300">
              {SURFSENSE_READONLY_ROUTES.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-2 border-b border-slate-800/70 pb-1">
                  <span className="text-sky-300 shrink-0">{r.route}</span>
                  <span className="text-slate-400 truncate text-right">{r.role}</span>
                </li>
              ))}
            </ul>
            <div className="pt-1 text-[11px] font-mono text-amber-300">
              contract: {healthSnapshot?.contractStatus ?? 'PREPARED_NOT_CONNECTED'} · dispatchEnabled: {String(healthSnapshot?.dispatchEnabled ?? false)}
            </div>
          </div>

          <div className="p-4 bg-[#0B0F17] border border-slate-800 rounded space-y-3">
            <div className="font-medium text-slate-200">
              Read-Only Job Run Lookup (`uor-offline-foundry`)
            </div>
            <form onSubmit={handleReadOnlyJobLookup} className="flex items-center gap-2">
              <input
                type="text"
                value={lookupJobId}
                onChange={(e) => setLookupJobId(e.target.value)}
                placeholder="Enter SurfSense jobRunId..."
                data-testid="readonly-job-lookup-input"
                className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-[#111827] border border-slate-700 rounded text-slate-100"
              />
              <button
                type="submit"
                data-testid="readonly-job-lookup-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Query Job Status</span>
              </button>
            </form>

            {jobLookupResult && (
              <div
                data-testid="readonly-job-lookup-result"
                className="p-2.5 bg-[#111827] border border-slate-800 rounded text-[11px] font-mono space-y-1 text-slate-300"
              >
                {!jobLookupResult.ok ? (
                  <div>
                    Diagnostic: [{jobLookupResult.diagnostic.code}] {jobLookupResult.diagnostic.message}
                  </div>
                ) : (
                  <div className="text-emerald-300">
                    Job {jobLookupResult.record.jobId}: state={jobLookupResult.record.state} · rev=
                    {jobLookupResult.record.sourceRevision}
                  </div>
                )}
              </div>
            )}

            <div className="pt-2 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-slate-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  Workspaces, Documents &amp; Egress
                </span>
                <button
                  type="button"
                  onClick={handleFetchKnowledgeMetadata}
                  data-testid="fetch-surfsense-metadata-btn"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded whitespace-nowrap"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  <span>Inspect Metadata</span>
                </button>
              </div>
              {knowledgeSummary && (
                <div
                  data-testid="surfsense-metadata-result"
                  className="p-2.5 bg-[#111827] border border-slate-800 rounded text-[11px] font-mono space-y-1 text-slate-300"
                >
                  {knowledgeSummary.error ? (
                    <div className="text-rose-300">{knowledgeSummary.error}</div>
                  ) : (
                    <>
                      <div>Workspaces: {knowledgeSummary.workspaces.length}</div>
                      <div>Indexed Documents: {knowledgeSummary.documents.length}</div>
                      <div>Egress Rules: {knowledgeSummary.egressRules.length}</div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Job Registry Panel */}
        <div
          className="p-4 bg-[#0B0F17] border border-slate-800 rounded space-y-3 text-xs"
          data-testid="recent-job-registry-panel"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div>
              <div className="font-medium text-slate-100">
                Recent Job Registry (`uor-offline-foundry`)
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Retrieves read-only job runs from the local SurfSense Local backend, explicitly distinguishing <span className="font-mono text-blue-300">RUNNING</span>, <span className="font-mono text-amber-300">BUILT</span>, and <span className="font-mono text-emerald-300">VERIFIED</span> states. Completed administrative or ingestion jobs remain <span className="font-mono text-amber-300">BLOCKED</span> and are never promoted to <span className="font-mono">BUILT</span> or <span className="font-mono">VERIFIED</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFetchRecentJobRegistry}
              data-testid="fetch-recent-jobs-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Fetch Recent Jobs</span>
            </button>
          </div>

          <div
            className="grid grid-cols-3 gap-2.5 text-[11px] font-mono"
            data-testid="recent-job-registry-counts"
          >
            <div className="p-2.5 bg-[#111827] border border-slate-800 rounded flex items-center justify-between">
              <span className="text-slate-400">Running</span>
              <span className="text-blue-300 font-semibold" data-testid="recent-jobs-running-count">
                {recentJobCounts.running}
              </span>
            </div>
            <div className="p-2.5 bg-[#111827] border border-slate-800 rounded flex items-center justify-between">
              <span className="text-slate-400">Built</span>
              <span className="text-amber-300 font-semibold" data-testid="recent-jobs-built-count">
                {recentJobCounts.built}
              </span>
            </div>
            <div className="p-2.5 bg-[#111827] border border-slate-800 rounded flex items-center justify-between">
              <span className="text-slate-400">Verified</span>
              <span className="text-emerald-300 font-semibold" data-testid="recent-jobs-verified-count">
                {recentJobCounts.verified}
              </span>
            </div>
          </div>

          {recentJobsResult && (
            <div className="space-y-2" data-testid="recent-job-registry-results">
              {recentJobsResult.diagnostic && (
                <div
                  data-testid="recent-job-registry-diagnostic"
                  className="p-2.5 bg-[#111827] border border-slate-800 rounded text-[11px] font-mono text-slate-300"
                >
                  Diagnostic: [{recentJobsResult.diagnostic.code}] {recentJobsResult.diagnostic.message}
                </div>
              )}

              {recentJobsResult.records.length > 0 && (
                <div className="overflow-x-auto border border-slate-800 rounded">
                  <table className="w-full text-left border-collapse text-[11px] font-mono">
                    <thead>
                      <tr className="border-b border-slate-800 bg-[#111827] text-slate-400">
                        <th className="py-2 px-3">Job ID</th>
                        <th className="py-2 px-3">Pipeline / Path</th>
                        <th className="py-2 px-3">Revision</th>
                        <th className="py-2 px-3">Execution State</th>
                        <th className="py-2 px-3">Evidence Stage</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {recentJobsResult.records.map((job) => {
                        const evidenceStage = classifySurfSenseJobEvidenceStage(job);
                        return (
                          <tr
                            key={job.jobId}
                            data-testid={`recent-job-row-${job.jobId}`}
                            className="hover:bg-slate-900/40"
                          >
                            <td className="py-2 px-3 text-slate-100">{job.jobId}</td>
                            <td className="py-2 px-3 text-sky-300">{job.flowPath}</td>
                            <td className="py-2 px-3 text-slate-400">{job.sourceRevision}</td>
                            <td className="py-2 px-3">
                              <StatusTag value={job.state} />
                            </td>
                            <td className="py-2 px-3">
                              <StatusTag value={evidenceStage} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reconciledConnections.map((conn) => (
          <article
            key={conn.id}
            data-testid={`connection-card-${conn.id}`}
            className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-slate-500">{conn.category}</div>
                  <h3 className="font-display font-semibold text-sm text-slate-100 mt-0.5">
                    {conn.name}
                  </h3>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusTag value={conn.epistemicCondition} />
                  <StatusTag value={conn.status} />
                </div>
              </div>

              <dl className="space-y-1.5 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-slate-500">Target:</dt>
                  <dd className="font-mono text-slate-300 text-right truncate">{conn.targetEndpoint}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-slate-500">Scope:</dt>
                  <dd className="font-mono text-slate-300 text-right truncate">{conn.workspaceOrScope}</dd>
                </div>
              </dl>

              <ul className="space-y-1 font-mono text-[11px] text-slate-400 bg-[#0B0F17] border border-slate-800 rounded p-2.5">
                {conn.capabilities.map((cap, idx) => (
                  <li key={idx} className="truncate">{cap}</li>
                ))}
              </ul>
            </div>

            <div className="pt-2 border-t border-slate-800/80 text-xs text-slate-400 leading-relaxed">
              {conn.diagnosticNote}
            </div>
          </article>
        ))}
      </section>

      {/* SurfSense Deployment Options */}
      <section className="bg-[#111827] border border-slate-800/90 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display font-semibold text-sm text-slate-100">
              Supported SurfSense Deployment Architecture Options
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Grounded in MODSetter/SurfSense (surfsense_local v{SURFSENSE_TARGET_CONFIG.version}, workspace: {SURFSENSE_TARGET_CONFIG.workspace})
            </p>
          </div>
          <StatusTag value="DOCUMENTED" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {SURFSENSE_DEPLOYMENT_OPTIONS.map((opt) => (
            <div key={opt.id} className="p-4 bg-[#0B0F17] border border-slate-800 rounded-md space-y-2 text-xs">
              <div className="font-medium text-slate-100">{opt.label}</div>
              <p className="text-slate-400 leading-relaxed">
                <strong className="text-slate-300 font-medium">Auth Boundary:</strong> {opt.authBoundary}
              </p>
              <p className="text-slate-400 leading-relaxed">
                <strong className="text-slate-300 font-medium">Transport:</strong> {opt.frontendTransport}
              </p>
              <div className="pt-1 font-mono text-[11px] text-blue-400 truncate">
                {opt.documentationRefs.join(' · ')}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Documented lexlean-mcp Host Effects Contract */}
      <section className="bg-[#111827] border border-slate-800/90 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="font-display font-semibold text-sm text-slate-100">
              Documented LexLean MCP Host Effects Contract
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Read directly from UOR-Foundation/lexlean-mcp/EFFECTS.md (E1..E10)
            </p>
          </div>
          <StatusTag value="DOCUMENTED" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="py-2.5 px-5">Effect</th>
                <th className="py-2.5 px-4">Wire Name</th>
                <th className="py-2.5 px-4">Tag</th>
                <th className="py-2.5 px-5">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {LEXLEAN_MCP_HOST_EFFECTS.map((eff) => (
                <tr key={eff.effectId} className="hover:bg-slate-900/40">
                  <td className="py-2 px-5 font-mono text-slate-200">{eff.effectId}</td>
                  <td className="py-2 px-4 font-mono text-blue-300">{eff.wireName}</td>
                  <td className="py-2 px-4 font-mono text-slate-400 tabular-nums">{eff.tag}</td>
                  <td className="py-2 px-5 text-slate-300">{eff.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
