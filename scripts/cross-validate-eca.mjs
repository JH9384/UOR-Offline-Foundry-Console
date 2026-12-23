import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildEcaEvidenceManifest,
  compareEcaEngineManifests,
  runElementaryCa,
} from '../src/shared/instruments/elementaryCellularAutomaton.ts';
import { ECA_REFERENCE_TEST_VECTORS } from '../src/shared/data/ecaTestVectors.ts';

async function main() {
  const payload = ECA_REFERENCE_TEST_VECTORS.map((v) => ({
    vectorId: v.vectorId,
    config: v.config,
  }));

  const pythonRaw = execFileSync(
    'python3',
    [path.resolve('scripts/eca_reference_engine.py'), '--batch-json'],
    {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    }
  );
  const pythonResults = JSON.parse(pythonRaw);
  const pyById = new Map(pythonResults.map((r) => [r.vectorId, r.manifest]));

  const comparisons = [];
  let allMatched = true;

  for (const vec of ECA_REFERENCE_TEST_VECTORS) {
    const tsResult = runElementaryCa(vec.config);
    const tsManifest = await buildEcaEvidenceManifest(tsResult);
    const pyManifest = pyById.get(vec.vectorId);
    if (!pyManifest) {
      throw new Error(`Missing Python manifest for vector "${vec.vectorId}".`);
    }
    const cmp = compareEcaEngineManifests(tsManifest, pyManifest);
    if (!cmp.reproduced) allMatched = false;
    comparisons.push({
      vectorId: vec.vectorId,
      category: vec.category,
      description: vec.description,
      comparison: cmp,
      tsManifest,
      pyManifest,
    });
  }

  const outDir = path.resolve('docs/evidence');
  fs.mkdirSync(outDir, { recursive: true });
  const artifact = {
    schema: 'uor.foundry.eca-cross-validation.v1',
    generatedAt: new Date().toISOString(),
    qualifiedExternalRuntime: false,
    note: 'Actual independent execution comparison of TypeScript (Node) and Python 3 reference engines inside the build environment. Does NOT claim Mac Studio, Windmill, SurfSense, LM Studio, or quantum runtime qualification.',
    vectorCount: comparisons.length,
    allVectorsReproduced: allMatched,
    comparisons,
  };
  const outPath = path.join(outDir, 'eca_cross_validation_manifest.json');
  fs.writeFileSync(outPath, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');

  if (!allMatched) {
    console.error('ECA CROSS-VALIDATION FAILED: one or more vectors mismatched.');
    process.exit(1);
  }
  console.log(`ECA CROSS-VALIDATION PASS: ${comparisons.length}/${comparisons.length} vectors matched identically.`);
  console.log(`Artifact written to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
