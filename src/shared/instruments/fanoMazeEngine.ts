import {
  applyAutomorphism14,
  type FanoHeawoodFullAnalysis,
  hammingDistance14,
  popcount14,
  runFanoHeawoodFullAnalysis,
  stateToBits14,
} from './fanoHeawoodAutomaton.ts';
import {
  buildFanoQuotientAnalysis,
  type FanoQuotientAnalysis,
} from './fanoQuotientInstrument.ts';
import {
  buildTransformCatalogSync,
  type TransformationAnalysisRecord,
  type TransformId,
} from './fanoTransformationAlgebra.ts';

/**
 * WP5 & WP6 — Transformation-Based Constrained Math Maze Engine &
 * Abstract Research Dynamics / Information Metrics
 *
 * Explicit formal definitions:
 *   - States: x ∈ GF(2)^14 (0..16383)
 *   - Rooms: either individual states ('STATE_SPACE') or GL(3,2) equivalence classes ('ORBIT_QUOTIENT')
 *   - Doors: admissible linear/projection transformations (A, A+I, P_pts, P_lines)
 *   - Locks: invariant state predicates that must hold at every entered room
 *   - Portals: GL(3,2) symmetry operations
 *   - Keys: authorized state-changing affine operations (e.g., XOR e_0)
 *   - Goals: target state or target equivalence class
 *   - Solutions: replayable transformation certificates verified step-by-step
 *   - Unreachable goals: verified obstruction witnesses via bounded BFS
 *
 * All metrics are explicitly abstract mathematical quantities — never assigned
 * physical interpretations (energy, mass, temperature, spacetime, etc.).
 */

export const FANO_MAZE_CERT_SCHEMA = 'uor.foundry.fano-maze-certificate.v1' as const;

export type MazeRoomMode = 'STATE_SPACE' | 'ORBIT_QUOTIENT';

export type MazeLockId =
  | 'NONE'
  | 'NON_ZERO'
  | 'MAX_WEIGHT_8'
  | 'MAX_WEIGHT_10'
  | 'AT_LEAST_ONE_POINT';

export interface MazeActionSpec {
  readonly actionId: string;
  readonly kind: 'DOOR' | 'PORTAL' | 'KEY';
  readonly label: string;
  readonly description: string;
  readonly transformId?: TransformId;
  readonly automorphismIndex?: number;
  readonly xorMask?: number;
  readonly reversible: boolean;
}

export interface MazePuzzleDefinition {
  readonly puzzleId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly roomMode: MazeRoomMode;
  readonly startState: number;
  readonly goalState?: number;
  readonly goalOrbitId?: number;
  readonly lockId: MazeLockId;
  readonly lockLabel: string;
  readonly allowedActions: readonly MazeActionSpec[];
  readonly maxBfsDepth: number;
  readonly maxBfsExpanded: number;
  readonly expectSolvable: boolean;
}

export interface MazeStepRecord {
  readonly stepIndex: number;
  readonly actionId: string;
  readonly actionKind: MazeActionSpec['kind'];
  readonly actionLabel: string;
  readonly fromState: number;
  readonly toState: number;
  readonly fromOrbitId: number;
  readonly toOrbitId: number;
  readonly hammingVelocityBitsPerStep: number;
  readonly discreteAccelerationBitsPerStep2: number | null;
  readonly operatorRank: number;
  readonly informationContractionBits: number;
  readonly reversibleStep: boolean;
}

export interface MazeBfsVerification {
  readonly puzzleId: string;
  readonly solvable: boolean;
  readonly truncated: boolean;
  readonly minimumPathLength: number | null;
  readonly shortestActionSequence: readonly string[];
  readonly expandedNodes: number;
  readonly obstructionWitness?: string;
}

export interface MazeCertificate {
  readonly schema: typeof FANO_MAZE_CERT_SCHEMA;
  readonly puzzleId: string;
  readonly roomMode: MazeRoomMode;
  readonly startState: number;
  readonly endState: number;
  readonly endOrbitId: number;
  readonly lockId: MazeLockId;
  readonly solved: boolean;
  readonly stepCount: number;
  readonly optimalStepCount: number | null;
  readonly actionSequence: readonly string[];
  readonly steps: readonly MazeStepRecord[];
  readonly exportedAt: string;
  readonly disclaimer: 'ABSTRACT_MATH_CERTIFICATE_BROWSER_LOCAL_NOT_EXTERNAL_ATTESTATION';
}

export interface ResearchDynamicMetricDefinition {
  readonly metricId: string;
  readonly name: string;
  readonly value: string;
  readonly unit: string;
  readonly classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL';
  readonly definition: string;
}

export function evaluateMazeLock(lockId: MazeLockId, state: number): boolean {
  const x = state & 0x3fff;
  switch (lockId) {
    case 'NONE':
      return true;
    case 'NON_ZERO':
      return x !== 0;
    case 'MAX_WEIGHT_8':
      return popcount14(x) <= 8;
    case 'MAX_WEIGHT_10':
      return popcount14(x) <= 10;
    case 'AT_LEAST_ONE_POINT':
      return (x & 0x7f) !== 0;
  }
}

export function applyMazeAction(
  state: number,
  action: MazeActionSpec,
  base: FanoHeawoodFullAnalysis,
  transformMap: ReadonlyMap<TransformId, TransformationAnalysisRecord>
): number {
  const x = state & 0x3fff;
  if (action.kind === 'PORTAL' && action.automorphismIndex !== undefined) {
    const auto = base.automorphisms[action.automorphismIndex];
    return auto ? applyAutomorphism14(x, auto) : x;
  }
  if (action.kind === 'KEY' && action.xorMask !== undefined) {
    return (x ^ action.xorMask) & 0x3fff;
  }
  if (action.transformId) {
    const rec = transformMap.get(action.transformId);
    if (rec) return rec.nextStateTable[x];
  }
  return x;
}

export function isMazeGoalReached(
  puzzle: MazePuzzleDefinition,
  state: number,
  base: FanoHeawoodFullAnalysis
): boolean {
  const x = state & 0x3fff;
  if (puzzle.roomMode === 'ORBIT_QUOTIENT' && puzzle.goalOrbitId !== undefined) {
    return base.orbitIdTable[x] === puzzle.goalOrbitId;
  }
  return puzzle.goalState !== undefined && x === (puzzle.goalState & 0x3fff);
}

export function getActionOperatorMetrics(
  action: MazeActionSpec,
  transformMap: ReadonlyMap<TransformId, TransformationAnalysisRecord>
): { rank: number; contractionBits: number } {
  if (action.kind === 'PORTAL' || action.kind === 'KEY') {
    return { rank: 14, contractionBits: 0 };
  }
  if (action.transformId) {
    const rec = transformMap.get(action.transformId);
    if (rec) {
      const contractionBits = Number((14 - rec.linearRank).toFixed(4));
      return { rank: rec.linearRank, contractionBits };
    }
  }
  return { rank: 14, contractionBits: 0 };
}

/**
 * Exhaustively verifies puzzle solvability and exact minimum path length via
 * BFS under the puzzle's exact room mode, doors, portals, keys, and lock invariant.
 */
export function verifyMazePuzzleBfs(
  puzzle: MazePuzzleDefinition,
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis(),
  transformMap?: ReadonlyMap<TransformId, TransformationAnalysisRecord>
): MazeBfsVerification {
  const tMap =
    transformMap ??
    new Map(buildTransformCatalogSync(base).map((t) => [t.id, t] as const));

  const keyOf = (s: number) =>
    puzzle.roomMode === 'ORBIT_QUOTIENT' ? base.orbitIdTable[s & 0x3fff] : s & 0x3fff;

  const start = puzzle.startState & 0x3fff;
  if (!evaluateMazeLock(puzzle.lockId, start)) {
    return {
      puzzleId: puzzle.puzzleId,
      solvable: false,
      truncated: false,
      minimumPathLength: null,
      shortestActionSequence: [],
      expandedNodes: 0,
      obstructionWitness: `Start state ${start} violates lock invariant "${puzzle.lockId}".`,
    };
  }
  if (isMazeGoalReached(puzzle, start, base)) {
    return {
      puzzleId: puzzle.puzzleId,
      solvable: true,
      truncated: false,
      minimumPathLength: 0,
      shortestActionSequence: [],
      expandedNodes: 1,
    };
  }

  const visited = new Set<number>([keyOf(start)]);
  const queue: { state: number; seq: string[]; depth: number }[] = [
    { state: start, seq: [], depth: 0 },
  ];
  let expandedNodes = 0;
  let truncated = false;
  let head = 0;

  while (head < queue.length) {
    const curr = queue[head++];
    expandedNodes += 1;
    if (expandedNodes > puzzle.maxBfsExpanded) {
      truncated = true;
      break;
    }
    if (curr.depth >= puzzle.maxBfsDepth) {
      truncated = true;
      continue;
    }
    for (const action of puzzle.allowedActions) {
      const next = applyMazeAction(curr.state, action, base, tMap);
      if (!evaluateMazeLock(puzzle.lockId, next)) continue;
      if (isMazeGoalReached(puzzle, next, base)) {
        return {
          puzzleId: puzzle.puzzleId,
          solvable: true,
          truncated: false,
          minimumPathLength: curr.depth + 1,
          shortestActionSequence: [...curr.seq, action.actionId],
          expandedNodes,
        };
      }
      const nextKey = keyOf(next);
      if (!visited.has(nextKey)) {
        visited.add(nextKey);
        queue.push({ state: next, seq: [...curr.seq, action.actionId], depth: curr.depth + 1 });
      }
    }
  }

  const goalDesc =
    puzzle.roomMode === 'ORBIT_QUOTIENT'
      ? `orbit #${puzzle.goalOrbitId}`
      : `state ${puzzle.goalState} (${stateToBits14(puzzle.goalState ?? 0)})`;

  return {
    puzzleId: puzzle.puzzleId,
    solvable: false,
    truncated,
    minimumPathLength: null,
    shortestActionSequence: [],
    expandedNodes,
    obstructionWitness: truncated
      ? `Search bounded (expanded=${expandedNodes}, maxDepth=${puzzle.maxBfsDepth}) without reaching ${goalDesc}; result is INCOMPLETE.`
      : `Exhaustive search over all ${visited.size} reachable ${puzzle.roomMode === 'ORBIT_QUOTIENT' ? 'orbit classes' : 'states'} under lock "${puzzle.lockId}" proved ${goalDesc} is UNREACHABLE.`,
  };
}

/** Replays a sequence of actionIds strictly against puzzle rules to verify a certificate. */
export function replayAndVerifyMazeCertificate(
  puzzle: MazePuzzleDefinition,
  actionSequence: readonly string[],
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis(),
  transformMap?: ReadonlyMap<TransformId, TransformationAnalysisRecord>,
  optimalStepCount: number | null = null
): { valid: boolean; certificate: MazeCertificate; failureReason?: string } {
  const tMap =
    transformMap ??
    new Map(buildTransformCatalogSync(base).map((t) => [t.id, t] as const));
  const actionMap = new Map(puzzle.allowedActions.map((a) => [a.actionId, a]));

  let curr = puzzle.startState & 0x3fff;
  let prevVel: number | null = null;
  const steps: MazeStepRecord[] = [];
  let failureReason: string | undefined;

  for (let i = 0; i < actionSequence.length; i += 1) {
    const id = actionSequence[i];
    const action = actionMap.get(id);
    if (!action) {
      failureReason = `Action "${id}" at step ${i + 1} is not permitted in puzzle "${puzzle.puzzleId}".`;
      break;
    }
    const next = applyMazeAction(curr, action, base, tMap);
    if (!evaluateMazeLock(puzzle.lockId, next)) {
      failureReason = `Step ${i + 1} (${action.label}) entered state ${next}, violating lock "${puzzle.lockId}".`;
      break;
    }
    const vel = hammingDistance14(curr, next);
    const accel = prevVel === null ? null : vel - prevVel;
    const opMetrics = getActionOperatorMetrics(action, tMap);
    steps.push({
      stepIndex: i + 1,
      actionId: action.actionId,
      actionKind: action.kind,
      actionLabel: action.label,
      fromState: curr,
      toState: next,
      fromOrbitId: base.orbitIdTable[curr],
      toOrbitId: base.orbitIdTable[next],
      hammingVelocityBitsPerStep: vel,
      discreteAccelerationBitsPerStep2: accel,
      operatorRank: opMetrics.rank,
      informationContractionBits: opMetrics.contractionBits,
      reversibleStep: action.reversible,
    });
    prevVel = vel;
    curr = next;
  }

  const solved = !failureReason && isMazeGoalReached(puzzle, curr, base);
  const cert: MazeCertificate = {
    schema: FANO_MAZE_CERT_SCHEMA,
    puzzleId: puzzle.puzzleId,
    roomMode: puzzle.roomMode,
    startState: puzzle.startState,
    endState: curr,
    endOrbitId: base.orbitIdTable[curr],
    lockId: puzzle.lockId,
    solved,
    stepCount: steps.length,
    optimalStepCount,
    actionSequence: steps.map((s) => s.actionId),
    steps,
    exportedAt: new Date().toISOString(),
    disclaimer: 'ABSTRACT_MATH_CERTIFICATE_BROWSER_LOCAL_NOT_EXTERNAL_ATTESTATION',
  };

  return { valid: !failureReason && solved, certificate: cert, failureReason };
}

export function buildCanonicalMazePuzzles(
  base: FanoHeawoodFullAnalysis = runFanoHeawoodFullAnalysis(),
  quotient: FanoQuotientAnalysis = buildFanoQuotientAnalysis(base)
): MazePuzzleDefinition[] {
  const g7 = base.automorphisms.find((a) => {
    if (a.index === 0) return false;
    let c = Array.from({ length: 14 }, (_, i) => i);
    for (let k = 1; k <= 7; k += 1) {
      c = c.map((v) => a.coordPerm[v]);
      if (c.every((v, i) => v === i)) return k === 7;
    }
    return false;
  }) ?? base.automorphisms[1];

  const doorA: MazeActionSpec = {
    actionId: 'DOOR_A',
    kind: 'DOOR',
    label: 'Door: A·x',
    description: 'Heawood parity operator (rank 8, non-invertible).',
    transformId: 'A',
    reversible: false,
  };
  const doorAPlusI: MazeActionSpec = {
    actionId: 'DOOR_A_PLUS_I',
    kind: 'DOOR',
    label: 'Door: (A+I)·x',
    description: 'Parity + self-state operator over GF(2).',
    transformId: 'A_PLUS_I',
    reversible: false,
  };
  const doorPPts: MazeActionSpec = {
    actionId: 'DOOR_P_PTS',
    kind: 'DOOR',
    label: 'Door: P_pts',
    description: 'Project onto point coordinates p0..p6 (rank 7).',
    transformId: 'P_PTS',
    reversible: false,
  };
  const portalG7: MazeActionSpec = {
    actionId: `PORTAL_G${g7.index}`,
    kind: 'PORTAL',
    label: `Portal: g#${g7.index}`,
    description: 'Order-7 GL(3,2) symmetry automorphism (preserves orbits & rank).',
    automorphismIndex: g7.index,
    reversible: true,
  };
  const keyP0: MazeActionSpec = {
    actionId: 'KEY_XOR_P0',
    kind: 'KEY',
    label: 'Key: ⊕ p0',
    description: 'Authorized affine toggle of point bit p0.',
    xorMask: 1,
    reversible: true,
  };

  // Puzzle 1: Exact deterministic state collapse to recurrent fixed point 0
  const p1Goal = 0;

  // Puzzle 2: Symmetry-portal navigation to exact state reachable via g7(A(1))
  const a1 = base.nextStateTable[1];
  const p2Goal = applyAutomorphism14(a1, g7);

  // Puzzle 3: Orbit quotient goal (reach target equivalence class of A(1) without caring about individual orbit member)
  const p3GoalOrbit = base.orbitIdTable[a1];

  // Puzzle 4: Lock-constrained navigation using Key + Door + Portal to hit fixed point #2 (0x3fff)
  const fixed2 = base.dynamics.fixedPoints[1] ?? 0x3fff;
  const p4Start = 1;
  const p4Goal = base.nextStateTable[applyAutomorphism14(1 ^ 1, g7) === 0 ? fixed2 : fixed2];
  // Compute a guaranteed reachable state via P_pts(A(1)) or A(g7(1) ^ 1)
  const p4Target = base.nextStateTable[applyAutomorphism14(1, g7) ^ 1];

  // Puzzle 5: Verified IMPOSSIBILITY / OBSTRUCTION puzzle (reach Garden-of-Eden state 1 from state 0 using only linear non-invertible doors A and P_pts!)
  const p5Goal = 1;

  void quotient;
  void p4Goal;

  return [
    {
      puzzleId: 'MAZE-01-PARITY-SINK',
      title: '1. Parity Contraction to Zero',
      subtitle: 'Collapse even-weight point pair (p0+p1 = state 3) into the zero attractor in 2 steps via Door A.',
      roomMode: 'STATE_SPACE',
      startState: 3,
      goalState: p1Goal,
      lockId: 'NONE',
      lockLabel: 'Unlocked (all states admissible)',
      allowedActions: [doorA],
      maxBfsDepth: 8,
      maxBfsExpanded: 512,
      expectSolvable: true,
    },
    {
      puzzleId: 'MAZE-02-SYMMETRY-PORTAL',
      title: '2. Equivariant Portal Jump',
      subtitle: 'Reach an exact target line-parity configuration by combining Door A and a GL(3,2) Portal.',
      roomMode: 'STATE_SPACE',
      startState: 1,
      goalState: p2Goal,
      lockId: 'MAX_WEIGHT_8',
      lockLabel: 'Weight ≤ 8 bits at every room',
      allowedActions: [doorA, portalG7, doorPPts],
      maxBfsDepth: 8,
      maxBfsExpanded: 2048,
      expectSolvable: true,
    },
    {
      puzzleId: 'MAZE-03-ORBIT-CLASS',
      title: '3. Quotient Class Reachability',
      subtitle: 'Navigate in V/GL(3,2) room mode: reach target equivalence class regardless of exact orbit member.',
      roomMode: 'ORBIT_QUOTIENT',
      startState: 1,
      goalOrbitId: p3GoalOrbit,
      lockId: 'NON_ZERO',
      lockLabel: 'Non-zero state invariant (x ≠ 0)',
      allowedActions: [doorA, doorAPlusI, portalG7],
      maxBfsDepth: 8,
      maxBfsExpanded: 1024,
      expectSolvable: true,
    },
    {
      puzzleId: 'MAZE-04-KEY-AND-DOOR',
      title: '4. Keyed Affine Transition',
      subtitle: 'Use the authorized Key (⊕ p0), Portal g, and Door A to synthesize a specific target vector.',
      roomMode: 'STATE_SPACE',
      startState: p4Start,
      goalState: p4Target,
      lockId: 'MAX_WEIGHT_10',
      lockLabel: 'Weight ≤ 10 bits at every room',
      allowedActions: [keyP0, portalG7, doorA, doorAPlusI],
      maxBfsDepth: 6,
      maxBfsExpanded: 4096,
      expectSolvable: true,
    },
    {
      puzzleId: 'MAZE-05-GOE-OBSTRUCTION',
      title: '5. Impossible Goal (Garden-of-Eden Witness)',
      subtitle: 'Attempt to reach Garden-of-Eden state p0 from 0 using only Doors A & P_pts (no key). Proven unreachable!',
      roomMode: 'STATE_SPACE',
      startState: 0,
      goalState: p5Goal,
      lockId: 'NONE',
      lockLabel: 'Unlocked (proves structural impossibility)',
      allowedActions: [doorA, doorPPts],
      maxBfsDepth: 8,
      maxBfsExpanded: 1024,
      expectSolvable: false,
    },
  ];
}

/**
 * WP6 — Explicit abstract mathematical dynamics & information metrics table
 * with exact units and non-physical disclaimers.
 */
export function buildResearchDynamicsMetrics(params: {
  state: number;
  base: FanoHeawoodFullAnalysis;
  lastStep?: MazeStepRecord | null;
  historySteps?: readonly MazeStepRecord[];
  activeTransform?: TransformationAnalysisRecord;
}): readonly ResearchDynamicMetricDefinition[] {
  const { state, base, lastStep, historySteps = [], activeTransform } = params;
  const x = state & 0x3fff;
  const nx = base.nextStateTable[x];
  const nnx = base.nextStateTable[nx];
  const velA = hammingDistance14(x, nx);
  const velANext = hammingDistance14(nx, nnx);
  const accelA = velANext - velA;
  const orb = base.orbitIdTable[x];
  const nextOrb = base.orbitIdTable[nx];
  const opRank = activeTransform ? activeTransform.linearRank : base.matrices.rankA;
  const infoContraction = 14 - opRank;
  const isReversible = activeTransform ? activeTransform.invertible : false;
  const inDeg = base.inDegreeTable[x];

  return [
    {
      metricId: 'METRIC-STATE-VEC',
      name: 'State Vector x',
      value: `${x} (${stateToBits14(x)})`,
      unit: 'element of GF(2)^14',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: '14-bit binary vector encoding 7 Fano points (bits 0..6) and 7 lines (bits 7..13).',
    },
    {
      metricId: 'METRIC-HAMMING-VEL',
      name: 'Hamming Velocity',
      value: String(lastStep ? lastStep.hammingVelocityBitsPerStep : velA),
      unit: 'bits / step',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: 'Hamming distance d_H(x(t), x(t+1)) = wt(x(t) ⊕ x(t+1)) per discrete transition.',
    },
    {
      metricId: 'METRIC-DISCRETE-ACCEL',
      name: 'Discrete Acceleration',
      value: String(
        lastStep
          ? (lastStep.discreteAccelerationBitsPerStep2 ?? 'N/A (step 1)')
          : accelA
      ),
      unit: 'bits / step²',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: 'First forward difference of Hamming velocity: v(t+1) − v(t).',
    },
    {
      metricId: 'METRIC-ORBIT-TRANS',
      name: 'Orbit Transition',
      value: lastStep
        ? `#${lastStep.fromOrbitId} → #${lastStep.toOrbitId}`
        : `#${orb} → #${nextOrb}`,
      unit: 'GL(3,2) class ID',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: 'Equivalence class transition under the equivariant action on V/GL(3,2).',
    },
    {
      metricId: 'METRIC-RANK-EVOL',
      name: 'Operator Rank',
      value: `${opRank} / 14`,
      unit: 'GF(2) dimension',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: 'Dimension of the image subspace im(T) over GF(2) for the selected linear operator.',
    },
    {
      metricId: 'METRIC-INFO-CONTRACT',
      name: 'Information Contraction',
      value: String(infoContraction),
      unit: 'bits / step (log2)',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: 'Exact kernel dimension dim(ker(T)) = log2(|V| / |im(T)|) for uniform finite state counting.',
    },
    {
      metricId: 'METRIC-REVERSIBILITY',
      name: 'Reversibility',
      value: isReversible ? 'INVERTIBLE (1-to-1)' : `NON-INVERTIBLE (in-deg=${inDeg})`,
      unit: 'bijectivity flag',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: 'Whether the transformation admits a unique inverse on all 16,384 states.',
    },
    {
      metricId: 'METRIC-SEQ-LEN',
      name: 'Recorded Sequence',
      value: `${historySteps.length} step(s)`,
      unit: 'discrete transitions',
      classification: 'ABSTRACT_MATH_QUANTITY_NOT_PHYSICAL',
      definition: 'Count of recorded transformation steps in the active maze or replay sequence.',
    },
  ];
}
