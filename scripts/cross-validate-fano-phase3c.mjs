import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildFanoQuotientAnalysis,
  buildFanoQuotientEvidenceManifest,
} from '../src/shared/instruments/fanoQuotientInstrument.ts';
import {
  runTransformationAlgebraAnalysis,
} from '../src/shared/instruments/fanoTransformationAlgebra.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function assertEqual(label, a, b) {
  const sa = JSON.stringify(a);
  const sb = JSON.stringify(b);
  if (sa !== sb) {
    throw new Error(`CROSS-VALIDATION MISMATCH [${label}]: TS=${sa} vs PY=${sb}`);
  }
  console.log(`  PASS: ${label} -> ${sa}`);
}

async function main() {
  console.log('Running UOR Foundry Phase 3C TS <-> Python 3 cross-validation...');
  const qAnalysis = buildFanoQuotientAnalysis();
  const qManifest = await buildFanoQuotientEvidenceManifest(qAnalysis);
  const algebra = await runTransformationAlgebraAnalysis();

  const pyRaw = execFileSync(
    'python3',
    [resolve(rootDir, 'scripts/fano_phase3c_reference_engine.py')],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }
  );
  const py = JSON.parse(pyRaw);

  // WP3 checks
  assertEqual('quotient.classCount', qManifest.summary.classCount, py.quotient.classCount);
  assertEqual('quotient.orbitSizePairs', qManifest.summary.orbitSizePairs, py.quotient.orbitSizePairs);
  assertEqual('quotient.inducedEvolutionWellDefinedAll16384', qManifest.summary.inducedEvolutionWellDefinedAll16384, py.quotient.inducedEvolutionWellDefinedAll16384);
  assertEqual('quotient.quotientImageCount', qManifest.summary.quotientImageCount, py.quotient.quotientImageCount);
  assertEqual('quotient.quotientGardenOfEdenCount', qManifest.summary.quotientGardenOfEdenCount, py.quotient.quotientGardenOfEdenCount);
  assertEqual('quotient.reachabilityCorrespondenceSampledPairs', qManifest.summary.reachabilityCorrespondenceSampledPairs, py.quotient.reachabilityCorrespondenceSampledPairs);
  assertEqual('quotient.reachabilityCorrespondenceHolds', qManifest.summary.reachabilityCorrespondenceHolds, py.quotient.reachabilityCorrespondenceHolds);
  assertEqual('quotient.classTableDigestSha256', qManifest.classTableDigestSha256, py.quotient.classTableDigestSha256);
  assertEqual('quotient.outputDigestSha256', qManifest.outputDigestSha256, py.quotient.outputDigestSha256);

  // WP4 checks — all 10 named transforms
  const tsTransforms = algebra.transforms.map((t) => ({
    id: t.id,
    linearRank: t.linearRank,
    kernelSize: t.kernelSize,
    imageSize: t.imageSize,
    invertible: t.invertible,
    fixedPointCount: t.fixedPointCount,
    periodTwoCycleCount: t.periodTwoCycleCount,
    distinctCycleLengths: t.distinctCycleLengths,
    maxTransientLength: t.maxTransientLength,
    preservesTotalWeight: t.preservesTotalWeight,
    preservesPointLineWeights: t.preservesPointLineWeights,
    commutesWithA: t.commutesWithA,
    equivariantUnderGL32: t.equivariantUnderGL32,
  }));
  assertEqual('algebra.transforms[10]', tsTransforms.length, py.transforms.length);
  for (let i = 0; i < tsTransforms.length; i += 1) {
    assertEqual(`transform.${tsTransforms[i].id}`, tsTransforms[i], py.transforms[i]);
  }

  // WP4 checks — Operator monoids
  const stripMonoid = (m) => ({
    generatorIds: m.generatorIds,
    complete: m.complete,
    truncated: m.truncated,
    elementCount: m.elementCount,
    rankDistributionPairs: m.rankDistributionPairs,
    invertibleCount: m.invertibleCount,
    idempotentCount: m.idempotentCount,
    zeroElementPresent: m.zeroElementPresent,
    monoidDigestSha256: m.monoidDigestSha256,
  });
  assertEqual('monoidA', stripMonoid(algebra.monoidA), py.monoidA);
  assertEqual('monoidCore', stripMonoid(algebra.monoidCore), py.monoidCore);

  const manifestOut = {
    schema: 'uor.foundry.fano-phase3c-cross-validation.v1',
    status: 'MATCHED',
    verifiedChecks: 10 + tsTransforms.length + 2,
    quotient: qManifest,
    transforms: tsTransforms,
    monoidA: stripMonoid(algebra.monoidA),
    monoidCore: stripMonoid(algebra.monoidCore),
  };

  const outPath = resolve(rootDir, 'docs/evidence/fano_phase3c_cross_validation_manifest.json');
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${JSON.stringify(manifestOut, null, 2)}\n`, 'utf8');
  console.log(`SUCCESS: Phase 3C cross-validation passed & wrote ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
