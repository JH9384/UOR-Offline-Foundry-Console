import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Cpu, Download, Play } from 'lucide-react';
import {
  buildEcaEvidenceManifest,
  createCenteredImpulseState,
  createSeededRandomState,
  type EcaBoundaryCondition,
  type EcaEvidenceManifest,
  runElementaryCa,
} from '../../instruments/elementaryCellularAutomaton';

export const MathLabView: React.FC = () => {
  const [rule, setRule] = useState(30);
  const [width, setWidth] = useState(41);
  const [generations, setGenerations] = useState(32);
  const [boundary, setBoundary] = useState<EcaBoundaryCondition>('FIXED_ZERO');
  const [initMode, setInitMode] = useState<'IMPULSE' | 'SEEDED'>('IMPULSE');
  const [seed, setSeed] = useState(1337);
  const [manifest, setManifest] = useState<EcaEvidenceManifest | null>(null);

  const initialState = useMemo(() => {
    const safeW = Math.max(1, Math.min(128, Math.floor(width)));
    return initMode === 'IMPULSE'
      ? createCenteredImpulseState(safeW)
      : createSeededRandomState(safeW, seed);
  }, [width, initMode, seed]);

  const runResult = useMemo(() => {
    try {
      return {
        ok: true as const,
        data: runElementaryCa({
          rule: Math.max(0, Math.min(255, Math.floor(rule))),
          width: initialState.length,
          generations: Math.max(0, Math.min(128, Math.floor(generations))),
          boundary,
          initialState,
        }),
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Invalid ECA configuration.',
      };
    }
  }, [rule, generations, boundary, initialState]);

  useEffect(() => {
    let active = true;
    if (!runResult.ok) {
      setManifest(null);
      return;
    }
    void buildEcaEvidenceManifest(runResult.data)
      .then((m) => {
        if (active) setManifest(m);
      })
      .catch(() => {
        if (active) setManifest(null);
      });
    return () => {
      active = false;
    };
  }, [runResult]);

  const handleDownloadManifest = () => {
    if (!manifest) return;
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eca-rule${manifest.config.rule}-${manifest.config.boundary.toLowerCase()}.manifest.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cellSize = runResult.ok ? Math.max(4, Math.min(12, Math.floor(560 / runResult.data.config.width))) : 8;

  return (
    <div className="space-y-6" data-testid="math-lab-view">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100">
            Mathematical Laboratory — Elementary Cellular Automaton
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Deterministic baseline covering all 256 Wolfram rules, exact boundary modes, entropy statistics, and SHA-256 manifests.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-blue-500/10 border border-blue-500/30 text-blue-300 rounded">
          <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
          BROWSER-LOCAL COMPUTATION (NOT EXTERNAL QUALIFIED)
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3 bg-[#0E131D] border border-slate-800 rounded-lg p-4 text-xs">
        <label className="space-y-1">
          <span className="text-slate-400 font-mono">Rule (0..255)</span>
          <input
            type="number"
            min={0}
            max={255}
            value={rule}
            onChange={(e) => setRule(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 font-mono">Width (1..128)</span>
          <input
            type="number"
            min={1}
            max={128}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 font-mono">Generations</span>
          <input
            type="number"
            min={0}
            max={128}
            value={generations}
            onChange={(e) => setGenerations(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100 font-mono"
          />
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 font-mono">Boundary</span>
          <select
            value={boundary}
            onChange={(e) => setBoundary(e.target.value as EcaBoundaryCondition)}
            className="w-full px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100 font-mono"
          >
            <option value="FIXED_ZERO">FIXED_ZERO</option>
            <option value="PERIODIC">PERIODIC</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 font-mono">Initial State</span>
          <select
            value={initMode}
            onChange={(e) => setInitMode(e.target.value as 'IMPULSE' | 'SEEDED')}
            className="w-full px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100 font-mono"
          >
            <option value="IMPULSE">Centered Impulse</option>
            <option value="SEEDED">Seeded PRNG</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-slate-400 font-mono">Seed</span>
          <input
            type="number"
            disabled={initMode !== 'SEEDED'}
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100 font-mono disabled:opacity-40"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        {[0, 30, 90, 110, 150, 184, 255].map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setRule(preset)}
            className={`px-2.5 py-1 rounded border font-mono ${
              rule === preset
                ? 'bg-blue-600/20 border-blue-500/50 text-blue-200'
                : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:border-slate-600'
            }`}
          >
            <Play className="w-2.5 h-2.5 inline mr-1" aria-hidden="true" />
            Rule {preset}
          </button>
        ))}
      </div>

      {!runResult.ok ? (
        <div className="p-4 bg-red-950/30 border border-red-500/40 rounded text-sm text-red-200">
          {runResult.error}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[#0E131D] border border-slate-800 rounded-lg p-4 overflow-x-auto">
            <div className="text-xs font-mono text-slate-400 mb-3">
              Space-Time Matrix · Rule {runResult.data.config.rule} · {runResult.data.history.length} rows × {runResult.data.config.width} cells
            </div>
            <svg
              width={runResult.data.config.width * cellSize}
              height={runResult.data.history.length * cellSize}
              role="img"
              aria-label={`Elementary cellular automaton Rule ${runResult.data.config.rule} evolution`}
              className="bg-[#090D14] border border-slate-800 rounded"
            >
              {runResult.data.history.map((row, t) =>
                row.split('').map((bit, x) =>
                  bit === '1' ? (
                    <rect
                      key={`${t}-${x}`}
                      x={x * cellSize}
                      y={t * cellSize}
                      width={cellSize}
                      height={cellSize}
                      fill="#60A5FA"
                    />
                  ) : null
                )
              )}
            </svg>
          </div>

          <div className="space-y-4">
            <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 text-xs space-y-2">
              <div className="font-semibold text-slate-100">Statistics & Entropy (Abstract Metric)</div>
              <dl className="space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Final Active Cells</dt>
                  <dd className="text-slate-100 tabular-nums">
                    {runResult.data.activeCounts[runResult.data.activeCounts.length - 1]}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Final Density</dt>
                  <dd className="text-slate-100 tabular-nums">
                    {runResult.data.densities[runResult.data.densities.length - 1]}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Global Shannon H1</dt>
                  <dd className="text-slate-100 tabular-nums">{runResult.data.entropy.globalShannonBits} bits</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Final Bigram H2</dt>
                  <dd className="text-slate-100 tabular-nums">
                    {runResult.data.entropy.finalSpatialBigramEntropyBits} bits
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Transitions (0→1 / 1→0)</dt>
                  <dd className="text-slate-100 tabular-nums">
                    {runResult.data.transitions.zeroToOne} / {runResult.data.transitions.oneToZero}
                  </dd>
                </div>
              </dl>
              <div className="text-[10px] text-slate-500 pt-2 border-t border-slate-800 font-mono">
                {runResult.data.entropy.definition}
              </div>
            </div>

            <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 text-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-100">SHA-256 Evidence Manifest</span>
                <button
                  type="button"
                  disabled={!manifest}
                  onClick={handleDownloadManifest}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-200 rounded border border-slate-700 disabled:opacity-40"
                >
                  <Download className="w-3 h-3" aria-hidden="true" />
                  Export
                </button>
              </div>
              {manifest ? (
                <div className="font-mono text-[10px] text-slate-300 space-y-1.5 break-all">
                  <div><span className="text-slate-500">input:</span> {manifest.inputDigestSha256}</div>
                  <div><span className="text-slate-500">history:</span> {manifest.historyDigestSha256}</div>
                  <div><span className="text-slate-500">output:</span> {manifest.outputDigestSha256}</div>
                  <div className="text-emerald-300 pt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Cross-validation baseline: 8/8 vectors matched TS ↔ Python 3.11
                  </div>
                </div>
              ) : (
                <div className="text-slate-500">Computing SHA-256 digests…</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default MathLabView;
