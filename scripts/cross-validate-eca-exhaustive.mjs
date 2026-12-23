import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ECA_TS_IMPLEMENTATION_ID,
  stepElementaryCa,
} from '../src/shared/instruments/elementaryCellularAutomaton.ts';

const EXPECTED_TOTAL_CASES = 256 * ((1 << 1) + (1 << 2) + (1 << 3) + (1 << 4) + (1 << 5) + (1 << 6) + (1 << 7) + (1 << 8)) * 2;

function runExhaustiveTs() {
  const overall = createHash('sha256');
  const perRuleDigests = {};
  let totalCases = 0;

  for (let rule = 0; rule < 256; rule += 1) {
    const ruleHasher = createHash('sha256');
    for (let width = 1; width <= 8; width += 1) {
      const stateCount = 1 << width;
      for (const boundary of ['FIXED_ZERO', 'PERIODIC']) {
        for (let stateInt = 0; stateInt < stateCount; stateInt += 1) {
          const row = stateInt.toString(2).padStart(width, '0');
          const nxt = stepElementaryCa(row, rule, boundary);
          const line = `${rule}|${width}|${boundary}|${row}>${nxt}\n`;
          ruleHasher.update(line);
          overall.update(line);
          totalCases += 1;
        }
      }
    }
    perRuleDigests[String(rule)] = ruleHasher.digest('hex');
  }

  return {
    implementationId: ECA_TS_IMPLEMENTATION_ID,
    totalCases,
    overallSha256: overall.digest('hex'),
    perRuleDigests,
  };
}

function main() {
  const startedAt = new Date().toISOString();
  const tsStartMs = Date.now();
  const tsResult = runExhaustiveTs();
  const tsDurationMs = Date.now() - tsStartMs;

  if (tsResult.totalCases !== EXPECTED_TOTAL_CASES || EXPECTED_TOTAL_CASES !== 261120) {
    throw new Error(`Unexpected total case count: ${tsResult.totalCases}`);
  }

  const pyStartMs = Date.now();
  const pyRaw = execFileSync(
    'python3',
    [path.resolve('scripts/eca_reference_engine.py'), '--exhaustive-one-step'],
    { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
  );
  const pyResult = JSON.parse(pyRaw);
  const pyDurationMs = Date.now() - pyStartMs;

  const mismatchWitnesses = [];
  for (let rule = 0; rule < 256; rule += 1) {
    const k = String(rule);
    if (tsResult.perRuleDigests[k] !== pyResult.perRuleDigests[k]) {
      const detailRaw = execFileSync(
        'python3',
        [
          path.resolve('scripts/eca_reference_engine.py'),
          '--exhaustive-one-step',
          '--witness-rule',
          k,
        ],
        { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 }
      );
      const detail = JSON.parse(detailRaw);
      for (const [width, boundary, row, pyNext] of detail.cases) {
        const tsNext = stepElementaryCa(row, rule, boundary);
        if (tsNext !== pyNext) {
          mismatchWitnesses.push({ rule, width, boundary, input: row, tsNext, pyNext });
          if (mismatchWitnesses.length >= 25) break;
        }
      }
    }
  }

  const allMatched =
    tsResult.totalCases === pyResult.totalCases &&
    tsResult.overallSha256 === pyResult.overallSha256 &&
    mismatchWitnesses.length === 0;

  const manifest = {
    schema: 'uor.foundry.eca-exhaustive-cross-validation.v1',
    startedAt,
    completedAt: new Date().toISOString(),
    domainScope: {
      rules: '0..255 (all 256 elementary Wolfram rules)',
      widths: '1..8 (all binary initial configurations: 2+4+8+16+32+64+128+256 = 510)',
      boundaries: ['FIXED_ZERO', 'PERIODIC'],
      steps: 1,
      totalCases: EXPECTED_TOTAL_CASES,
    },
    epistemicLimitation:
      'Exhaustive finite-domain cross-validation for widths 1..8 and 1-step evolution. Does NOT constitute a formal proof of correctness for arbitrary configuration widths w > 8 or unbounded generations.',
    qualifiedExternalRuntime: false,
    tsEngine: {
      implementationId: tsResult.implementationId,
      totalCases: tsResult.totalCases,
      overallSha256: tsResult.overallSha256,
      durationMs: tsDurationMs,
    },
    pythonEngine: {
      implementationId: pyResult.implementationId,
      totalCases: pyResult.totalCases,
      overallSha256: pyResult.overallSha256,
      durationMs: pyDurationMs,
    },
    allMatched,
    mismatchWitnessCount: mismatchWitnesses.length,
    mismatchWitnesses,
  };

  const outDir = path.resolve('docs/evidence');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'eca_exhaustive_261120_manifest.json');
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  if (!allMatched) {
    console.error(`EXHAUSTIVE ECA CROSS-VALIDATION FAILED: ${mismatchWitnesses.length} mismatch witnesses preserved.`);
    process.exit(1);
  }
  console.log(
    `EXHAUSTIVE ECA CROSS-VALIDATION PASS: ${EXPECTED_TOTAL_CASES.toLocaleString()} cases matched identically (TS ${tsDurationMs}ms, Python ${pyDurationMs}ms).`
  );
  console.log(`Overall SHA-256: ${tsResult.overallSha256}`);
  console.log(`Manifest written to ${outPath}`);
}

main();
