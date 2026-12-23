#!/usr/bin/env python3
"""Independent Python 3 Reference Engine for Elementary Cellular Automata (ECA).

Zero external dependencies (stdlib only). Independently implements all 256
Wolfram elementary rules (0..255), FIXED_ZERO and PERIODIC boundary conditions,
complete state histories, density & transition counts, base-2 Shannon entropy
measures, canonical JSON serialization, and SHA-256 evidence manifests.

Cross-validates directly against:
  src/shared/instruments/elementaryCellularAutomaton.ts
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
from typing import Any

ECA_SCHEMA = "uor.foundry.instrument.eca.v1"
IMPLEMENTATION_ID = "uor-eca-python-ref/v1.0.0"
ENTROPY_DEFINITION = (
    "H1(p) = -p*log2(p) - (1-p)*log2(1-p); "
    "H2 = -sum(q_ij*log2(q_ij)) over 2-cell windows"
)
ENTROPY_UNITS = "bits (base-2, dimensionless abstract metric)"


def round_deterministic(value: float, decimals: int = 10) -> float:
    factor = 10**decimals
    # Match JavaScript Math.round((value + Number.EPSILON) * factor) / factor (round half up)
    eps = 2.220446049250313e-16
    scaled = (value + eps) * factor
    rounded = math.floor(scaled + 0.5) / factor
    return 0.0 if rounded == 0.0 else rounded


def _normalize_canonical(obj: Any) -> Any:
    if isinstance(obj, bool) or obj is None or isinstance(obj, (str, int)):
        return obj
    if isinstance(obj, float):
        if not math.isfinite(obj):
            raise ValueError("Non-finite float in canonical JSON")
        if obj == 0.0:
            return 0
        if obj.is_integer():
            return int(obj)
        return obj
    if isinstance(obj, list):
        return [_normalize_canonical(item) for item in obj]
    if isinstance(obj, dict):
        return {str(k): _normalize_canonical(obj[k]) for k in sorted(obj.keys())}
    return obj


def canonical_json(obj: Any) -> str:
    return json.dumps(_normalize_canonical(obj), sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def shannon_binary_bits(p: float) -> float:
    if p <= 0.0 or p >= 1.0:
        return 0.0
    return -(p * math.log2(p) + (1.0 - p) * math.log2(1.0 - p))


def spatial_bigram_entropy_bits(row: str, boundary: str) -> float:
    counts = {"00": 0, "01": 0, "10": 0, "11": 0}
    n = len(row)
    pair_count = n if boundary == "PERIODIC" else max(0, n - 1)
    if pair_count == 0:
        return 0.0
    for i in range(pair_count):
        pair = row[i] + row[(i + 1) % n]
        counts[pair] += 1
    entropy = 0.0
    for key in ("00", "01", "10", "11"):
        c = counts[key]
        if c > 0:
            p = c / pair_count
            entropy -= p * math.log2(p)
    return entropy


def validate_config(config: dict[str, Any]) -> None:
    rule = config.get("rule")
    width = config.get("width")
    generations = config.get("generations")
    boundary = config.get("boundary")
    initial_state = config.get("initialState")

    if not isinstance(rule, int) or isinstance(rule, bool) or not (0 <= rule <= 255):
        raise ValueError(f"Rule must be integer in [0, 255], got {rule!r}")
    if not isinstance(width, int) or isinstance(width, bool) or not (1 <= width <= 1024):
        raise ValueError(f"Width must be integer in [1, 1024], got {width!r}")
    if (
        not isinstance(generations, int)
        or isinstance(generations, bool)
        or not (0 <= generations <= 2048)
    ):
        raise ValueError(f"Generations must be integer in [0, 2048], got {generations!r}")
    if boundary not in ("FIXED_ZERO", "PERIODIC"):
        raise ValueError(f"Boundary must be FIXED_ZERO or PERIODIC, got {boundary!r}")
    if not isinstance(initial_state, str) or len(initial_state) != width:
        raise ValueError("initialState must be a string matching width")
    if any(ch not in ("0", "1") for ch in initial_state):
        raise ValueError("initialState must contain strictly '0' and '1'")
    if width * (generations + 1) > 262144:
        raise ValueError("Space-time envelope exceeds 262,144 cell limit")


def step_row(row: str, rule: int, boundary: str) -> str:
    n = len(row)
    chars: list[str] = []
    for i in range(n):
        if i == 0:
            left = int(row[n - 1]) if boundary == "PERIODIC" else 0
        else:
            left = int(row[i - 1])
        center = int(row[i])
        if i == n - 1:
            right = int(row[0]) if boundary == "PERIODIC" else 0
        else:
            right = int(row[i + 1])
        pattern = (left << 2) | (center << 1) | right
        chars.append("1" if ((rule >> pattern) & 1) else "0")
    return "".join(chars)


def run_eca(config: dict[str, Any]) -> dict[str, Any]:
    validate_config(config)
    rule = config["rule"]
    width = config["width"]
    generations = config["generations"]
    boundary = config["boundary"]
    current = config["initialState"]

    history: list[str] = [current]
    active_counts: list[int] = []
    densities: list[float] = []
    shannon_per_gen: list[float] = []
    hamming_delta_per_step: list[int] = []

    z2z = 0
    z2o = 0
    o2z = 0
    o2o = 0
    total_ones = 0

    def record(row: str) -> None:
        nonlocal total_ones
        ones = row.count("1")
        p = ones / width
        total_ones += ones
        active_counts.append(ones)
        densities.append(round_deterministic(p))
        shannon_per_gen.append(round_deterministic(shannon_binary_bits(p)))

    record(current)
    for _ in range(generations):
        nxt = step_row(current, rule, boundary)
        delta = 0
        for a, b in zip(current, nxt):
            if a == "0" and b == "0":
                z2z += 1
            elif a == "0" and b == "1":
                z2o += 1
                delta += 1
            elif a == "1" and b == "0":
                o2z += 1
                delta += 1
            else:
                o2o += 1
        hamming_delta_per_step.append(delta)
        history.append(nxt)
        record(nxt)
        current = nxt

    total_cells = width * (generations + 1)
    global_p = total_ones / total_cells

    output_core = {
        "schema": ECA_SCHEMA,
        "config": {
            "rule": rule,
            "width": width,
            "generations": generations,
            "boundary": boundary,
            "initialState": config["initialState"],
        },
        "history": history,
        "activeCounts": active_counts,
        "densities": densities,
        "transitions": {
            "zeroToZero": z2z,
            "zeroToOne": z2o,
            "oneToZero": o2z,
            "oneToOne": o2o,
            "totalTransitions": width * generations,
            "hammingDeltaPerStep": hamming_delta_per_step,
        },
        "entropy": {
            "shannonBitsPerGeneration": shannon_per_gen,
            "globalShannonBits": round_deterministic(shannon_binary_bits(global_p)),
            "finalSpatialBigramEntropyBits": round_deterministic(
                spatial_bigram_entropy_bits(current, boundary)
            ),
            "definition": ENTROPY_DEFINITION,
            "units": ENTROPY_UNITS,
        },
    }

    input_digest = sha256_hex(canonical_json(output_core["config"]))
    history_digest = sha256_hex("\n".join(history))
    output_digest = sha256_hex(canonical_json(output_core))

    return {
        "schema": "uor.foundry.eca-evidence-manifest.v1",
        "implementationId": IMPLEMENTATION_ID,
        "origin": "PYTHON_REFERENCE_ENGINE",
        "qualifiedExternalExecution": False,
        "config": output_core["config"],
        "inputDigestSha256": input_digest,
        "historyDigestSha256": history_digest,
        "outputDigestSha256": output_digest,
        "finalState": history[-1],
        "finalActiveCount": active_counts[-1],
        "finalDensity": densities[-1],
        "globalShannonBits": output_core["entropy"]["globalShannonBits"],
    }


def run_exhaustive_one_step(witness_rule: int | None = None) -> dict[str, Any]:
    """Exhaustively evaluate all 256 rules x widths 1..8 x all 2^w states x 2 boundaries (261,120 cases)."""
    rules = [witness_rule] if witness_rule is not None else list(range(256))
    overall = hashlib.sha256()
    per_rule_digests: dict[str, str] = {}
    witness_cases: list[list[Any]] | None = [] if witness_rule is not None else None
    total_cases = 0

    for rule in rules:
        rule_hasher = hashlib.sha256()
        for width in range(1, 9):
            state_count = 1 << width
            for boundary in ("FIXED_ZERO", "PERIODIC"):
                for state_int in range(state_count):
                    row = format(state_int, f"0{width}b")
                    nxt = step_row(row, rule, boundary)
                    line = f"{rule}|{width}|{boundary}|{row}>{nxt}\n".encode("ascii")
                    rule_hasher.update(line)
                    overall.update(line)
                    if witness_cases is not None:
                        witness_cases.append([width, boundary, row, nxt])
                    total_cases += 1
        per_rule_digests[str(rule)] = rule_hasher.hexdigest()

    result: dict[str, Any] = {
        "implementationId": IMPLEMENTATION_ID,
        "totalCases": total_cases,
        "overallSha256": overall.hexdigest(),
        "perRuleDigests": per_rule_digests,
    }
    if witness_cases is not None:
        result["cases"] = witness_cases
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description="Independent Python 3 ECA Reference Engine")
    parser.add_argument(
        "--batch-json",
        action="store_true",
        help="Read JSON array of { vectorId, config } from stdin and emit manifests JSON.",
    )
    parser.add_argument(
        "--exhaustive-one-step",
        action="store_true",
        help="Exhaustively run all 256 rules x widths 1..8 x 2 boundaries (261,120 cases).",
    )
    parser.add_argument(
        "--witness-rule",
        type=int,
        default=None,
        help="When used with --exhaustive-one-step, emit raw cases for one rule to pinpoint mismatches.",
    )
    args = parser.parse_args()

    if args.exhaustive_one_step:
        sys.stdout.write(json.dumps(run_exhaustive_one_step(args.witness_rule)))
        return 0

    raw = sys.stdin.read()
    payload = json.loads(raw)

    if args.batch_json:
        results = []
        for item in payload:
            results.append(
                {
                    "vectorId": item["vectorId"],
                    "manifest": run_eca(item["config"]),
                }
            )
        sys.stdout.write(json.dumps(results, indent=2))
        return 0

    manifest = run_eca(payload)
    sys.stdout.write(json.dumps(manifest, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
