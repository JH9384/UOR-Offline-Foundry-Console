import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Download,
  FlaskConical,
  KeyRound,
  Lock,
  Microscope,
  Play,
  RotateCcw,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Undo2,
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
import {
  buildCanonicalFanoGeometryLayout,
  heawoodCoord,
  verifyRenderedFanoGeometry,
} from '../../instruments/fanoGeometryLayout';
import { FANO_SOURCE_PIN } from '../../instruments/fanoPlaneInstrument';
import {
  buildFanoQuotientAnalysis,
  queryQuotientReachability,
} from '../../instruments/fanoQuotientInstrument';
import {
  buildTransformCatalogSync,
  type OperatorMonoidReport,
  runTransformationAlgebraAnalysis,
  type TransformId,
} from '../../instruments/fanoTransformationAlgebra';
import {
  applyMazeAction,
  buildCanonicalMazePuzzles,
  buildResearchDynamicsMetrics,
  evaluateMazeLock,
  isMazeGoalReached,
  type MazeActionSpec,
  type MazeCertificate,
  type MazeStepRecord,
  replayAndVerifyMazeCertificate,
  verifyMazePuzzleBfs,
} from '../../instruments/fanoMazeEngine';
import { hammingDistance14 } from '../../instruments/fanoHeawoodAutomaton';

type OperatorMode = 'LAB' | 'MAZE' | 'RESEARCH';

const MAZE_STORAGE_KEY = 'uor_foundry_fano_maze_progress_v1';

interface PersistedMazeProgress {
  solvedPuzzleIds: string[];
  certificatesByPuzzle: Record<string, MazeCertificate>;
}

function loadMazeProgress(): PersistedMazeProgress {
  try {
    const raw = window.localStorage.getItem(MAZE_STORAGE_KEY);
    if (!raw) return { solvedPuzzleIds: [], certificatesByPuzzle: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedMazeProgress>;
    return {
      solvedPuzzleIds: Array.isArray(parsed.solvedPuzzleIds) ? parsed.solvedPuzzleIds : [],
      certificatesByPuzzle:
        parsed.certificatesByPuzzle && typeof parsed.certificatesByPuzzle === 'object'
          ? parsed.certificatesByPuzzle
          : {},
    };
  } catch {
    return { solvedPuzzleIds: [], certificatesByPuzzle: {} };
  }
}

function saveMazeProgress(progress: PersistedMazeProgress): void {
  try {
    window.localStorage.setItem(MAZE_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Offline quota or private mode: degrade silently without crashing.
  }
}

interface DualGraphProps {
  fanoLayout: ReturnType<typeof buildCanonicalFanoGeometryLayout>;
  matrixB: readonly (readonly (0 | 1)[])[];
  fanoLinesCount?: number;
  state: number;
  interactive: boolean;
  onToggleBit?: (coord: number) => void;
}

const DualFanoHeawoodGraphs: React.FC<DualGraphProps> = ({
  fanoLayout,
  matrixB,
  state,
  interactive,
  onToggleBit,
}) => {
  const isBitOn = (coord: number) => ((state >>> coord) & 1) === 1;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2">
        <div className="text-xs font-semibold text-slate-200 flex items-center justify-between gap-2">
          <span>Fano Plane PG(2,2) — Exact Incidence</span>
          <span className="font-mono text-[10px] text-emerald-400">
            {interactive ? '6 straight + 1 circle · Tap to toggle' : 'Read-only (Maze rules active)'}
          </span>
        </div>
        <svg
          viewBox={`0 0 ${fanoLayout.viewBoxWidth} ${fanoLayout.viewBoxHeight}`}
          className="w-full h-56 bg-[#090D14] border border-slate-800 rounded"
          role="img"
          aria-label="Mathematically accurate Fano Plane PG(2,2) with 6 straight lines and 1 incircle"
          data-testid="fano-plane-svg"
        >
          {/* Exact straight lines & exact incircle passing through every incident triple */}
          {fanoLayout.lines.map((line) => {
            const lineActive = isBitOn(7 + line.lineIndex);
            const stroke = lineActive ? '#60A5FA' : '#334155';
            const strokeWidth = lineActive ? 2.6 : 1.4;
            if (line.kind === 'CIRCLE') {
              return (
                <circle
                  key={`fline-${line.lineIndex}`}
                  data-testid={`fano-line-${line.lineIndex}`}
                  data-line-kind="CIRCLE"
                  data-incident-points={line.incidentPoints.join(',')}
                  cx={line.cx}
                  cy={line.cy}
                  r={line.r}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  opacity={lineActive ? 0.95 : 0.78}
                />
              );
            }
            return (
              <line
                key={`fline-${line.lineIndex}`}
                data-testid={`fano-line-${line.lineIndex}`}
                data-line-kind="STRAIGHT_LINE"
                data-incident-points={line.incidentPoints.join(',')}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                stroke={stroke}
                strokeWidth={strokeWidth}
                opacity={lineActive ? 0.95 : 0.78}
              />
            );
          })}
          {fanoLayout.points.map((pt) => {
            const active = isBitOn(pt.pointIndex);
            return (
              <g
                key={`fp-${pt.pointIndex}`}
                data-testid={`fano-point-${pt.pointIndex}`}
                onClick={() => interactive && onToggleBit?.(pt.pointIndex)}
                className={interactive ? 'cursor-pointer' : 'cursor-default'}
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={interactive ? `Toggle point p${pt.pointIndex}` : `Point p${pt.pointIndex}`}
                onKeyDown={(e) => {
                  if (interactive && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onToggleBit?.(pt.pointIndex);
                  }
                }}
              >
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={16}
                  fill={active ? '#2563EB' : '#0F172A'}
                  stroke={active ? '#93C5FD' : '#64748B'}
                  strokeWidth={2}
                />
                <text
                  x={pt.x}
                  y={pt.y + 4}
                  textAnchor="middle"
                  className="fill-slate-100 text-[11px] font-mono select-none"
                >
                  p{pt.pointIndex}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Preserved Heawood 14-node bipartite circular visualization */}
      <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2">
        <div className="text-xs font-semibold text-slate-200 flex items-center justify-between">
          <span>Heawood Bipartite Graph (14 nodes, 21 edges)</span>
          <span className="font-mono text-[10px] text-slate-500">Girth 6 · Preserved</span>
        </div>
        <svg
          viewBox="0 0 280 248"
          className="w-full h-56 bg-[#090D14] border border-slate-800 rounded"
          role="img"
          aria-label="Interactive Heawood bipartite incidence graph"
          data-testid="heawood-graph-svg"
        >
          {Array.from({ length: 7 }, (_, p) =>
            Array.from({ length: 7 }, (_, l) => {
              if (matrixB[p][l] !== 1) return null;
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
                onClick={() => interactive && onToggleBit?.(idx)}
                className={interactive ? 'cursor-pointer' : 'cursor-default'}
                role={interactive ? 'button' : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={
                  interactive
                    ? `Toggle Heawood node ${isPoint ? `p${idx}` : `l${idx - 7}`}`
                    : `Heawood node ${isPoint ? `p${idx}` : `l${idx - 7}`}`
                }
                onKeyDown={(e) => {
                  if (interactive && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onToggleBit?.(idx);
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
    </div>
  );
};

export const MathMazeView: React.FC = () => {
  const analysis = useMemo(() => runFanoHeawoodFullAnalysis(), []);
  const fanoLayout = useMemo(() => buildCanonicalFanoGeometryLayout(analysis.structure), [analysis]);
  const fanoGeoCheck = useMemo(
    () => verifyRenderedFanoGeometry(fanoLayout, analysis.structure),
    [fanoLayout, analysis]
  );
  const quotient = useMemo(() => buildFanoQuotientAnalysis(analysis), [analysis]);
  const transforms = useMemo(() => buildTransformCatalogSync(analysis), [analysis]);
  const transformMap = useMemo(
    () => new Map(transforms.map((t) => [t.id, t] as const)),
    [transforms]
  );
  const puzzles = useMemo(() => buildCanonicalMazePuzzles(analysis, quotient), [analysis, quotient]);
  const puzzleBfsMap = useMemo(() => {
    const m = new Map<string, ReturnType<typeof verifyMazePuzzleBfs>>();
    for (const p of puzzles) m.set(p.puzzleId, verifyMazePuzzleBfs(p, analysis, transformMap));
    return m;
  }, [puzzles, analysis, transformMap]);

  const [mode, setMode] = useState<OperatorMode>('LAB');

  // --- Mode 1: Laboratory state ---
  const [labState, setLabState] = useState<number>(1);
  const [targetState, setTargetState] = useState<number>(0);
  const [selectedAutoIdx, setSelectedAutoIdx] = useState<number>(1);
  const [selectedTransformId, setSelectedTransformId] = useState<TransformId>('A');
  const [lastActionKind, setLastActionKind] = useState<'DETERMINISTIC' | 'PLAYER'>('PLAYER');
  const [actionLog, setActionLog] = useState<string[]>([
    'Initialized at state 1 (p0 = 1).',
  ]);

  // --- Mode 2: Constrained Maze state ---
  const [selectedPuzzleId, setSelectedPuzzleId] = useState<string>(puzzles[0].puzzleId);
  const activePuzzle = useMemo(
    () => puzzles.find((p) => p.puzzleId === selectedPuzzleId) ?? puzzles[0],
    [puzzles, selectedPuzzleId]
  );
  const activePuzzleBfs = puzzleBfsMap.get(activePuzzle.puzzleId)!;
  const [mazeState, setMazeState] = useState<number>(puzzles[0].startState);
  const [mazeSteps, setMazeSteps] = useState<MazeStepRecord[]>([]);
  const [mazeNotice, setMazeNotice] = useState<string | null>(null);
  const [isReplaying, setIsReplaying] = useState<boolean>(false);
  const [progress, setProgress] = useState<PersistedMazeProgress>(() => loadMazeProgress());

  // --- Mode 3: Research & Verification async monoid report ---
  const [monoidReports, setMonoidReports] = useState<{
    monoidA: OperatorMonoidReport;
    monoidCore: OperatorMonoidReport;
  } | null>(null);
  const [selectedOrbitId, setSelectedOrbitId] = useState<number>(0);
  const [targetOrbitId, setTargetOrbitId] = useState<number>(1);

  useEffect(() => {
    if (mode === 'RESEARCH' && !monoidReports) {
      void runTransformationAlgebraAnalysis(analysis).then((res) => {
        setMonoidReports({ monoidA: res.monoidA, monoidCore: res.monoidCore });
      });
    }
  }, [mode, monoidReports, analysis]);

  const inspection = useMemo(() => inspectState(analysis, labState), [analysis, labState]);
  const predecessors = useMemo(() => getPredecessors(analysis, labState), [analysis, labState]);
  const pathCert = useMemo(
    () => findForwardPathCertificate(analysis, labState, targetState),
    [analysis, labState, targetState]
  );

  const orbitReachability = useMemo(
    () => queryQuotientReachability(quotient, selectedOrbitId, targetOrbitId, analysis),
    [quotient, selectedOrbitId, targetOrbitId, analysis]
  );

  const activeTransform = transformMap.get(selectedTransformId);
  const researchMetrics = useMemo(
    () =>
      buildResearchDynamicsMetrics({
        state: mode === 'MAZE' ? mazeState : labState,
        base: analysis,
        lastStep: mode === 'MAZE' ? (mazeSteps[mazeSteps.length - 1] ?? null) : null,
        historySteps: mode === 'MAZE' ? mazeSteps : [],
        activeTransform,
      }),
    [mode, mazeState, labState, analysis, mazeSteps, activeTransform]
  );

  const pushLog = (kind: 'DETERMINISTIC' | 'PLAYER', msg: string) => {
    setLastActionKind(kind);
    setActionLog((prev) => [`[${kind}] ${msg}`, ...prev].slice(0, 10));
  };

  // --- Laboratory handlers ---
  const handleToggleBit = (coord: number) => {
    const next = toggleStateBit(labState, coord);
    setLabState(next);
    const label = coord < 7 ? `p${coord}` : `l${coord - 7}`;
    pushLog('PLAYER', `Toggled ${label} -> state ${next} (${stateToBits14(next)})`);
  };

  const handleStepForward = () => {
    const next = inspection.nextState;
    setLabState(next);
    pushLog('DETERMINISTIC', `Applied A·x: ${labState} -> ${next} (vel=${inspection.discreteVelocity})`);
  };

  const handleApplySelectedTransform = () => {
    if (!activeTransform) return;
    const next = activeTransform.nextStateTable[labState];
    setLabState(next);
    pushLog(
      activeTransform.category === 'LINEAR' || activeTransform.category === 'PROJECTION'
        ? 'DETERMINISTIC'
        : 'PLAYER',
      `Applied ${activeTransform.id}: ${labState} -> ${next} (rank=${activeTransform.linearRank})`
    );
  };

  const handleRunToCycle = () => {
    const end = inspection.trajectory[inspection.trajectory.length - 1];
    setLabState(end);
    pushLog('DETERMINISTIC', `Ran trajectory to recurrent state ${end} (${inspection.trajectory.length - 1} steps)`);
  };

  const handleApplySymmetry = (idx: number) => {
    const auto = analysis.automorphisms[idx];
    if (!auto) return;
    const next = applyAutomorphism14(labState, auto);
    setLabState(next);
    pushLog('PLAYER', `Applied automorphism g#${auto.index}: ${labState} -> ${next} (same orbit #${inspection.orbitId})`);
  };

  const handleRandomSymmetry = () => {
    const idx = (selectedAutoIdx + 17) % analysis.automorphisms.length;
    setSelectedAutoIdx(idx);
    handleApplySymmetry(idx);
  };

  const handlePreset = (label: string, value: number) => {
    setLabState(value & 0x3fff);
    pushLog('PLAYER', `Loaded preset "${label}" -> state ${value}`);
  };

  // --- Constrained Maze handlers ---
  const handleSelectPuzzle = (puzzleId: string) => {
    const nextPuzzle = puzzles.find((p) => p.puzzleId === puzzleId) ?? puzzles[0];
    setSelectedPuzzleId(nextPuzzle.puzzleId);
    setMazeState(nextPuzzle.startState);
    setMazeSteps([]);
    setMazeNotice(null);
    setIsReplaying(false);
  };

  const mazeSolved = isMazeGoalReached(activePuzzle, mazeState, analysis);

  const handleMazeAction = (action: MazeActionSpec) => {
    if (isReplaying) return;
    const next = applyMazeAction(mazeState, action, analysis, transformMap);
    if (!evaluateMazeLock(activePuzzle.lockId, next)) {
      setMazeNotice(
        `BLOCKED BY LOCK (${activePuzzle.lockLabel}): ${action.label} would enter state ${next} (wt=${next.toString(2).split('1').length - 1}).`
      );
      return;
    }
    const prevVel =
      mazeSteps.length > 0 ? mazeSteps[mazeSteps.length - 1].hammingVelocityBitsPerStep : null;
    const vel = hammingDistance14(mazeState, next);
    const tRec = action.transformId ? transformMap.get(action.transformId) : undefined;
    const opRank = tRec ? tRec.linearRank : 14;
    const step: MazeStepRecord = {
      stepIndex: mazeSteps.length + 1,
      actionId: action.actionId,
      actionKind: action.kind,
      actionLabel: action.label,
      fromState: mazeState,
      toState: next,
      fromOrbitId: analysis.orbitIdTable[mazeState],
      toOrbitId: analysis.orbitIdTable[next],
      hammingVelocityBitsPerStep: vel,
      discreteAccelerationBitsPerStep2: prevVel === null ? null : vel - prevVel,
      operatorRank: opRank,
      informationContractionBits: 14 - opRank,
      reversibleStep: action.reversible,
    };
    const nextSteps = [...mazeSteps, step];
    setMazeState(next);
    setMazeSteps(nextSteps);
    setMazeNotice(null);

    if (isMazeGoalReached(activePuzzle, next, analysis)) {
      const check = replayAndVerifyMazeCertificate(
        activePuzzle,
        nextSteps.map((s) => s.actionId),
        analysis,
        transformMap,
        activePuzzleBfs.minimumPathLength
      );
      if (check.valid) {
        const updated: PersistedMazeProgress = {
          solvedPuzzleIds: Array.from(
            new Set([...progress.solvedPuzzleIds, activePuzzle.puzzleId])
          ),
          certificatesByPuzzle: {
            ...progress.certificatesByPuzzle,
            [activePuzzle.puzzleId]: check.certificate,
          },
        };
        setProgress(updated);
        saveMazeProgress(updated);
        setMazeNotice(
          `SOLVED & VERIFIED in ${nextSteps.length} step(s)` +
            (activePuzzleBfs.minimumPathLength !== null
              ? ` (optimal BFS length: ${activePuzzleBfs.minimumPathLength}).`
              : '.')
        );
      }
    }
  };

  const canUndoLastStep =
    mazeSteps.length > 0 && mazeSteps[mazeSteps.length - 1].reversibleStep && !isReplaying;

  const handleUndoMaze = () => {
    if (!canUndoLastStep) return;
    const prev = mazeSteps[mazeSteps.length - 1].fromState;
    setMazeState(prev);
    setMazeSteps((s) => s.slice(0, -1));
    setMazeNotice('Undid last reversible action (PORTAL/KEY).');
  };

  const handleReplaySequence = () => {
    if (mazeSteps.length === 0 || isReplaying) return;
    const seq = [...mazeSteps];
    setIsReplaying(true);
    setMazeState(activePuzzle.startState);
    setMazeNotice(`Replaying ${seq.length} step(s) from state ${activePuzzle.startState}...`);
    seq.forEach((step, idx) => {
      window.setTimeout(() => {
        setMazeState(step.toState);
        if (idx === seq.length - 1) {
          setIsReplaying(false);
          setMazeNotice(`Replay complete at state ${step.toState}.`);
        }
      }, (idx + 1) * 350);
    });
  };

  const handleExportCertificate = () => {
    const check = replayAndVerifyMazeCertificate(
      activePuzzle,
      mazeSteps.map((s) => s.actionId),
      analysis,
      transformMap,
      activePuzzleBfs.minimumPathLength
    );
    const blob = new Blob([JSON.stringify(check.certificate, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePuzzle.puzzleId.toLowerCase()}-certificate.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMazeNotice('Exported replayable JSON certificate locally (browser-local, offline).');
  };

  const isBitOn = (coord: number) => ((labState >>> coord) & 1) === 1;

  return (
    <div className="space-y-6" data-testid="math-maze-view">
      {/* Header & Three Distinct Operator Modes */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100 flex items-center gap-2">
            <Compass className="w-5 h-5 text-blue-400" aria-hidden="true" />
            Fano–Heawood & Math Maze Console
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Exact GF(2)¹⁴ parity automaton, GL(3,2) symmetry quotient (264 classes), transformation algebra & constrained maze derived from{' '}
            <span className="font-mono text-slate-300">{FANO_SOURCE_PIN}</span>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Operator mode selector">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'LAB'}
            data-testid="mode-tab-lab"
            onClick={() => setMode('LAB')}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border transition-colors ${
              mode === 'LAB'
                ? 'bg-blue-600/25 border-blue-400 text-blue-100'
                : 'bg-[#0E131D] border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <FlaskConical className="w-4 h-4" aria-hidden="true" />
            Mathematical Laboratory
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'MAZE'}
            data-testid="mode-tab-maze"
            onClick={() => setMode('MAZE')}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border transition-colors ${
              mode === 'MAZE'
                ? 'bg-emerald-600/25 border-emerald-400 text-emerald-100'
                : 'bg-[#0E131D] border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <KeyRound className="w-4 h-4" aria-hidden="true" />
            Constrained Math Maze
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'RESEARCH'}
            data-testid="mode-tab-research"
            onClick={() => setMode('RESEARCH')}
            className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border transition-colors ${
              mode === 'RESEARCH'
                ? 'bg-amber-600/20 border-amber-400 text-amber-100'
                : 'bg-[#0E131D] border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Microscope className="w-4 h-4" aria-hidden="true" />
            Research & Verification
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODE 1 — MATHEMATICAL LABORATORY (FREE EDITING)                       */}
      {/* ===================================================================== */}
      {mode === 'LAB' && (
        <div className="space-y-5" data-testid="mode-panel-lab">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#0E131D] border border-emerald-500/30 rounded-lg p-3.5 space-y-2.5">
              <div className="text-xs font-mono font-semibold text-emerald-300 flex items-center justify-between">
                <span>DETERMINISTIC EVOLUTION & OPERATORS</span>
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
                <select
                  aria-label="Select transformation operator"
                  value={selectedTransformId}
                  onChange={(e) => setSelectedTransformId(e.target.value as TransformId)}
                  className="min-h-[44px] px-2.5 py-2 text-xs font-mono bg-[#0B0F17] border border-slate-700 rounded-md text-slate-100"
                >
                  {transforms.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleApplySelectedTransform}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-md border border-slate-600"
                >
                  Apply Operator
                </button>
                <button
                  type="button"
                  onClick={handleRunToCycle}
                  className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-md border border-slate-700"
                >
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  Run to Cycle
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
                <select
                  aria-label="Select automorphism index"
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
                  Next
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

          <DualFanoHeawoodGraphs
            fanoLayout={fanoLayout}
            matrixB={analysis.matrixB}
            state={labState}
            interactive
            onToggleBit={handleToggleBit}
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3">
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

            <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-100">State & Orbit Inspector</span>
                <span className="font-mono text-[10px] text-amber-300">ORBIT ≠ TRAJECTORY</span>
              </div>
              <dl className="space-y-1 font-mono">
                <div className="flex justify-between">
                  <dt className="text-slate-400">State (int)</dt>
                  <dd className="text-slate-100 tabular-nums" data-testid="maze-current-state">{inspection.state}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Bits (l6..l0 p6..p0)</dt>
                  <dd className="text-blue-300 tabular-nums">{inspection.bits}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Next A·x</dt>
                  <dd className="text-emerald-300 tabular-nums">{inspection.nextState}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Orbit # / Size / |Stab|</dt>
                  <dd className="text-blue-200 tabular-nums">
                    #{inspection.orbitId} / {inspection.orbitSize} / {inspection.stabilizerSize}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Vel / Accel (abstract)</dt>
                  <dd className="text-slate-200 tabular-nums">
                    {inspection.discreteVelocity} / {inspection.discreteAcceleration}
                  </dd>
                </div>
              </dl>
              <div className="pt-2 border-t border-slate-800 text-[11px] font-mono text-slate-400 break-all">
                Trajectory: {inspection.trajectory.join(' → ')}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  Reverse Predecessor Exploration
                </span>
                <span className="font-mono text-slate-400">{predecessors.length} predecessor(s)</span>
              </div>
              {predecessors.length === 0 ? (
                <div
                  className="p-3 bg-amber-950/30 border border-amber-500/30 rounded text-amber-200 font-mono"
                  data-testid="maze-goe-notice"
                >
                  GARDEN OF EDEN: State {labState} has in-degree 0 — no state x satisfies A·x = {labState}.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto">
                  {predecessors.slice(0, 32).map((pred) => (
                    <button
                      key={pred}
                      type="button"
                      onClick={() => {
                        setLabState(pred);
                        pushLog('PLAYER', `Jumped backwards to predecessor ${pred}`);
                      }}
                      className="min-h-[36px] px-2.5 py-1 rounded bg-[#0B0F17] hover:bg-slate-800 border border-slate-700 font-mono text-slate-200"
                    >
                      {pred}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-100">Reachability Query & Path Certificate</span>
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
                  <div>path ({pathCert.steps} steps): {pathCert.path.join(' → ')}</div>
                ) : (
                  <div>{pathCert.obstructionReason}</div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-100">
                  Verified Analytical Hypotheses (Computed Live)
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
              <div className="font-semibold text-slate-100">Laboratory Action Log</div>
              <div className="space-y-1 font-mono text-[11px] text-slate-300 max-h-44 overflow-y-auto">
                {actionLog.map((line, i) => (
                  <div key={i} className="py-1 border-b border-slate-800/60 last:border-0 break-words">
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 2 — CONSTRAINED MATH MAZE (FREE EDITING DISABLED)                */}
      {/* ===================================================================== */}
      {mode === 'MAZE' && (
        <div className="space-y-5" data-testid="mode-panel-maze">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {puzzles.map((p) => {
              const solved = progress.solvedPuzzleIds.includes(p.puzzleId);
              const bfs = puzzleBfsMap.get(p.puzzleId)!;
              return (
                <button
                  key={p.puzzleId}
                  type="button"
                  onClick={() => handleSelectPuzzle(p.puzzleId)}
                  className={`min-h-[56px] p-3 text-left rounded-lg border text-xs transition-colors ${
                    p.puzzleId === activePuzzle.puzzleId
                      ? 'bg-emerald-600/20 border-emerald-400 text-slate-100'
                      : 'bg-[#0E131D] border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="font-semibold truncate">{p.title}</div>
                  <div className="font-mono text-[10px] mt-1 flex items-center justify-between gap-1 text-slate-400">
                    <span>{p.roomMode === 'ORBIT_QUOTIENT' ? 'ORBIT' : 'STATE'}</span>
                    <span className={solved ? 'text-emerald-300' : bfs.solvable ? 'text-blue-300' : 'text-red-300'}>
                      {solved ? 'SOLVED' : bfs.solvable ? `BFS=${bfs.minimumPathLength}` : 'IMPOSSIBLE'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  {activePuzzle.title}
                  {mazeSolved && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 rounded">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> GOAL REACHED
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">{activePuzzle.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#0B0F17] border border-slate-700 text-amber-200">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  {activePuzzle.lockLabel}
                </span>
                <span className="px-2 py-1 rounded bg-[#0B0F17] border border-slate-700 text-blue-200">
                  Room: {activePuzzle.roomMode}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded">
                <div className="text-slate-500 text-[10px]">CURRENT</div>
                <div className="text-slate-100 mt-0.5">
                  {mazeState} (orb #{analysis.orbitIdTable[mazeState]})
                </div>
              </div>
              <div className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded">
                <div className="text-slate-500 text-[10px]">GOAL</div>
                <div className="text-emerald-300 mt-0.5">
                  {activePuzzle.roomMode === 'ORBIT_QUOTIENT'
                    ? `Orbit #${activePuzzle.goalOrbitId}`
                    : `State ${activePuzzle.goalState}`}
                </div>
              </div>
              <div className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded">
                <div className="text-slate-500 text-[10px]">STEPS TAKEN</div>
                <div className="text-slate-100 mt-0.5">{mazeSteps.length}</div>
              </div>
              <div className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded">
                <div className="text-slate-500 text-[10px]">BFS OPTIMAL</div>
                <div className={activePuzzleBfs.solvable ? 'text-blue-300 mt-0.5' : 'text-red-300 mt-0.5'}>
                  {activePuzzleBfs.solvable ? `${activePuzzleBfs.minimumPathLength} step(s)` : 'UNREACHABLE'}
                </div>
              </div>
            </div>

            {!activePuzzleBfs.solvable && activePuzzleBfs.obstructionWitness && (
              <div
                data-testid="maze-obstruction-witness"
                className="p-3 bg-red-950/30 border border-red-500/40 rounded text-xs font-mono text-red-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>OBSTRUCTION WITNESS: {activePuzzleBfs.obstructionWitness}</div>
              </div>
            )}

            {mazeNotice && (
              <div className="p-2.5 bg-blue-950/30 border border-blue-500/30 rounded text-xs font-mono text-blue-200">
                {mazeNotice}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {activePuzzle.allowedActions.map((action) => (
                <button
                  key={action.actionId}
                  type="button"
                  disabled={isReplaying}
                  data-testid={`maze-action-${action.actionId}`}
                  onClick={() => handleMazeAction(action)}
                  className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md border transition-colors ${
                    action.kind === 'DOOR'
                      ? 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-100'
                      : action.kind === 'PORTAL'
                        ? 'bg-blue-600/20 hover:bg-blue-600/30 border-blue-500/40 text-blue-100'
                        : 'bg-amber-600/20 hover:bg-amber-600/30 border-amber-500/40 text-amber-100'
                  }`}
                >
                  {action.label}
                  <span className="font-mono text-[10px] opacity-75">
                    {action.reversible ? 'REV' : 'IRREV'}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={!canUndoLastStep}
                onClick={handleUndoMaze}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-md border border-slate-700"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                Undo (Reversible Only)
              </button>
              <button
                type="button"
                disabled={mazeSteps.length === 0 || isReplaying}
                onClick={handleReplaySequence}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-md border border-slate-700"
              >
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Replay Path
              </button>
              <button
                type="button"
                onClick={() => {
                  setMazeState(activePuzzle.startState);
                  setMazeSteps([]);
                  setMazeNotice('Puzzle reset to start state.');
                }}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
              <button
                type="button"
                onClick={handleExportCertificate}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs bg-blue-600/20 hover:bg-blue-600/30 text-blue-100 rounded-md border border-blue-500/40"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export Certificate JSON
              </button>
            </div>
          </div>

          <DualFanoHeawoodGraphs
            fanoLayout={fanoLayout}
            matrixB={analysis.matrixB}
            state={mazeState}
            interactive={false}
          />

          <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2 text-xs">
            <div className="font-semibold text-slate-100">
              Recorded Transformation Certificate Steps ({mazeSteps.length})
            </div>
            {mazeSteps.length === 0 ? (
              <div className="text-slate-500 font-mono">
                No moves yet. Free bit editing is locked in Maze mode — use only Doors, Portals, and Keys above.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-1.5 pr-3">#</th>
                      <th className="py-1.5 pr-3">Action</th>
                      <th className="py-1.5 pr-3">State</th>
                      <th className="py-1.5 pr-3">Orbit</th>
                      <th className="py-1.5 pr-3">Vel (bits/step)</th>
                      <th className="py-1.5 pr-3">Rank</th>
                      <th className="py-1.5">Contraction (bits)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-200">
                    {mazeSteps.map((s) => (
                      <tr key={s.stepIndex}>
                        <td className="py-1.5 pr-3">{s.stepIndex}</td>
                        <td className="py-1.5 pr-3">{s.actionLabel}</td>
                        <td className="py-1.5 pr-3">{s.fromState} → {s.toState}</td>
                        <td className="py-1.5 pr-3">#{s.fromOrbitId} → #{s.toOrbitId}</td>
                        <td className="py-1.5 pr-3">{s.hammingVelocityBitsPerStep}</td>
                        <td className="py-1.5 pr-3">{s.operatorRank}</td>
                        <td className="py-1.5">{s.informationContractionBits}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODE 3 — RESEARCH & VERIFICATION                                      */}
      {/* ===================================================================== */}
      {mode === 'RESEARCH' && (
        <div className="space-y-5" data-testid="mode-panel-research">
          {/* WP2 Geometric Verification Card */}
          <div className="bg-[#0E131D] border border-emerald-500/30 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-100 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                WP2 — Rendered Fano Plane Incidence Verification
              </span>
              <span className={`font-mono ${fanoGeoCheck.allValid ? 'text-emerald-300' : 'text-red-300'}`}>
                {fanoGeoCheck.allValid ? 'PASS' : 'FAIL'} · {fanoGeoCheck.straightLineCount} straight + {fanoGeoCheck.circleLineCount} circle
              </span>
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              maxIncidentError = {fanoGeoCheck.maxIncidentErrorPx.toExponential(2)} px · minNonIncidentGap = {fanoGeoCheck.minNonIncidentGapPx.toFixed(2)} px
            </div>
          </div>

          {/* WP3 Symmetry Quotient Instrument */}
          <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="font-semibold text-slate-100">
                WP3 — Symmetry Quotient V / GL(3,2) ({quotient.summary.classCount} Equivalence Classes)
              </span>
              <span className="font-mono text-emerald-300">
                Induced Evolution Well-Defined: {String(quotient.summary.inducedEvolutionWellDefinedAll16384)} · Reachability Pairs: {quotient.summary.reachabilityCorrespondenceSampledPairs} (0 mismatches)
              </span>
            </div>
            <div className="p-2.5 bg-amber-950/20 border border-amber-500/30 rounded font-mono text-[11px] text-amber-200">
              {quotient.summary.compressionDisclaimer}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 font-mono text-[11px]">
              {quotient.summary.orbitSizePairs.map(([size, count]) => (
                <div key={size} className="p-2 bg-[#0B0F17] border border-slate-800 rounded">
                  <div className="text-slate-400">size {size}</div>
                  <div className="text-slate-100 font-semibold">{count} orbits</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800 font-mono text-[11px]">
              <label className="flex items-center gap-1.5 text-slate-300">
                From Orbit:
                <input
                  type="number"
                  min={0}
                  max={quotient.summary.classCount - 1}
                  value={selectedOrbitId}
                  onChange={(e) => setSelectedOrbitId(Math.max(0, Math.min(263, Number(e.target.value) || 0)))}
                  className="w-16 px-2 py-1 bg-[#0B0F17] border border-slate-700 rounded text-slate-100"
                />
              </label>
              <label className="flex items-center gap-1.5 text-slate-300">
                To Orbit:
                <input
                  type="number"
                  min={0}
                  max={quotient.summary.classCount - 1}
                  value={targetOrbitId}
                  onChange={(e) => setTargetOrbitId(Math.max(0, Math.min(263, Number(e.target.value) || 0)))}
                  className="w-16 px-2 py-1 bg-[#0B0F17] border border-slate-700 rounded text-slate-100"
                />
              </label>
              <span className={orbitReachability.reachableInQuotient ? 'text-emerald-300' : 'text-red-300'}>
                {orbitReachability.reachableInQuotient
                  ? `REACHABLE in ${orbitReachability.steps} step(s): ${orbitReachability.orbitPath.join(' → ')} (lifted=${String(orbitReachability.liftedExactWitnessExists)})`
                  : `UNREACHABLE in quotient (${orbitReachability.orbitPath.join(' → ')})`}
              </span>
            </div>
          </div>

          {/* WP4 Transformation Algebra Matrix */}
          <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <div className="font-semibold text-slate-100">
              WP4 — Bounded GF(2)¹⁴ Transformation Algebra ({transforms.length} Operators)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 pr-3">ID</th>
                    <th className="py-1.5 pr-3">Formula</th>
                    <th className="py-1.5 pr-3">Rank</th>
                    <th className="py-1.5 pr-3">|im| / |ker|</th>
                    <th className="py-1.5 pr-3">Inv</th>
                    <th className="py-1.5 pr-3">Fixed</th>
                    <th className="py-1.5 pr-3">Cycles</th>
                    <th className="py-1.5 pr-3">GL(3,2)</th>
                    <th className="py-1.5">Comm. A</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-200">
                  {transforms.map((t) => (
                    <tr key={t.id}>
                      <td className="py-1.5 pr-3 text-blue-300">{t.id}</td>
                      <td className="py-1.5 pr-3">{t.formula}</td>
                      <td className="py-1.5 pr-3">{t.linearRank}</td>
                      <td className="py-1.5 pr-3">{t.imageSize} / {t.kernelSize}</td>
                      <td className="py-1.5 pr-3">{t.invertible ? 'YES' : 'NO'}</td>
                      <td className="py-1.5 pr-3">{t.fixedPointCount}</td>
                      <td className="py-1.5 pr-3">{t.distinctCycleLengths.join(',')}</td>
                      <td className="py-1.5 pr-3">{t.equivariantUnderGL32 ? 'EQUIV' : 'NO'}</td>
                      <td className="py-1.5">{t.commutesWithA ? 'YES' : 'NO'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* WP4 Operator Monoid Explorer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {monoidReports ? (
              [monoidReports.monoidA, monoidReports.monoidCore].map((m) => (
                <div key={m.generatorIds.join(',')} className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2 font-mono">
                  <div className="flex items-center justify-between text-slate-100 font-semibold font-sans">
                    <span>Monoid ⟨{m.generatorIds.join(', ')}⟩</span>
                    <span className={`font-mono text-[11px] ${m.complete ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {m.complete ? 'COMPLETE CLOSURE' : 'TRUNCATED (BOUNDED)'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300">
                    elements={m.elementCount} (cap {m.maxElements}, maxDepth {m.maxDepth}) · invertible={m.invertibleCount} · idempotents={m.idempotentCount} · zero={String(m.zeroElementPresent)}
                  </div>
                  {m.truncationReason && (
                    <div className="text-[11px] text-amber-200">{m.truncationReason}</div>
                  )}
                  <div className="text-[10px] text-slate-500 break-all">digest: {m.monoidDigestSha256}</div>
                </div>
              ))
            ) : (
              <div className="md:col-span-2 bg-[#0E131D] border border-slate-800 rounded-lg p-4 text-slate-400 font-mono">
                Enumerating finite operator monoids over GF(2)¹⁴...
              </div>
            )}
          </div>

          {/* WP6 Explicit Abstract Research Dynamics & Information Metrics */}
          <div className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-100">
                WP6 — Abstract Research Dynamics & Information Quantities
              </span>
              <span className="font-mono text-[10px] text-amber-300">
                NON-PHYSICAL ABSTRACT MATH ONLY
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[11px]">
              {researchMetrics.map((m) => (
                <div key={m.metricId} className="p-2.5 bg-[#0B0F17] border border-slate-800 rounded space-y-1">
                  <div className="flex justify-between gap-2 text-slate-100">
                    <span>{m.name}</span>
                    <span className="text-blue-300">{m.value}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">unit: {m.unit} · {m.definition}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MathMazeView;
