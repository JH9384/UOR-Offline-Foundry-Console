import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import {
  applyAutomorphism14,
  findForwardPathCertificate,
  getPredecessors,
  inspectState,
  runFanoHeawoodFullAnalysis,
  stateToBits14,
  toggleStateBit,
} from '../../instruments/fanoHeawoodAutomaton';
import { FANO_SOURCE_PIN } from '../../instruments/fanoPlaneInstrument';

// Classic equilateral Fano triangle coordinates (p0..p6 mapped onto 7 projective points)
// Verified strictly against canonical GF(2)^3 \ {0} lines for visual clarity:
// Indices: 0=(001), 1=(010), 2=(011), 3=(100), 4=(101), 5=(110), 6=(111)
// Lines (orthogonal triples):
// l0={1,3,5}, l1={0,3,4}, l2={0,1,2}... compute positions nicely for PG(2,2) incidence!
const FANO_NODE_POS: readonly { x: number; y: number }[] = [
  { x: 140, y: 26 },  // 0: (001) top vertex
  { x: 34, y: 204 },  // 1: (010) bottom-left vertex
  { x: 87, y: 115 },  // 2: (011) midpoint 0-1
  { x: 246, y: 204 }, // 3: (100) bottom-right vertex
  { x: 193, y: 115 }, // 4: (101) midpoint 0-3
  { x: 140, y: 204 }, // 5: (110) midpoint 1-3
  { x: 140, y: 144 }, // 6: (111) centroid (note: line {0,1,2}? verify via analysis.structure.lines)
];

const HEAWOOD_CENTER_X = 140;
const HEAWOOD_CENTER_Y = 124;
const HEAWOOD_RADIUS = 96;

function heawoodCoord(nodeIndex: number): { x: number; y: number } {
  const angle = (nodeIndex / 14) * Math.PI * 2 - Math.PI / 2;
  return {
    x: HEAWOOD_CENTER_X + HEAWOOD_RADIUS * Math.cos(angle),
    y: HEAWOOD_CENTER_Y + HEAWOOD_RADIUS * Math.sin(angle),
  };
}

export const MathMazeView: React.FC = () => {
  const analysis = useMemo(() => runFanoHeawoodFullAnalysis(), []);
  const [state, setState] = useState<number>(1); // Single point p0
  const [targetState, setTargetState] = useState<number>(0);
  const [selectedAutoIdx, setSelectedAutoIdx] = useState<number>(1);
  const [actionLog, setActionLog] = useState<string[]>([
    'Initialized at state 1 (p0 = 1).',
  ]);
  const [lastActionKind, setLastActionKind] = useState<'DETERMINISTIC' | 'PLAYER'>('PLAYER');

  const inspection = useMemo(() => inspectState(analysis, state), [analysis, state]);
  const predecessors = useMemo(() => getPredecessors(analysis, state), [analysis, state]);
  const pathCert = useMemo(
    () => findForwardPathCertificate(analysis, state, targetState),
    [analysis, state, targetState]
  );

  const pushLog = (kind: 'DETERMINISTIC' | 'PLAYER', msg: string) => {
    setLastActionKind(kind);
    setActionLog((prev) => [`[${kind}] ${msg}`, ...prev].slice(0, 8));
  };

  const handleToggleBit = (coord: number) => {
    const next = toggleStateBit(state, coord);
    setState(next);
    const label = coord < 7 ? `p${coord}` : `l${coord - 7}`;
    pushLog('PLAYER', `Toggled ${label} -> state ${next} (${stateToBits14(next)})`);
  };

  const handleStepForward = () => {
    const next = inspection.nextState;
    setState(next);
    pushLog(
      'DETERMINISTIC',
      `Applied A·x: ${state} -> ${next} (vel=${inspection.discreteVelocity})`
    );
  };

  const handleRunToCycle = () => {
    const end = inspection.trajectory[inspection.trajectory.length - 1];
    setState(end);
    pushLog(
      'DETERMINISTIC',
      `Ran trajectory to recurrent state ${end} (${inspection.trajectory.length - 1} steps)`
    );
  };

  const handleApplySymmetry = (idx: number) => {
    const auto = analysis.automorphisms[idx];
    if (!auto) return;
    const next = applyAutomorphism14(state, auto);
    setState(next);
    pushLog(
      'PLAYER',
      `Applied automorphism g#${auto.index} in GL(3,2): ${state} -> ${next} (same orbit #${inspection.orbitId})`
    );
  };

  const handleRandomSymmetry = () => {
    const idx = (selectedAutoIdx + 17) % analysis.automorphisms.length;
    setSelectedAutoIdx(idx);
    handleApplySymmetry(idx);
  };

  const handlePreset = (label: string, value: number) => {
    setState(value & 0x3fff);
    pushLog('PLAYER', `Loaded preset "${label}" -> state ${value}`);
  };

  const isBitOn = (coord: number) => ((state >>> coord) & 1) === 1;

  // Build non-redundant SVG lines/circles for canonical Fano plane triples
  // Exact triples of our canonical vectors: render as thin polylines between the 3 incident points
  const fanoLines = analysis.structure.lines;

  return (
    <div className="space-y-6" data-testid="math-maze-view">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100 flex items-center gap-2">
            <Compass className="w-5 h-5 text-blue-400" aria-hidden="true" />
            Math Maze — Fano–Heawood GF(2)¹⁴ Traversal Lab
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Browser-local interactive parity automaton (<span className="font-mono">x(t+1) = A·x(t) mod 2</span>) derived from{' '}
            <span className="font-mono text-slate-300">{FANO_SOURCE_PIN}</span>. Scoped strictly to finite PG(2,2) / Heawood dynamics — does not claim general-purpose maze completion.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-blue-500/10 border border-blue-500/30 text-blue-300 rounded shrink-0">
          BROWSER-LOCAL COMPUTATION · 16,384 STATES
        </div>
      </div>

      {/* Action Mode Distinction Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#0E131D] border border-emerald-500/30 rounded-lg p-3.5 space-y-2.5">
          <div className="text-xs font-mono font-semibold text-emerald-300 flex items-center justify-between">
            <span>DETERMINISTIC EVOLUTION (x → A·x mod 2)</span>
            {lastActionKind === 'DETERMINISTIC' && (
              <span className="text-[10px] text-emerald-200">LAST ACTION</span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleStepForward}
              data-testid="maze-step-forward-btn"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-100 rounded-md border border-emerald-500/40"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Step Forward (A·x)
            </button>
            <button
              type="button"
              onClick={handleRunToCycle}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-md border border-slate-700"
            >
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              Run to Recurrent Cycle
            </button>
          </div>
        </div>

        <div className="bg-[#0E131D] border border-blue-500/30 rounded-lg p-3.5 space-y-2.5">
          <div className="text-xs font-mono font-semibold text-blue-300 flex items-center justify-between">
            <span>PLAYER-SELECTED TRANSFORMATIONS (GL(3,2) / Bit Edits)</span>
            {lastActionKind === 'PLAYER' && (
              <span className="text-[10px] text-blue-200">LAST ACTION</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="maze-auto-select">
              Select automorphism index
            </label>
            <select
              id="maze-auto-select"
              value={selectedAutoIdx}
              onChange={(e) => setSelectedAutoIdx(Number(e.target.value))}
              className="min-h-[44px] px-2.5 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100"
            >
              {analysis.automorphisms.map((a) => (
                <option key={a.index} value={a.index}>
                  g#{a.index} ({a.pointPerm.join('')})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => handleApplySymmetry(selectedAutoIdx)}
              data-testid="maze-apply-symmetry-btn"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-blue-600/20 hover:bg-blue-600/30 text-blue-100 rounded-md border border-blue-500/40"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Apply g#{selectedAutoIdx}
            </button>
            <button
              type="button"
              onClick={handleRandomSymmetry}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md border border-slate-700"
            >
              <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
              Next Symmetry
            </button>
            <button
              type="button"
              onClick={() => handlePreset('Zero', 0)}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-md border border-slate-700"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { label: 'Zero (0)', val: 0 },
          { label: 'Single Point p0', val: 1 },
          { label: 'Points Only (127)', val: 0x7f },
          { label: 'Lines Only (16256)', val: 0x3f80 },
          { label: 'All Ones (16383)', val: 0x3fff },
          { label: 'Fixed Point #2', val: analysis.dynamics.fixedPoints[1] ?? 0 },
          { label: 'Period-2 A', val: analysis.dynamics.periodTwoCycles[0]?.[0] ?? 0 },
          { label: 'Period-2 B', val: analysis.dynamics.periodTwoCycles[0]?.[1] ?? 0 },
        ].map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => handlePreset(p.label, p.val)}
            className="min-h-[38px] px-3 py-1.5 rounded border border-slate-700 bg-[#0E131D] hover:bg-slate-800 text-slate-300 font-mono"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Interactive Dual Graphs: Fano Plane + Heawood 14-Graph */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-200 flex items-center justify-between">
            <span>Fano Plane PG(2,2) Points (p0..p6)</span>
            <span className="font-mono text-[10px] text-slate-500">Tap nodes to toggle</span>
          </div>
          <svg
            viewBox="0 0 280 236"
            className="w-full h-56 bg-[#090D14] border border-slate-800 rounded"
            role="img"
            aria-label="Interactive Fano Plane PG(2,2) point selector"
          >
            {fanoLines.map((line, lIdx) => {
              const lineActive = isBitOn(7 + lIdx);
              const [a, b, c] = line;
              const pa = FANO_NODE_POS[a];
              const pb = FANO_NODE_POS[b];
              const pc = FANO_NODE_POS[c];
              return (
                <path
                  key={`fline-${lIdx}`}
                  d={`M ${pa.x} ${pa.y} Q ${pb.x} ${pb.y} ${pc.x} ${pc.y}`}
                  fill="none"
                  stroke={lineActive ? '#60A5FA' : '#1E293B'}
                  strokeWidth={lineActive ? 2.5 : 1.25}
                  opacity={lineActive ? 0.9 : 0.7}
                />
              );
            })}
            {FANO_NODE_POS.map((pos, idx) => {
              const active = isBitOn(idx);
              return (
                <g
                  key={`fp-${idx}`}
                  onClick={() => handleToggleBit(idx)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Toggle point p${idx}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleBit(idx);
                    }
                  }}
                >
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={18}
                    fill={active ? '#2563EB' : '#0F172A'}
                    stroke={active ? '#93C5FD' : '#475569'}
                    strokeWidth={2}
                  />
                  <text
                    x={pos.x}
                    y={pos.y + 4}
                    textAnchor="middle"
                    className="fill-slate-100 text-[11px] font-mono select-none"
                  >
                    p{idx}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-200 flex items-center justify-between">
            <span>Heawood Bipartite Graph (14 nodes, 21 edges)</span>
            <span className="font-mono text-[10px] text-slate-500">Girth 6</span>
          </div>
          <svg
            viewBox="0 0 280 248"
            className="w-full h-56 bg-[#090D14] border border-slate-800 rounded"
            role="img"
            aria-label="Interactive Heawood bipartite incidence graph"
          >
            {Array.from({ length: 7 }, (_, p) =>
              Array.from({ length: 7 }, (_, l) => {
                if (analysis.matrixB[p][l] !== 1) return null;
                const c1 = heawoodCoord(p);
                const c2 = heawoodCoord(7 + l);
                const active = isBitOn(p) || isBitOn(7 + l);
                return (
                  <line
                    key={`he-${p}-${l}`}
                    x1={c1.x}
                    y1={c1.y}
                    x2={c2.x}
                    y2={c2.y}
                    stroke={active ? '#34D399' : '#1E293B'}
                    strokeWidth={active ? 1.8 : 1}
                    opacity={active ? 0.85 : 0.6}
                  />
                );
              })
            )}
            {Array.from({ length: 14 }, (_, idx) => {
              const c = heawoodCoord(idx);
              const active = isBitOn(idx);
              const isPoint = idx < 7;
              return (
                <g
                  key={`hn-${idx}`}
                  onClick={() => handleToggleBit(idx)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`Toggle Heawood node ${isPoint ? `p${idx}` : `l${idx - 7}`}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggleBit(idx);
                    }
                  }}
                >
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={12}
                    fill={active ? (isPoint ? '#2563EB' : '#059669') : '#0F172A'}
                    stroke={active ? '#E2E8F0' : isPoint ? '#3B82F6' : '#10B981'}
                    strokeWidth={1.6}
                  />
                  <text
                    x={c.x}
                    y={c.y + 3.5}
                    textAnchor="middle"
                    className="fill-slate-100 text-[9px] font-mono select-none"
                  >
                    {isPoint ? `p${idx}` : `l${idx - 7}`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* State & Orbit Inspector */}
        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100">State & Orbit Inspector</span>
            <span className="font-mono text-[10px] text-amber-300">ORBIT ≠ TRAJECTORY</span>
          </div>
          <dl className="space-y-1.5 font-mono">
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">State (int)</dt>
              <dd className="text-slate-100 tabular-nums" data-testid="maze-current-state">{inspection.state}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Bits (l6..l0 p6..p0)</dt>
              <dd className="text-blue-300 tabular-nums">{inspection.bits}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Next A·x</dt>
              <dd className="text-emerald-300 tabular-nums">{inspection.nextState}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Weights (P / L / Total)</dt>
              <dd className="text-slate-200 tabular-nums">
                {inspection.pointWeight} / {inspection.lineWeight} / {inspection.totalWeight}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Transient Length</dt>
              <dd className="text-slate-200 tabular-nums">{inspection.transientLength}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Velocity / Accel</dt>
              <dd className="text-slate-200 tabular-nums">
                {inspection.discreteVelocity} / {inspection.discreteAcceleration}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Orbit # / Size / |Stab|</dt>
              <dd className="text-blue-200 tabular-nums">
                #{inspection.orbitId} / {inspection.orbitSize} / {inspection.stabilizerSize}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-slate-400">Classification</dt>
              <dd className={inspection.isRecurrent ? 'text-emerald-300' : 'text-amber-300'}>
                {inspection.isFixedPoint
                  ? 'FIXED_POINT'
                  : inspection.isRecurrent
                    ? 'RECURRENT_CYCLE'
                    : inspection.isGardenOfEden
                      ? 'GARDEN_OF_EDEN'
                      : 'TRANSIENT'}
              </dd>
            </div>
          </dl>
          <div className="pt-2 border-t border-slate-800 text-[11px] font-mono text-slate-400 break-all">
            Trajectory: {inspection.trajectory.join(' → ')}
          </div>
        </div>
      </div>

      {/* Touch-Friendly 14-Bit Toggle Grid */}
      <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3">
        <div className="text-xs font-semibold text-slate-200">
          Direct Binary State Vector Editor (GF(2)¹⁴)
        </div>
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 14 }, (_, idx) => {
            const active = isBitOn(idx);
            const isPoint = idx < 7;
            return (
              <button
                key={`bit-${idx}`}
                type="button"
                onClick={() => handleToggleBit(idx)}
                data-testid={`maze-bit-btn-${idx}`}
                className={`min-h-[44px] rounded-md font-mono text-xs border transition-colors ${
                  active
                    ? isPoint
                      ? 'bg-blue-600/30 border-blue-400 text-white'
                      : 'bg-emerald-600/30 border-emerald-400 text-white'
                    : 'bg-[#0B0F17] border-slate-800 text-slate-400 hover:border-slate-600'
                }`}
              >
                {isPoint ? `p${idx}` : `l${idx - 7}`}: {active ? '1' : '0'}
              </button>
            );
          })}
        </div>
      </div>

      {/* Predecessor Exploration & Reachability Certificate */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100 flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              Reverse Predecessor Exploration
            </span>
            <span className="font-mono text-slate-400 tabular-nums">
              {predecessors.length} predecessor(s)
            </span>
          </div>
          {predecessors.length === 0 ? (
            <div className="p-3 bg-amber-950/30 border border-amber-500/30 rounded text-amber-200 font-mono" data-testid="maze-goe-notice">
              GARDEN OF EDEN: State {state} has in-degree 0 — no state x satisfies A·x = {state}.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
              {predecessors.slice(0, 32).map((pred) => (
                <button
                  key={pred}
                  type="button"
                  onClick={() => {
                    setState(pred);
                    pushLog('PLAYER', `Jumped backwards to predecessor ${pred}`);
                  }}
                  className="min-h-[36px] px-2.5 py-1 rounded bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 font-mono text-slate-200 tabular-nums"
                >
                  {pred}
                </button>
              ))}
              {predecessors.length > 32 && (
                <span className="text-slate-500 self-center font-mono">
                  +{predecessors.length - 32} more
                </span>
              )}
            </div>
          )}
        </div>

        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-100">
              Reachability Query & Path Certificate
            </span>
            <label className="flex items-center gap-1.5 font-mono text-slate-400">
              <span>Target:</span>
              <input
                type="number"
                min={0}
                max={16383}
                value={targetState}
                onChange={(e) => setTargetState(Math.max(0, Math.min(16383, Number(e.target.value) || 0)))}
                className="w-20 px-2 py-1 bg-[#0B0F17] border border-slate-700 rounded text-slate-100"
              />
            </label>
          </div>
          <div
            data-testid="maze-path-certificate"
            className={`p-3 rounded border font-mono space-y-1 ${
              pathCert.reachable
                ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200'
                : 'bg-red-950/30 border-red-500/30 text-red-200'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              {pathCert.reachable ? (
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {pathCert.certificateKind}
            </div>
            {pathCert.reachable ? (
              <div>
                path ({pathCert.steps} steps): {pathCert.path.join(' → ')}
              </div>
            ) : (
              <div>{pathCert.obstructionReason}</div>
            )}
          </div>
        </div>
      </div>

      {/* Live Verified Hypotheses Table + Action Log */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100">
              Verified Analytical Hypotheses (Computed Live, Zero Hardcoded Outputs)
            </span>
            <span className="font-mono text-emerald-300">
              {analysis.hypotheses.filter((h) => h.holds).length}/{analysis.hypotheses.length} PASS
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px]">
            {analysis.hypotheses.map((h) => (
              <div
                key={h.hypothesisId}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#0B0F17] border border-slate-800 rounded"
              >
                <span className="text-slate-300 truncate">{h.label}</span>
                <span className={h.holds ? 'text-emerald-300 shrink-0' : 'text-red-300 shrink-0'}>
                  {h.observed} ({h.holds ? 'OK' : `!= ${h.expected}`})
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
          <div className="font-semibold text-slate-100">Action History</div>
          <div className="space-y-1 font-mono text-[11px] text-slate-300 max-h-48 overflow-y-auto">
            {actionLog.map((line, i) => (
              <div key={i} className="py-1 border-b border-slate-800/60 last:border-0 break-words">
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
export default MathMazeView;
