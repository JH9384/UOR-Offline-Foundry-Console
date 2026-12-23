#!/usr/bin/env node
/**
 * Mandatory TS <-> Python 3 Cross-Validation Runner for the
 * Fano-Heawood GF(2)^14 Graph Parity Automaton (16,384 states, 168 automorphisms).
 * Writes docs/evidence/fano_heawood_cross_validation_manifest.json.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildFanoHeawoodEvidenceManifest,
  runFanoHeawoodFullAnalysis,
} from '../src/shared/instruments/fanoHeawoodAutomaton.ts';
import { FANO_SOURCE_PIN } from '../src/shared/instruments/fanoPlaneInstrument.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function main() {
  const analysis = runFanoHeawoodFullAnalysis(true);
  const tsManifest = await buildFanoHeawoodEvidenceManifest(analysis);

  const pyRaw = execFileSync(
    'python3',
    [resolve(rootDir, 'scripts/fano_heawood_reference_engine.py')],
    { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }
  );
  const pyManifest = JSON.parse(pyRaw);

  const checks = [
    {
      name: 'inputDigestSha256',
      passed: tsManifest.inputDigestSha256 === pyManifest.inputDigestSha256,
      ts: tsManifest.inputDigestSha256,
      py: pyManifest.inputDigestSha256,
    },
    {
      name: 'transitionsDigestSha256_16384_states',
      passed: tsManifest.transitionsDigestSha256 === pyManifest.transitionsDigestSha256,
      ts: tsManifest.transitionsDigestSha256,
      py: pyManifest.transitionsDigestSha256,
    },
    {
      name: 'orbitsDigestSha256_168_automorphisms',
      passed: tsManifest.orbitsDigestSha256 === pyManifest.orbitsDigestSha256,
      ts: tsManifest.orbitsDigestSha256,
      py: pyManifest.orbitsDigestSha256,
    },
    {
      name: 'outputDigestSha256',
      passed: tsManifest.outputDigestSha256 === pyManifest.outputDigestSha256,
      ts: tsManifest.outputDigestSha256,
      py: pyManifest.outputDigestSha256,
    },
    {
      name: 'allAnalyticalHypothesesHold',
      passed: analysis.allHypothesesHold === true && analysis.obstructions.length === 0,
      ts: analysis.allHypothesesHold,
      py: pyManifest.matrices.rankB === 4 && pyManifest.matrices.rankA === 8 && pyManifest.matrices.rankA2 === 2 && pyManifest.matrices.a4EqualsA2 === true,
    },
    {
      name: 'equivarianceAll168Automorphisms',
      passed:
        tsManifest.symmetry.equivarianceAll16384Holds === true &&
        pyManifest.symmetry.equivarianceAll14BasisHolds === true,
      ts: tsManifest.symmetry.equivarianceViolations,
      py: pyManifest.symmetry.equivarianceViolations,
    },
  ];

  const allPassed = checks.every((c) => c.passed);
  const outPath = resolve(rootDir, 'docs/evidence/fano_heawood_cross_validation_manifest.json');
  mkdirSync(dirname(outPath), { recursive: true });

  const artifact = {
    schema: 'uor.foundry.fano-heawood-cross-validation.v1',
    generatedAt: new Date().toISOString(),
    sourcePin: FANO_SOURCE_PIN,
    status: allPassed ? 'PASS' : 'FAIL',
    checksPassed: checks.filter((c) => c.passed).length,
    totalChecks: checks.length,
    hypotheses: analysis.hypotheses,
    obstructions: analysis.obstructions,
    matrices: tsManifest.matrices,
    dynamics: tsManifest.dynamics,
    symmetry: tsManifest.symmetry,
    digests: {
      inputDigestSha256: tsManifest.inputDigestSha256,
      transitionsDigestSha256: tsManifest.transitionsDigestSha256,
      orbitsDigestSha256: tsManifest.orbitsDigestSha256,
      outputDigestSha256: tsManifest.outputDigestSha256,
    },
    checks,
  };

  writeFileSync(outPath, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');

  if (!allPassed) {
    console.error('Fano-Heawood cross-validation FAILED:', JSON.stringify(checks, null, 2));
    process.exit(1);
  }
  console.log(
    `Fano-Heawood cross-validation PASS (${artifact.checksPassed}/${artifact.totalChecks}) — ` +
      `rank(B)=${artifact.matrices.rankB}, rank(A)=${artifact.matrices.rankA}, rank(A2)=${artifact.matrices.rankA2}, ` +
      `im=${artifact.dynamics.imageSize}, ker=${artifact.dynamics.kernelSize}, GoE=${artifact.dynamics.gardenOfEdenCount}, ` +
      `orbits=${artifact.symmetry.orbitCount}, outputDigestSha256=${artifact.digests.outputDigestSha256}`
  );
}

await main();
