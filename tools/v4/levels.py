"""Single-player reduction and the three V3 starting arrangements for V4."""

import itertools
from collections import Counter
from copy import deepcopy


def solo(song, det):
    """Resolve timing disagreements and simultaneous limbs before grading."""
    n = len(song["barStartSec"]) * 16

    def lanes(data):
        a = [{} for _ in range(n)]
        for e in data["events"]:
            i = (e["bar"] - 1) * 16 + e["step"]
            c = "R" if e.get("sourceNote") == 37 else e["code"]
            a[i][c] = e["velocity"]
        return a

    src = lanes(song)
    d = lanes(det)
    a = [r.copy() for r in src]
    changes = []

    def change(i, c, to, reason, val=None):
        v = a[i].pop(c, None)
        if to:
            a[i][to] = val if val is not None else v
        changes.append([i // 16 + 1, i % 16 + 1, c or "-", to or "-", reason])

    def cnt(i, code):
        return sum(
            not set(row).isdisjoint(code)
            for row in src[i // 16 * 16 : i // 16 * 16 + 16]
        )

    def around(i):
        return [j for j in range(max(0, i - 2), min(n, i + 3)) if j != i]

    # Detect systematic 1/16 bass-attack lag independently within each bar.
    for start in range(0, n, 16):
        aligned = [
            i
            for i in range(start, start + 16, 4)
            if "K" in d[i] and "K" not in d[i + 1] and "K" in src[i + 1]
        ]
        if len(aligned) >= 2:
            for i in aligned:
                v = a[i + 1].pop("K")
                reason = "중복 킥" if "K" in a[i] else "정박 킥 위치"
                a[i]["K"] = max(v, a[i].get("K", 0))
                changes.append(
                    [i // 16 + 1, i % 16 + 2, "K", "K@" + str(i % 16 + 1), reason]
                )
    for i, r in enumerate(a):
        on = i % 4 == 0
        back = i % 8 == 4
        if "K" in r and i >= 2 and "K" in a[i - 1] and "K" in a[i - 2]:
            j = min(
                range(i - 2, i + 1), key=lambda j: ("K" in d[j], j % 4 == 0, a[j]["K"])
            )
            change(j, "K", "", "연속 킥 간격")
        for c in "FT":
            if c not in r or set(d[i]) & set("FT"):
                continue
            if set(r) & set("SR") or ("K" in r and on and cnt(i, "K") >= 3):
                change(i, c, "", "저역 중복 후보")
        if (
            "S" in r
            and not set(d[i]) & set("SR")
            and not back
            and "K" in r
            and r["S"] < 82
            and on
            and cnt(i, "K") >= 3
        ):
            change(i, "S", "", "킥과 겹친 약한 스네어")
        if (
            "S" in r
            and r["S"] < 46
            and not back
            and "S" not in d[i]
            and not any("S" in src[j] for j in around(i))
        ):
            change(i, "S", "", "고립된 약음")
        # Keep backbeat and melodic fills ahead of incidental cymbal layers.
        if "O" in r and (
            (on and not (i % 16 == 12 and "O" in d[i]))
            or not any(set(src[j]) & set("HO") for j in range(i + 1, min(i + 5, n)))
        ):
            change(i, "O", "H", "하이햇 지속 정리", min(88, r["O"]))
        if (
            "C" in r
            and "C" not in d[i]
            and (not on or any("C" in a[j] for j in range(max(0, i - 4), i)))
        ):
            change(i, "C", "O" if i % 4 == 2 else "H", "연속 심벌 정리", 74)
        if (
            on
            and cnt(i, "HOC") >= 2
            and not set(r) & set("HOCFT")
            and set(d[i]) & set("HO")
            and set(r) & set("KS")
        ):
            change(i, "", "H", "정박 하이햇 연결", 69)
        if (
            i % 4 == 0
            and "C" in d[i]
            and "K" in r
            and i % 16 == 0
            and "C" not in r
            and cnt(i, "HOC") >= 2
        ):
            change(
                i, next((k for k in "HO" if k in r), ""), "C", "마디 첫 박 크래시", 94
            )
        if (
            "H" in r
            and i % 2
            and not set(d[i]) & set("HO")
            and (set(r) & set("SFT") or r["H"] < 75)
        ):
            change(i, "H", "", "약한 하이햇 겹침")
        if (
            not set(r) & set("SRTF")
            and "F" in src[i]
            and "K" in r
            and back
            and set(d[i]) & set("SR")
        ):
            change(i, "", "S", "백비트 복원", 86)

    # In any two adjacent 16th slots per hand, allow a single stroke at this tempo.
    def hands(i):
        return [c for c in a[i] if c != "K"]

    def priority(j, c):
        return (
            {"S": 10, "R": 9, "T": 8, "F": 7, "C": 6, "H": 3, "O": 4}[c]
            + (2 if c in d[j] else 0)
            + (1 if j % 4 == 0 else 0)
            + a[j][c] / 128
        )

    for i in range(n):
        while len(hands(i)) > 2:
            change(i, min(hands(i), key=lambda c: priority(i, c)), "", "두 손 한도")
        if i:
            while len(hands(i - 1)) + len(hands(i)) > 2:
                j, c = min(
                    ((j, c) for j in [i - 1, i] if len(hands(j)) > 1 for c in hands(j)),
                    key=lambda p: priority(*p),
                )
                change(j, c, "", "교대 타격 여유")
    for i, r in enumerate(a):
        if "O" in r and not any("H" in a[j] for j in range(i + 1, min(n, i + 5))):
            change(i, "O", "H", "하이햇 닫기 확보", min(r["O"], 78))
    return score(song, a, None), changes


def grade(song, level):
    """Beginner v2, intermediate restored groups, or the full playable part."""
    n = len(song["barStartSec"]) * 16
    src = [{} for _ in range(n)]
    for e in song["events"]:
        src[16 * (e["bar"] - 1) + e["step"]][e["articulation"]] = e["velocity"]
    a = [{} for _ in range(n)]

    def hands(i):
        return [k for k in a[i] if k != "K"]

    def has(r, keys):
        return bool(set(r) & set(keys))

    for st in range(0, n, 16):
        old = src[st : st + 16]
        if level == "advanced":
            a[st : st + 16] = [v.copy() for v in old]
            continue
        active = [j for j, r in enumerate(old) if r]
        if not active:
            continue
        kicks = sum("K" in r for r in old)
        shells = sum(has(r, "SRTF") for r in old)
        hats = sum(has(r, "HOC") for r in old)
        fill = sum(has(r, "SRTF") for r in old[12:]) >= 2
        groove = (len(active) >= 4 and kicks >= 2 and shells >= 1) or (
            len(active) >= 5 and hats >= 3 and kicks >= 1
        )
        if level == "beginner":
            # Round to eighths, favour the main beat on either side and avoid carrying into another bar.
            def snap(j):
                return min(14, ((j + 1) // 4) * 4 if j % 2 else j)

            candidates = sorted({snap(j) for j in active if "K" in old[j]})
            four = all("K" in old[j] for j in range(0, 16, 4))
            if groove and not four:
                candidates = [j for j in candidates if j not in (4, 12)]
                if not candidates:
                    candidates = [0, 8]
            if four:
                candidates = sorted(
                    [0, 4, 8, 12] + [j for j in candidates if j % 4 == 2][:1]
                )
            for j in candidates:
                if j >= 6 and all("K" in a[st + j - t] for t in (2, 4, 6)):
                    continue
                a[st + j]["K"] = 99 if j % 4 == 0 else 86
            if groove:
                for j in range(0, 16, 2):
                    if j > max(active) + 2 and max(active) < 12:
                        break
                    if j < min(active) - 1:
                        continue
                    if fill and j >= 12:
                        continue
                    crash = j == 0 and "C" in old[0]
                    a[st + j]["C" if crash else "H"] = (
                        91 if crash else (69 if j % 4 == 0 else 54)
                    )
                    if j in (4, 12) and shells:
                        a[st + j]["S"] = 92
            else:
                for j in active:
                    r = old[j]
                    p = snap(j)
                    if has(r, "SRTF") and (
                        p in (4, 12) or shells < 3 or not p % 4 or not kicks
                    ):
                        a[st + p]["S"] = 86 if p % 4 == 0 else 74
                    if has(r, "HOC") and (shells < 3 or not p % 4):
                        a[st + p]["H"] = 62
            if fill:
                for j, c in [
                    (12, "S"),
                    (14, "T" if any(has(v, "TF") for v in old[12:]) else "S"),
                ]:
                    a[st + j] = {c: 87 if j == 12 else 78}
        else:
            # Retain one syncopated kick per bar plus eighth-note kicks.
            fine = [j for j, r in enumerate(old) if j % 2 and "K" in r]
            best = max(fine, key=lambda j: (old[j]["K"], j % 4 == 3), default=-1)
            for j, r in enumerate(old):
                dst = a[st + j]
                if "K" in r and (j % 2 == 0 or j == best):
                    dst["K"] = r["K"]
                for k in r:
                    if k == "K":
                        continue
                    if k in "HO" and j % 2 and not (j % 4 == 3 and j >= 8 and k == "O"):
                        continue
                    if (
                        k in "SRTF"
                        and j % 2
                        and not (fill and j >= 12)
                        and not (j >= 8 and r[k] >= 75)
                    ):
                        continue
                    if (
                        k in "SR"
                        and r[k] < 53
                        and j not in (4, 12)
                        and not (fill and j >= 12)
                    ):
                        continue
                    c = "H" if k == "O" and j < 8 else "S" if k == "R" else k
                    dst[c] = r[k]
            if groove:
                for j in range(0, 16, 2):
                    i = st + j
                    if j < min(active) or j > max(active) + 1 or (fill and j >= 12):
                        continue
                    if (
                        not has(a[i], "HOCFT")
                        and (i == 0 or not hands(i - 1))
                        and not hands(i + 1)
                        and (hats >= 2 or j % 4 == 0)
                    ):
                        a[i]["H"] = 66 if not j % 4 else 54
                # Keep the original backbeat even when very soft.
                for j in (4, 12):
                    if has(old[j], "SR") and not has(a[st + j], "SR"):
                        a[st + j]["S"] = 81
    if level == "middle":
        # Recover complete rhythmic figures, favouring fills, accents and syncopation.
        budget = round(0.52 * sum(len(src[i]) - len(a[i]) for i in range(1, n, 2)))
        groups = []
        for b in range(0, n, 4):
            missed = [
                (i, c)
                for i in (b + 1, b + 3)
                for c in src[i]
                if ("S" if c == "R" else c) not in a[i]
            ]
            if not missed:
                continue
            rank = max(
                src[i][c] + (18 if c in "TF" else 10 if c == "K" else 0)
                for i, c in missed
            )
            if b % 16 == 12:
                rank += 14
            if b % 16 == 8 and sum(has(r, "TSFR") for r in src[b : b + 8]) >= 3:
                rank += 12
            groups.append((-rank, b, missed))
        used = Counter()
        for _, b, missed in sorted(groups):
            if budget <= 0:
                break
            if used[b // 16] >= 1 and b % 16 < 8:
                continue
            for i, c in missed:
                if c != "K":
                    if any(
                        len(hands(j)) + len(hands(i)) > 1
                        for j in (i - 1, i + 1)
                        if j < n
                    ):
                        continue
                    if c == "F" and any(
                        has(a[j], "HO") for j in (i - 2, i + 2) if 0 <= j < n
                    ):
                        c2 = "T"
                    else:
                        c2 = "S" if c == "R" else c
                    if c2 in a[i]:
                        continue
                else:
                    c2 = "K"
                a[i][c2] = src[i][c]
                budget -= 1
                used[b // 16] += 1
    for i, r in enumerate(a):
        if "O" in r and not any("H" in q for q in a[i + 1 : i + 5]):
            r["H"] = r.pop("O")
        if (
            level == "beginner"
            and i >= 6
            and all("K" in a[j] for j in range(i - 6, i + 1, 2))
        ):
            del a[i - 2 if i % 4 == 0 else i]["K"]
    if level == "beginner":
        last = -100
        for st in range(0, n - 16, 16):
            if st - last < 64:
                continue
            end = src[st + 12 : st + 16]
            if sum(bool(r) for r in a[st : st + 12]) < 4:
                continue
            accent = "C" in src[st + 16]
            if sum(has(r, "SRTF") for r in end) >= 2 or (
                accent and has(end[0], "SR") and has(end[2], "HO")
            ):
                tom = any(has(r, "TF") for r in end)
                for j, c in enumerate("SSTT" if tom else "SSSS"):
                    a[st + 12 + j] = {c: [95, 69, 82, 71][j]}
                if len(hands(st + 16)) > 1:
                    a[st + 15] = {}
                last = st
        last = -100
        for st in range(0, n, 16):
            if (
                st - last < 32
                or a[st + 13]
                or sum("H" in r for r in a[st : st + 16]) < 4
            ):
                continue
            opts = []
            for j in [3, 7, 9, 5, 11, 1]:
                i = st + j
                if "K" not in src[i]:
                    continue
                q = i + 1 if j % 4 == 3 else i - 1
                if q == st:
                    continue
                if any("K" in a[t] for t in [i - 1, i + 1] if t != q):
                    continue
                opts.append((src[i]["K"], i, q))
            if opts:
                _, i, q = max(opts)
                a[q].pop("K", None)
                a[i]["K"] = 86
                last = st
            elif (
                any(has(src[st + j], "HOSRTF") for j in (9, 11))
                and len(hands(st + 12)) <= 1
                and all(set(a[st + j]) == {"H"} for j in [8, 10])
            ):
                a[st + 9] = {"H": 53}
                a[st + 11] = {"H": 56}
                last = st
    return score(song, a, level)


def sticking(a):
    """Track the last two slots per hand. Backtrack the least-cost assignment."""
    pref = {"C": "R", "H": "R", "O": "R", "S": "L", "R": "L", "F": "R", "T": "L"}
    loc = {"C": 1, "H": 0, "O": 0, "S": 1, "R": 1, "F": 3, "T": 2}
    paths = {((None, None), (None, None)): 0}
    parents = []
    for i, row in enumerate(a):
        nxt = {}
        links = {}
        hands = [k for k in row if k != "K"]
        for choice in itertools.permutations(("R", "L"), len(hands)):
            cur = dict(zip(choice, hands))
            state = (cur.get("R"), cur.get("L"))
            for (prev, old), cost in paths.items():
                if any(u and v for u, v in zip(old, state)):
                    continue
                distance = [
                    abs(loc[v] - loc[prev[h]])
                    for h, v in enumerate(state)
                    if v and prev[h]
                ]
                penalty = sum(18 if d == 3 else 0.55 * d for d in distance)
                value = cost + sum(pref[v] != k for k, v in cur.items()) + penalty
                if (old, state) not in nxt or value < nxt[old, state]:
                    nxt[old, state] = value
                    links[old, state] = ((prev, old), cur)
        if not nxt:
            raise ValueError(
                f"Impossible hand assignment at bar {i // 16 + 1}, step {i % 16}"
            )
        paths = nxt
        parents.append(links)
    seq = [None] * len(a)
    key = min(paths, key=paths.get)
    for i in reversed(range(len(a))):
        key, seq[i] = parents[i][key]
    for i in range(2, len(a)):
        for hand in "RL":
            u, v = seq[i - 2].get(hand), seq[i].get(hand)
            if u and v and abs(loc[u] - loc[v]) == 3:
                j = i if v == "F" else i - 2
                if "T" in a[j]:
                    continue
                a[j]["T"] = a[j].pop("F")
                seq[j][hand] = "T"
    return seq


def score(base, a, level):
    song = deepcopy(base)
    n = len(a)
    offset = song["audioOffsetSec"]
    dt = 15 / song["bpm"]
    # Enforce the same constraints after restoring fills or simplifying the groove.
    for i, row in enumerate(a):
        if i >= 2 and all("K" in a[t] for t in range(i - 2, i + 1)):
            j = min(range(i - 2, i + 1), key=lambda j: (j % 4 == 0, a[j]["K"]))
            del a[j]["K"]
        limit = 1 if i and len(a[i - 1].keys() - {"K"}) else 2
        while len(row.keys() - {"K"}) > limit:
            c = next(c for c in "HOCRFTS" if c in row)
            del row[c]
        if i and len(row.keys() - {"K"}) and len(a[i - 1].keys() - {"K"}) > 1:
            c = next(c for c in "HOCRFTS" if c in a[i - 1])
            del a[i - 1][c]
    seq = sticking(a)
    gm = {"K": 36, "R": 37, "S": 38, "F": 41, "H": 42, "O": 46, "T": 48, "C": 49}
    events = []
    grid = []
    for i, r in enumerate(a):
        for c, v in r.items():
            limb = "RF" if c == "K" else next(k for k in seq[i] if seq[i][k] == c)
            if c in "HO":
                v = min(v, 83 if i % 4 == 0 else 72)
            if c == "C":
                v = min(106, v)
            events.append(
                {
                    "bar": i // 16 + 1,
                    "step": i % 16,
                    "code": "S" if c == "R" else c,
                    "articulation": c,
                    "note": gm[c],
                    "velocity": v,
                    "limb": limb,
                    "timeSec": round(offset + i * dt, 6),
                    "gridSec": round(offset + i * dt, 6),
                }
            )
        grid.append("".join(r).replace("R", "S"))

    def pack(g):
        return " ".join(g if g[1] or g[3] else g[::2] if g[2] else g[:1])

    for view, keep in zip(song["levels"], ["KS", "KSHOTFC"]):
        clean = ["".join(c for c in val if c in keep) for val in grid]
        view["bars"] = [
            [pack(clean[j : j + 4]) for j in range(i, i + 16, 4)]
            for i in range(0, n, 16)
        ]
    song.update(
        events=events,
        arrangementType="1인 드럼 세트",
        difficulty={"beginner": "초급", "middle": "중급", "advanced": "고급"}.get(
            level
        ),
        instruments=gm,
        model="Selective + Dettato / solo drum arrangement",
    )
    return song
