#!/usr/bin/env node
/**
 * Mandatory TS <-> Python 3 Cross-Validation Runner for Fano Plane PG(2,2).
 * Writes docs/evidence/fano_plane_cross_validation_manifest.json.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildFanoEvidenceManifest,
  FANO_SOURCE_PIN,
} from '../src/shared/instruments/fanoPlaneInstrument.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

async function main() {
  const tsManifest = await buildFanoEvidenceManifest();
  const pyRaw = execFileSync(
    'python3',
    [resolve(rootDir, 'scripts/fano_plane_reference_engine.py')],
    { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }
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
      name: 'structureDigestSha256',
      passed: tsManifest.structureDigestSha256 === pyManifest.structureDigestSha256,
      ts: tsManifest.structureDigestSha256,
      py: pyManifest.structureDigestSha256,
    },
    {
      name: 'outputDigestSha256',
      passed: tsManifest.outputDigestSha256 === pyManifest.outputDigestSha256,
      ts: tsManifest.outputDigestSha256,
      py: pyManifest.outputDigestSha256,
    },
    {
      name: 'allAxiomsHold',
      passed: tsManifest.axioms.allAxiomsHold === true && pyManifest.axioms.allAxiomsHold === true,
      ts: tsManifest.axioms.allAxiomsHold,
      py: pyManifest.axioms.allAxiomsHold,
    },
    {
      name: 'automorphismCountGl32',
      passed:
        tsManifest.automorphisms.automorphismCount === 168 &&
        pyManifest.automorphisms.automorphismCount === 168,
      ts: tsManifest.automorphisms.automorphismCount,
      py: pyManifest.automorphisms.automorphismCount,
    },
    {
      name: 'distinctFanoLabelings30',
      passed:
        tsManifest.automorphisms.distinctFanoLabelings === 30 &&
        pyManifest.automorphisms.distinctFanoLabelings === 30,
      ts: tsManifest.automorphisms.distinctFanoLabelings,
      py: pyManifest.automorphisms.distinctFanoLabelings,
    },
  ];

  const allPassed = checks.every((c) => c.passed);
  const outPath = resolve(rootDir, 'docs/evidence/fano_plane_cross_validation_manifest.json');
  mkdirSync(dirname(outPath), { recursive: true });

  const artifact = {
    schema: 'uor.foundry.fano-cross-validation.v1',
    generatedAt: new Date().toISOString(),
    sourcePin: FANO_SOURCE_PIN,
    status: allPassed ? 'PASS' : 'FAIL',
    checksPassed: checks.filter((c) => c.passed).length,
    totalChecks: checks.length,
    checks,
    digests: {
      inputDigestSha256: tsManifest.inputDigestSha256,
      structureDigestSha256: tsManifest.structureDigestSha256,
      outputDigestSha256: tsManifest.outputDigestSha256,
    },
  };

  writeFileSync(outPath, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');

  if (!allPassed) {
    console.error('Fano PG(2,2) cross-validation FAILED:', JSON.stringify(checks, null, 2));
    process.exit(1);
  }
  console.log(
    `Fano PG(2,2) cross-validation PASS (${artifact.checksPassed}/${artifact.totalChecks}) — outputDigestSha256=${artifact.digests.outputDigestSha256}`
  );
}

await main();
