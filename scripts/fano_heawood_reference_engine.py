#!/usr/bin/env python3
"""
Independent Zero-Dependency Python 3 Reference Oracle for the
Fano-Heawood Graph Parity Automaton over GF(2)^14.

Derives B (7x7 incidence matrix) and A (14x14 bipartite adjacency matrix)
from PG(2,2) = GF(2)^3 \\ {0}, exhaustively enumerates all 16,384 states
under x(t+1) = A x(t) mod 2, computes GF(2) ranks of B, A, A^2, checks A^4 = A^2,
enumerates all 168 incidence-preserving automorphisms, checks equivariance
A g(x) = g(A x), partitions orbits, and emits canonical SHA-256 digests.
"""

import hashlib
import itertools
import json

SOURCE_PIN = "JH9384/W33-Theory@481f9cae97aa4619b4ad5dbe1c6366fc963916b5"
STATE_COUNT = 16384


def canonical_json(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def dot_mod2(a, b) -> int:
    return (a[0] & b[0]) ^ (a[1] & b[1]) ^ (a[2] & b[2])


def build_fano():
    points = [[(v >> 2) & 1, (v >> 1) & 1, v & 1] for v in range(1, 8)]
    B = [[1 if dot_mod2(points[p], points[l]) == 0 else 0 for l in range(7)] for p in range(7)]
    lines = [[p for p in range(7) if B[p][l] == 1] for l in range(7)]
    return B, lines


def build_A(B):
    A = [[0] * 14 for _ in range(14)]
    for p in range(7):
        for l in range(7):
            bit = B[p][l]
            A[p][7 + l] = bit
            A[7 + l][p] = bit
    return A


def mat_mul_gf2(L, R):
    m, k, n = len(L), len(L[0]), len(R[0])
    out = [[0] * n for _ in range(m)]
    for i in range(m):
        for t in range(k):
            if L[i][t]:
                for j in range(n):
                    out[i][j] ^= R[t][j]
    return out


def rank_gf2(mat) -> int:
    rows = [row[:] for row in mat]
    nr, nc = len(rows), len(rows[0])
    rank = 0
    for col in range(nc):
        if rank >= nr:
            break
        pivot = -1
        for r in range(rank, nr):
            if rows[r][col] == 1:
                pivot = r
                break
        if pivot == -1:
            continue
        rows[rank], rows[pivot] = rows[pivot], rows[rank]
        for r in range(nr):
            if r != rank and rows[r][col] == 1:
                for c in range(col, nc):
                    rows[r][c] ^= rows[rank][c]
        rank += 1
    return rank


def step(x: int, row_masks) -> int:
    nx = 0
    for r, mask in enumerate(row_masks):
        if ((x & mask).bit_count() & 1) == 1:
            nx |= 1 << r
    return nx


def apply_perm14(x: int, coord_perm) -> int:
    out = 0
    for i in range(14):
        if (x >> i) & 1:
            out |= 1 << coord_perm[i]
    return out


def main():
    B, lines = build_fano()
    A = build_A(B)
    A2 = mat_mul_gf2(A, A)
    A4 = mat_mul_gf2(A2, A2)

    rankB = rank_gf2(B)
    rankA = rank_gf2(A)
    rankA2 = rank_gf2(A2)
    a4_eq_a2 = A4 == A2

    row_masks = [sum(1 << c for c in range(14) if A[r][c] == 1) for r in range(14)]
    next_state = [step(x, row_masks) for x in range(STATE_COUNT)]
    in_deg = [0] * STATE_COUNT
    ker_size = 0
    total_vel = 0
    max_vel = 0
    for x, nx in enumerate(next_state):
        in_deg[nx] += 1
        if nx == 0:
            ker_size += 1
        v = (x ^ nx).bit_count()
        total_vel += v
        if v > max_vel:
            max_vel = v

    img_size = sum(1 for d in in_deg if d > 0)
    goe_count = STATE_COUNT - img_size

    visited = [0] * STATE_COUNT
    transient = [0] * STATE_COUNT
    is_rec = [0] * STATE_COUNT
    fixed_points = []
    p2_cycles = []
    other_cycles = []

    for start in range(STATE_COUNT):
        if visited[start] == 2:
            continue
        path = []
        pos = {}
        curr = start
        while visited[curr] == 0:
            visited[curr] = 1
            pos[curr] = len(path)
            path.append(curr)
            curr = next_state[curr]
        if visited[curr] == 1:
            cs = pos[curr]
            cycle = path[cs:]
            if len(cycle) == 1:
                fixed_points.append(cycle[0])
            elif len(cycle) == 2:
                p2_cycles.append(sorted(cycle))
            else:
                other_cycles.append(len(cycle))
            for n in cycle:
                is_rec[n] = 1
                transient[n] = 0
                visited[n] = 2
            for i in range(cs - 1, -1, -1):
                n = path[i]
                transient[n] = transient[next_state[n]] + 1
                visited[n] = 2
        else:
            for i in range(len(path) - 1, -1, -1):
                n = path[i]
                transient[n] = transient[next_state[n]] + 1
                visited[n] = 2

    fixed_points.sort()
    p2_cycles.sort()
    rec_count = sum(is_rec)
    max_t = max(transient)
    dist = {}
    for t in transient:
        k = str(t)
        dist[k] = dist.get(k, 0) + 1
    dist_sorted = {k: dist[k] for k in sorted(dist.keys(), key=int)}

    # 168 automorphisms & equivariance
    line_key_to_idx = {(1 << a) | (1 << b) | (1 << c): idx for idx, (a, b, c) in enumerate(lines)}
    autos = []
    for perm in itertools.permutations(range(7)):
        line_perm = [0] * 7
        ok = True
        for l_idx, (a, b, c) in enumerate(lines):
            key = (1 << perm[a]) | (1 << perm[b]) | (1 << perm[c])
            tgt = line_key_to_idx.get(key)
            if tgt is None:
                ok = False
                break
            line_perm[l_idx] = tgt
        if ok:
            autos.append(list(perm) + [7 + lp for lp in line_perm])

    equiv_violations = 0
    for cp in autos:
        for b in range(14):
            e = 1 << b
            if next_state[apply_perm14(e, cp)] != apply_perm14(next_state[e], cp):
                equiv_violations += 1

    orbit_ids = [-1] * STATE_COUNT
    orbit_sizes = []
    for x in range(STATE_COUNT):
        if orbit_ids[x] != -1:
            continue
        oid = len(orbit_sizes)
        seen = set()
        for cp in autos:
            gx = apply_perm14(x, cp)
            if gx not in seen:
                seen.add(gx)
                orbit_ids[gx] = oid
        orbit_sizes.append(len(seen))

    ohist = {}
    for s in orbit_sizes:
        k = str(s)
        ohist[k] = ohist.get(k, 0) + 1
    ohist_sorted = {k: ohist[k] for k in sorted(ohist.keys(), key=int)}

    input_payload = {
        "dimension": 14,
        "field": "GF(2)",
        "operator": "A = [[0, B], [B^T, 0]]",
        "sourcePin": SOURCE_PIN,
    }
    matrices = {
        "a4EqualsA2": a4_eq_a2,
        "rankA": rankA,
        "rankA2": rankA2,
        "rankB": rankB,
    }
    dynamics = {
        "fixedPoints": fixed_points,
        "gardenOfEdenCount": goe_count,
        "imageSize": img_size,
        "kernelSize": ker_size,
        "maxStepVelocityAllStates": max_vel,
        "maxTransientLength": max_t,
        "meanStepVelocityAllStates": round(total_vel / STATE_COUNT, 6),
        "otherCycleLengths": other_cycles,
        "periodTwoCycles": p2_cycles,
        "recurrentStateCount": rec_count,
        "stateCount": STATE_COUNT,
        "transientDistribution": dist_sorted,
    }
    symmetry = {
        "automorphismCount": len(autos),
        "equivarianceAll14BasisHolds": equiv_violations == 0,
        "equivarianceAll16384Holds": equiv_violations == 0,
        "equivarianceViolations": equiv_violations,
        "maxOrbitSize": max(orbit_sizes),
        "minOrbitSize": min(orbit_sizes),
        "orbitCount": len(orbit_sizes),
        "orbitSizeHistogram": ohist_sorted,
        "orbitsAreDynamicalTrajectories": False,
    }

    transitions_digest = sha256_hex(",".join(str(v) for v in next_state))
    orbits_digest = sha256_hex(
        canonical_json(
            {
                "orbitCount": len(orbit_sizes),
                "orbitIds": ",".join(str(v) for v in orbit_ids),
                "orbitSizePairs": sorted([int(k), v] for k, v in ohist_sorted.items()),
            }
        )
    )
    output_digest = sha256_hex(
        canonical_json(
            {
                "dynamicsExact": {
                    "fixedPoints": fixed_points,
                    "gardenOfEdenCount": goe_count,
                    "imageSize": img_size,
                    "kernelSize": ker_size,
                    "maxStepVelocityAllStates": max_vel,
                    "maxTransientLength": max_t,
                    "meanStepVelocityDenominator": STATE_COUNT,
                    "meanStepVelocityNumerator": total_vel,
                    "otherCycleLengths": other_cycles,
                    "periodTwoCycles": p2_cycles,
                    "recurrentStateCount": rec_count,
                    "stateCount": STATE_COUNT,
                    "transientPairs": sorted([int(k), v] for k, v in dist_sorted.items()),
                },
                "matrices": matrices,
                "orbitsDigestSha256": orbits_digest,
                "symmetryExact": {
                    "automorphismCount": len(autos),
                    "equivarianceAll14BasisHolds": equiv_violations == 0,
                    "equivarianceAll16384Holds": equiv_violations == 0,
                    "equivarianceViolations": equiv_violations,
                    "maxOrbitSize": max(orbit_sizes),
                    "minOrbitSize": min(orbit_sizes),
                    "orbitCount": len(orbit_sizes),
                    "orbitsAreDynamicalTrajectories": False,
                },
                "transitionsDigestSha256": transitions_digest,
            }
        )
    )

    report = {
        "dynamics": dynamics,
        "inputDigestSha256": sha256_hex(canonical_json(input_payload)),
        "matrices": matrices,
        "orbitsDigestSha256": orbits_digest,
        "outputDigestSha256": output_digest,
        "sourcePin": SOURCE_PIN,
        "symmetry": symmetry,
        "transitionsDigestSha256": transitions_digest,
    }
    print(canonical_json(report))


if __name__ == "__main__":
    main()
