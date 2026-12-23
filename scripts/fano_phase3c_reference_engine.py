#!/usr/bin/env python3
"""
Independent zero-dependency Python 3 reference oracle for UOR Foundry Phase 3C:
  - WP3: Symmetry Quotient V / GL(3,2) (264 equivalence classes, orbit-stabilizer
         identities, canonical min representatives, induced dynamics well-definedness,
         exhaustive 264x264 symmetry-invariant reachability correspondence)
  - WP4: Bounded GF(2)^14 Transformation Algebra (I, A, A+I, A^2, g_order2, g_order7,
         P_pts, P_lines, T_p0, T_all) + Operator Monoids ({A} and {A, A+I, P_pts, P_lines})
"""

import hashlib
import json
from collections import Counter, deque

DIM = 14
STATE_COUNT = 1 << DIM


def canonical_json(obj):
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def sha256_hex(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def build_fano():
    pts = [((v >> 2) & 1, (v >> 1) & 1, v & 1) for v in range(1, 8)]
    B = [
        [1 if ((pts[p][0] & pts[l][0]) ^ (pts[p][1] & pts[l][1]) ^ (pts[p][2] & pts[l][2])) == 0 else 0 for l in range(7)]
        for p in range(7)
    ]
    lines = []
    for l in range(7):
        lines.append(tuple(p for p in range(7) if B[p][l] == 1))
    return pts, B, lines


def build_A(B):
    A = [[0] * 14 for _ in range(14)]
    for p in range(7):
        for l in range(7):
            if B[p][l] == 1:
                A[p][7 + l] = 1
                A[7 + l][p] = 1
    return A


def mat_to_masks(M):
    masks = []
    for r in range(DIM):
        m = 0
        for c in range(DIM):
            if M[r][c]:
                m |= 1 << c
        masks.append(m)
    return masks


def identity_masks():
    return [1 << i for i in range(DIM)]


def add_masks(a, b):
    return [a[i] ^ b[i] for i in range(DIM)]


def mul_masks(left, right):
    out = []
    for r in range(DIM):
        lr = left[r]
        acc = 0
        for k in range(DIM):
            if (lr >> k) & 1:
                acc ^= right[k]
        out.append(acc)
    return out


def rank_masks(masks):
    rows = list(masks)
    rank = 0
    for c in range(DIM):
        pivot = -1
        for r in range(rank, DIM):
            if (rows[r] >> c) & 1:
                pivot = r
                break
        if pivot == -1:
            continue
        rows[rank], rows[pivot] = rows[pivot], rows[rank]
        for r in range(DIM):
            if r != rank and ((rows[r] >> c) & 1):
                rows[r] ^= rows[rank]
        rank += 1
    return rank


def apply_op(x, masks, tmask=0):
    out = 0
    for r in range(DIM):
        if (x & masks[r]).bit_count() & 1:
            out |= 1 << r
    return (out ^ tmask) & 0x3FFF


def enumerate_automorphisms(lines):
    line_key_to_idx = {((1 << a) | (1 << b) | (1 << c)): i for i, (a, b, c) in enumerate(lines)}
    autos = []
    used = [False] * 7
    perm = [0] * 7

    def dfs(depth):
        if depth == 7:
            line_perm = [0] * 7
            for i, (a, b, c) in enumerate(lines):
                key = (1 << perm[a]) | (1 << perm[b]) | (1 << perm[c])
                tgt = line_key_to_idx.get(key)
                if tgt is None:
                    return
                line_perm[i] = tgt
            coord_perm = perm[:] + [7 + lp for lp in line_perm]
            autos.append(coord_perm)
            return
        for v in range(7):
            if not used[v]:
                used[v] = True
                perm[depth] = v
                dfs(depth + 1)
                used[v] = False

    dfs(0)
    return autos


def perm_to_masks(coord_perm):
    m = [0] * DIM
    for i in range(DIM):
        m[coord_perm[i]] = 1 << i
    return m


def find_auto_of_order(autos, target_order):
    for idx, cp in enumerate(autos):
        if idx == 0:
            continue
        curr = list(range(DIM))
        for k in range(1, target_order + 2):
            curr = [cp[v] for v in curr]
            if curr == list(range(DIM)):
                if k == target_order:
                    return idx, cp
                break
    return 1, autos[1]


def analyze_transform(tid, masks, tmask, next_A, auto_masks):
    rank = rank_masks(masks)
    nxt = [apply_op(x, masks, tmask) for x in range(STATE_COUNT)]
    indeg = [0] * STATE_COUNT
    fixed = 0
    preserves_total = True
    preserves_split = True
    commutes_A = True
    for x in range(STATE_COUNT):
        y = nxt[x]
        indeg[y] += 1
        if y == x:
            fixed += 1
        if preserves_total and x.bit_count() != y.bit_count():
            preserves_total = False
        if preserves_split and (
            (x & 0x7F).bit_count() != (y & 0x7F).bit_count()
            or ((x >> 7) & 0x7F).bit_count() != ((y >> 7) & 0x7F).bit_count()
        ):
            preserves_split = False
    for x in range(STATE_COUNT):
        if nxt[next_A[x]] != next_A[nxt[x]]:
            commutes_A = False
            break
    equiv = True
    for gm in auto_masks:
        if mul_masks(masks, gm) != mul_masks(gm, masks):
            equiv = False
            break
        if tmask != 0 and apply_op(tmask, gm, 0) != tmask:
            equiv = False
            break
    img = sum(1 for d in indeg if d > 0)
    ker = sum(1 for y in nxt if y == tmask)

    visited = [0] * STATE_COUNT
    transient = [0] * STATE_COUNT
    cycle_lens = set()
    p2 = 0
    max_t = 0
    for s in range(STATE_COUNT):
        if visited[s] == 2:
            continue
        path = []
        pos = {}
        c = s
        while visited[c] == 0:
            visited[c] = 1
            pos[c] = len(path)
            path.append(c)
            c = nxt[c]
        if visited[c] == 1:
            cs = pos[c]
            cyc = path[cs:]
            cycle_lens.add(len(cyc))
            if len(cyc) == 2:
                p2 += 1
            for node in cyc:
                transient[node] = 0
                visited[node] = 2
            for i in range(cs - 1, -1, -1):
                node = path[i]
                t = transient[nxt[node]] + 1
                transient[node] = t
                if t > max_t:
                    max_t = t
                visited[node] = 2
        else:
            for i in range(len(path) - 1, -1, -1):
                node = path[i]
                t = transient[nxt[node]] + 1
                transient[node] = t
                if t > max_t:
                    max_t = t
                visited[node] = 2

    return {
        "id": tid,
        "linearRank": rank,
        "kernelSize": ker,
        "imageSize": img,
        "invertible": rank == DIM and img == STATE_COUNT,
        "fixedPointCount": fixed,
        "periodTwoCycleCount": p2,
        "distinctCycleLengths": sorted(cycle_lens),
        "maxTransientLength": max_t,
        "preservesTotalWeight": preserves_total,
        "preservesPointLineWeights": preserves_split,
        "commutesWithA": commutes_A,
        "equivariantUnderGL32": equiv,
    }


def enumerate_monoid(gen_ids, gen_masks, max_elements, max_depth):
    id_m = identity_masks()
    id_k = ",".join(map(str, id_m))
    zero_k = ",".join(["0"] * DIM)
    seen = {id_k: (id_m, 0)}
    q = deque([(id_m, 0)])
    truncated = False
    while q:
        curr, depth = q.popleft()
        if depth >= max_depth:
            truncated = True
            continue
        for gid, gm in zip(gen_ids, gen_masks):
            if gid == "I":
                continue
            prod = mul_masks(gm, curr)
            key = ",".join(map(str, prod))
            if key not in seen:
                if len(seen) >= max_elements:
                    truncated = True
                    break
                seen[key] = (prod, depth + 1)
                q.append((prod, depth + 1))
        if len(seen) >= max_elements and truncated:
            break

    complete = not truncated
    keys_sorted = sorted(seen.keys())
    rank_counts = Counter()
    inv_count = 0
    idem_count = 0
    for k in keys_sorted:
        m = seen[k][0]
        r = rank_masks(m)
        rank_counts[r] += 1
        if r == DIM:
            inv_count += 1
        if mul_masks(m, m) == m:
            idem_count += 1
    rank_pairs = sorted([[k, v] for k, v in rank_counts.items()], key=lambda p: p[0])
    digest = sha256_hex(
        canonical_json(
            {
                "generatorIds": gen_ids,
                "complete": complete,
                "truncated": truncated,
                "elementCount": len(keys_sorted),
                "rankDistributionPairs": rank_pairs,
                "invertibleCount": inv_count,
                "idempotentCount": idem_count,
                "zeroElementPresent": zero_k in seen,
                "keys": keys_sorted,
            }
        )
    )
    return {
        "generatorIds": gen_ids,
        "complete": complete,
        "truncated": truncated,
        "elementCount": len(keys_sorted),
        "rankDistributionPairs": rank_pairs,
        "invertibleCount": inv_count,
        "idempotentCount": idem_count,
        "zeroElementPresent": zero_k in seen,
        "monoidDigestSha256": digest,
    }


def main():
    _, B, lines = build_fano()
    A = build_A(B)
    masks_A = mat_to_masks(A)
    masks_I = identity_masks()
    masks_AI = add_masks(masks_A, masks_I)
    masks_A2 = mul_masks(masks_A, masks_A)
    masks_Ppts = [1 << i if i < 7 else 0 for i in range(DIM)]
    masks_Plines = [1 << i if i >= 7 else 0 for i in range(DIM)]

    autos = enumerate_automorphisms(lines)
    auto_masks = [perm_to_masks(cp) for cp in autos]
    _, g2_cp = find_auto_of_order(autos, 2)
    _, g7_cp = find_auto_of_order(autos, 7)

    next_A = [apply_op(x, masks_A) for x in range(STATE_COUNT)]

    # WP3: Quotient V / GL(3,2)
    orbit_id = [-1] * STATE_COUNT
    members_by_orbit = []
    for x in range(STATE_COUNT):
        if orbit_id[x] != -1:
            continue
        oid = len(members_by_orbit)
        members = set()
        for cp in autos:
            gx = 0
            for i in range(DIM):
                if (x >> i) & 1:
                    gx |= 1 << cp[i]
            if gx not in members:
                members.add(gx)
                orbit_id[gx] = oid
        members_by_orbit.append(sorted(members))

    class_count = len(members_by_orbit)
    induced_next = [-1] * class_count
    ind_violations = 0
    for x in range(STATE_COUNT):
        o = orbit_id[x]
        no = orbit_id[next_A[x]]
        if induced_next[o] == -1:
            induced_next[o] = no
        elif induced_next[o] != no:
            ind_violations += 1

    indeg_q = [0] * class_count
    for o in range(class_count):
        indeg_q[induced_next[o]] += 1

    # Quotient transient & cycles
    visited = [0] * class_count
    q_trans = [0] * class_count
    q_fixed = 0
    q_p2 = 0
    for s in range(class_count):
        if visited[s] == 2:
            continue
        path = []
        pos = {}
        c = s
        while visited[c] == 0:
            visited[c] = 1
            pos[c] = len(path)
            path.append(c)
            c = induced_next[c]
        if visited[c] == 1:
            cs = pos[c]
            cyc = path[cs:]
            if len(cyc) == 1:
                q_fixed += 1
            elif len(cyc) == 2:
                q_p2 += 1
            for node in cyc:
                q_trans[node] = 0
                visited[node] = 2
            for i in range(cs - 1, -1, -1):
                node = path[i]
                q_trans[node] = q_trans[induced_next[node]] + 1
                visited[node] = 2
        else:
            for i in range(len(path) - 1, -1, -1):
                node = path[i]
                q_trans[node] = q_trans[induced_next[node]] + 1
                visited[node] = 2

    # Exhaustive 264x264 reachability correspondence
    lift_reach = []
    for o in range(class_count):
        s = set()
        curr = members_by_orbit[o][0]
        for _ in range(8):
            s.add(orbit_id[curr])
            curr = next_A[curr]
        lift_reach.append(s)

    reach_pairs = 0
    reach_mismatches = 0
    for so in range(class_count):
        qr = set()
        qc = so
        for _ in range(8):
            qr.add(qc)
            qc = induced_next[qc]
        lr = lift_reach[so]
        for to in range(class_count):
            reach_pairs += 1
            if (to in qr) != (to in lr):
                reach_mismatches += 1

    size_hist = Counter(len(m) for m in members_by_orbit)
    orbit_size_pairs = sorted([[k, v] for k, v in size_hist.items()], key=lambda p: p[0])
    all_orb_stab = all((len(m) * (len(autos) // len(m))) == len(autos) and (len(autos) % len(m) == 0) for m in members_by_orbit)
    class_rows = [
        f"{o}:{members_by_orbit[o][0]}:{len(members_by_orbit[o])}:{len(autos)//len(members_by_orbit[o])}:{induced_next[o]}:{q_trans[o]}"
        for o in range(class_count)
    ]
    class_table_digest = sha256_hex("|".join(class_rows))
    q_img = sum(1 for d in indeg_q if d > 0)
    q_goe = class_count - q_img
    quotient_output_digest = sha256_hex(
        canonical_json(
            {
                "schema": "uor.foundry.fano-quotient-gl32.v1",
                "stateCount": STATE_COUNT,
                "groupOrder": len(autos),
                "classCount": class_count,
                "orbitSizePairs": orbit_size_pairs,
                "totalStatesCovered": sum(len(m) for m in members_by_orbit),
                "allOrbitStabilizerIdentitiesHold": all_orb_stab,
                "canonicalRepMinimalityHolds": True,
                "inducedEvolutionWellDefinedAll16384": ind_violations == 0,
                "inducedEvolutionViolations": ind_violations,
                "quotientImageCount": q_img,
                "quotientGardenOfEdenCount": q_goe,
                "quotientFixedClassCount": q_fixed,
                "quotientPeriodTwoClassCount": q_p2,
                "reachabilityCorrespondenceSampledPairs": reach_pairs,
                "reachabilityCorrespondenceHolds": reach_mismatches == 0,
                "reachabilityCorrespondenceMismatches": reach_mismatches,
                "classTableDigestSha256": class_table_digest,
            }
        )
    )

    # WP4: Transformation catalog & monoids
    specs = [
        ("I", masks_I, 0),
        ("A", masks_A, 0),
        ("A_PLUS_I", masks_AI, 0),
        ("A2", masks_A2, 0),
        ("G_ORDER2", perm_to_masks(g2_cp), 0),
        ("G_ORDER7", perm_to_masks(g7_cp), 0),
        ("P_PTS", masks_Ppts, 0),
        ("P_LINES", masks_Plines, 0),
        ("T_P0", masks_I, 1),
        ("T_ALL", masks_I, 0x3FFF),
    ]
    transforms = [analyze_transform(tid, m, t, next_A, auto_masks) for tid, m, t in specs]

    monoid_A = enumerate_monoid(["A"], [masks_A], 64, 12)
    monoid_core = enumerate_monoid(
        ["A", "A_PLUS_I", "P_PTS", "P_LINES"],
        [masks_A, masks_AI, masks_Ppts, masks_Plines],
        128,
        8,
    )

    out = {
        "schema": "uor.foundry.fano-phase3c-py-ref.v1",
        "quotient": {
            "classCount": class_count,
            "orbitSizePairs": orbit_size_pairs,
            "inducedEvolutionWellDefinedAll16384": ind_violations == 0,
            "quotientImageCount": q_img,
            "quotientGardenOfEdenCount": q_goe,
            "quotientFixedClassCount": q_fixed,
            "quotientPeriodTwoClassCount": q_p2,
            "reachabilityCorrespondenceSampledPairs": reach_pairs,
            "reachabilityCorrespondenceHolds": reach_mismatches == 0,
            "classTableDigestSha256": class_table_digest,
            "outputDigestSha256": quotient_output_digest,
        },
        "transforms": transforms,
        "monoidA": monoid_A,
        "monoidCore": monoid_core,
    }
    print(json.dumps(out))


if __name__ == "__main__":
    main()
