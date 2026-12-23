#!/usr/bin/env python3
"""
Independent Zero-Dependency Python 3 Reference Oracle for Fano Plane PG(2,2)

Source pin: JH9384/W33-Theory@481f9cae97aa4619b4ad5dbe1c6366fc963916b5 (master)
Artifact: heawood_fano7_tetra_alignment.json (MIT)

Independently constructs PG(2,2) over GF(2)^3 \\ {0}, verifies all projective
and Heawood bipartite incidence graph axioms, exhaustively checks all 7! = 5040
permutations for automorphism group order |GL(3,2)| = 168, and emits strict
canonical JSON with SHA-256 digests matching the TypeScript instrument.
"""

from collections import deque
import hashlib
import itertools
import json

SOURCE_PIN = "JH9384/W33-Theory@481f9cae97aa4619b4ad5dbe1c6366fc963916b5"


def canonical_json(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha256_hex(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def dot_mod2(a, b) -> int:
    return (a[0] & b[0]) ^ (a[1] & b[1]) ^ (a[2] & b[2])


def build_fano():
    points = [[(v >> 2) & 1, (v >> 1) & 1, v & 1] for v in range(1, 8)]
    incidence_matrix = [
        [1 if dot_mod2(points[p], points[l]) == 0 else 0 for l in range(7)]
        for p in range(7)
    ]
    lines = [
        [p for p in range(7) if incidence_matrix[p][l] == 1]
        for l in range(7)
    ]
    return {
        "incidenceMatrix": incidence_matrix,
        "lines": lines,
        "points": points,
    }


def compute_girth(adj) -> int:
    best = float("inf")
    n = len(adj)
    for start in range(n):
        dist = [-1] * n
        parent = [-1] * n
        dist[start] = 0
        q = deque([start])
        while q:
            u = q.popleft()
            for v in adj[u]:
                if dist[v] == -1:
                    dist[v] = dist[u] + 1
                    parent[v] = u
                    q.append(v)
                elif parent[u] != v:
                    cycle_len = dist[u] + dist[v] + 1
                    if cycle_len < best:
                        best = cycle_len
    return int(best) if best != float("inf") else -1


def verify_axioms(structure):
    mat = structure["incidenceMatrix"]
    lines = structure["lines"]
    p_count = len(mat)
    l_count = len(lines)

    all_lines_three = all(len(l) == 3 and len(set(l)) == 3 for l in lines)
    all_points_three = all(sum(mat[p]) == 3 for p in range(p_count))
    edge_count = sum(sum(row) for row in mat)

    unique_line_pair = all(
        sum(mat[p1][l] & mat[p2][l] for l in range(l_count)) == 1
        for p1 in range(p_count)
        for p2 in range(p1 + 1, p_count)
    )
    unique_int_pair = all(
        sum(mat[p][l1] & mat[p][l2] for p in range(p_count)) == 1
        for l1 in range(l_count)
        for l2 in range(l1 + 1, l_count)
    )

    quad_exists = any(
        all(sum(1 for pt in quad if pt in line) <= 2 for line in lines)
        for quad in itertools.combinations(range(p_count), 4)
    )
    self_dual = all(
        mat[i][j] == mat[j][i] for i in range(p_count) for j in range(l_count)
    )

    adj = [[] for _ in range(p_count + l_count)]
    for p in range(p_count):
        for l in range(l_count):
            if mat[p][l] == 1:
                adj[p].append(p_count + l)
                adj[p_count + l].append(p)
    heawood_3reg = len(adj) == 14 and edge_count == 21 and all(len(n) == 3 for n in adj)
    girth = compute_girth(adj)

    all_ok = (
        p_count == 7
        and l_count == 7
        and all_lines_three
        and all_points_three
        and unique_line_pair
        and unique_int_pair
        and quad_exists
        and self_dual
        and heawood_3reg
        and girth == 6
    )

    return {
        "allAxiomsHold": all_ok,
        "allLinesHaveThreePoints": all_lines_three,
        "allPointsHaveThreeLines": all_points_three,
        "heawoodBipartite3Regular": heawood_3reg,
        "heawoodEdges": edge_count,
        "heawoodGirth": girth,
        "heawoodNodes": len(adj),
        "lineCount": l_count,
        "pointCount": p_count,
        "quadrangleExists": quad_exists,
        "selfDualSymmetricIncidence": self_dual,
        "uniqueIntersectionPerLinePair": unique_int_pair,
        "uniqueLinePerPointPair": unique_line_pair,
    }


def count_automorphisms(structure):
    lines = structure["lines"]
    line_masks = {(1 << a) | (1 << b) | (1 << c) for a, b, c in lines}
    total = 0
    autos = 0
    for perm in itertools.permutations(range(7)):
        total += 1
        ok = True
        for a, b, c in lines:
            mask = (1 << perm[a]) | (1 << perm[b]) | (1 << perm[c])
            if mask not in line_masks:
                ok = False
                break
        if ok:
            autos += 1
    return {
        "automorphismCount": autos,
        "distinctFanoLabelings": total // autos if autos > 0 else 0,
        "expectedGl32Order": 168,
        "matchesGl32": autos == 168 and total == 5040,
        "totalPermutationsChecked": total,
    }


def main():
    structure = build_fano()
    axioms = verify_axioms(structure)
    automorphisms = count_automorphisms(structure)
    input_payload = {
        "construction": "nonzero_vectors_orthogonal_lines",
        "dimension": 3,
        "field": "GF(2)",
        "sourcePin": SOURCE_PIN,
    }
    report = {
        "axioms": axioms,
        "automorphisms": automorphisms,
        "inputDigestSha256": sha256_hex(canonical_json(input_payload)),
        "outputDigestSha256": sha256_hex(
            canonical_json(
                {
                    "axioms": axioms,
                    "automorphisms": automorphisms,
                    "structure": structure,
                }
            )
        ),
        "sourcePin": SOURCE_PIN,
        "structure": structure,
        "structureDigestSha256": sha256_hex(canonical_json(structure)),
    }
    print(canonical_json(report))


if __name__ == "__main__":
    main()
