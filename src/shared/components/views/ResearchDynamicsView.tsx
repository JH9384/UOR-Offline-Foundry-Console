import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle } from 'lucide-react';
import {
  computeEcaDynamicsDescriptor,
  validateResearchDynamicsDescriptor,
} from '../../contracts/researchDynamics';
import {
  createCenteredImpulseState,
  type EcaBoundaryCondition,
  runElementaryCa,
} from '../../instruments/elementaryCellularAutomaton';

export const ResearchDynamicsView: React.FC = () => {
  const [rule, setRule] = useState(184);
  const [boundary, setBoundary] = useState<EcaBoundaryCondition>('PERIODIC');

  const dynamics = useMemo(() => {
    const result = runElementaryCa({
      rule,
      width: 25,
      generations: 24,
      boundary,
      initialState:
        rule === 184 ? '1011001001110001010100100' : createCenteredImpulseState(25),
    });
    const desc = computeEcaDynamicsDescriptor(result);
    const check = validateResearchDynamicsDescriptor(desc);
    return { desc, check };
  }, [rule, boundary]);

  const sections = [
    dynamics.desc.stateVectors,
    dynamics.desc.transformationSequence,
    dynamics.desc.discreteVelocity,
    dynamics.desc.discreteAcceleration,
    dynamics.desc.rotationAndOrientation,
    dynamics.desc.symmetryAndOrbits,
    dynamics.desc.convergence,
    dynamics.desc.informationMeasures,
    dynamics.desc.uncertainty,
  ];

  return (
    <div className="space-y-6" data-testid="research-dynamics-view">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-display font-semibold text-slate-100">
            Research Dynamics
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Typed descriptors with explicit mathematical definitions, coordinate systems, and strict separation of abstract research metrics from physical quantities.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <select
            value={rule}
            onChange={(e) => setRule(Number(e.target.value))}
            aria-label="Select ECA rule for dynamics"
            className="px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100"
          >
            <option value={30}>Rule 30 (Chaotic / Non-conserving)</option>
            <option value={90}>Rule 90 (Symmetric Additive)</option>
            <option value={110}>Rule 110 (Complex)</option>
            <option value={184}>Rule 184 (Conserving)</option>
          </select>
          <select
            value={boundary}
            onChange={(e) => setBoundary(e.target.value as EcaBoundaryCondition)}
            aria-label="Select boundary condition"
            className="px-2.5 py-1.5 bg-[#0B0F17] border border-slate-700 rounded text-slate-100"
          >
            <option value="PERIODIC">PERIODIC</option>
            <option value="FIXED_ZERO">FIXED_ZERO</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="p-4 bg-[#0E131D] border border-slate-800 rounded-lg space-y-1">
          <div className="font-mono text-slate-500 uppercase text-[10px]">Orientation & Symmetry</div>
          <div className="font-mono text-slate-100">{dynamics.desc.rotationAndOrientation.orientationClass}</div>
          <div className="text-slate-400">
            reflectionInvariant: {String(dynamics.desc.symmetryAndOrbits.spatialReflectionInvariant)}
          </div>
        </div>
        <div className="p-4 bg-[#0E131D] border border-slate-800 rounded-lg space-y-1">
          <div className="font-mono text-slate-500 uppercase text-[10px]">Convergence & Orbit</div>
          <div className="font-mono text-slate-100">{dynamics.desc.convergence.status}</div>
          <div className="text-slate-400">
            {dynamics.desc.symmetryAndOrbits.orbitCycleDetected
              ? `transient=${dynamics.desc.symmetryAndOrbits.transientLength}, period=${dynamics.desc.symmetryAndOrbits.periodLength}`
              : 'No cycle within horizon'}
          </div>
        </div>
        <div className="p-4 bg-[#0E131D] border border-slate-800 rounded-lg space-y-1">
          <div className="font-mono text-slate-500 uppercase text-[10px]">Discrete Velocity Max</div>
          <div className="font-mono text-slate-100 tabular-nums">
            {dynamics.desc.discreteVelocity.maxMagnitude} flips / gen
          </div>
          <div className="text-slate-400">
            Schema check: {dynamics.check.valid ? 'PASS' : 'FAIL'}
          </div>
        </div>
      </div>

      {dynamics.desc.counterexamplesAndObstructions.length > 0 && (
        <div className="p-4 bg-amber-950/30 border border-amber-500/30 rounded-lg space-y-2 text-xs text-amber-200">
          <div className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            Preserved Counterexamples & Obstructions
          </div>
          {dynamics.desc.counterexamplesAndObstructions.map((o) => (
            <div key={o.obstructionId} className="font-mono">
              [{o.witnessCoordinate}] {o.summary} (claim: {o.claimRef})
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sections.map((sec) => (
          <div
            key={sec.name}
            className="bg-[#0E131D] border border-slate-800 rounded-lg p-4 space-y-2 text-xs"
          >
            <div className="flex items-center gap-1.5 font-semibold text-slate-100">
              <Activity className="w-3.5 h-3.5 text-blue-400 shrink-0" aria-hidden="true" />
              {sec.name}
            </div>
            <div className="font-mono text-[11px] text-blue-300 break-words">
              {sec.mathematicalDefinition}
            </div>
            <div className="text-slate-400">
              <span className="text-slate-500">Coord: </span>{sec.coordinateSystem}
            </div>
            <div className="text-slate-400">
              <span className="text-slate-500">Units: </span>{sec.units}
            </div>
            <div className="font-mono text-[10px] text-emerald-300">
              {sec.quantityKind}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
export default ResearchDynamicsView;
