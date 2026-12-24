"""Offline V4 refinement of three V3 arrangements from local analysis files."""

import argparse
import itertools
import json
import math
from pathlib import Path

import mido
import numpy as np
import soundfile as sf
from signal_audit import evidence

from bar_grid import BarGrid

GRADES = ["beginner", "middle", "advanced"]
SHELL = "SRTF"


def load(f):
    return json.loads(f.read_text("utf8"))


def code_in(row, keys):
    return next((x for x in keys if x in row), None)


def head(r):
    return code_in(r, SHELL)


def loc(x):
    return (x["bar"] - 1) * 16 + round(x["step"])


def vel(v):
    return int(np.clip(round(v), 26, 125))


def grids(s):
    a = [{} for t in range(len(s["barStartSec"]) * 16)]
    for e in s["events"]:
        c = "R" if e.get("sourceNote") == 37 else e.get("articulation", e["code"])
        a[loc(e)][c] = e["velocity"]
    return a


def runs(g):
    for hit, group in itertools.groupby(range(len(g)), key=lambda j: bool(head(g[j]))):
        ids = list(group)
        if hit and len(ids) >= 3:
            yield ids


def replace_hand(grid, i, c, v):
    grid[i] = {k: w for k, w in grid[i].items() if k == "K"}
    grid[i][c] = v


def contours(g, energy):
    # A rise must span more than one jump. Strong downbeat accents alone are not ramps.
    marks = []
    for r in runs(g):
        for b, group in itertools.groupby(r, key=lambda i: i // 16):
            seq = list(group)
            if len(seq) < 4:
                continue
            best = None
            for k in range(4, min(9, len(seq) + 1)):
                for off in range(len(seq) - k + 1):
                    sub = seq[off : off + k]
                    v = np.array([g[i][head(g[i])] for i in sub], float)
                    d = energy[sub]
                    sign = 1 if v[-1] > v[0] else -1
                    if sign * (v[-1] - v[0]) < 24 or sign * (d[-1] - d[0]) < 4.5:
                        continue
                    if (
                        sum(sign * np.diff(v) >= 5) < 2
                        or sum(sign * np.diff(d) >= 1.3) < 2
                    ):
                        continue
                    if (
                        np.min(sign * np.diff(v)) < -24
                        or np.min(sign * np.diff(d)) < -4
                    ):
                        continue
                    if (
                        min(sign * np.corrcoef(range(k), a)[0, 1] for a in (v, d))
                        < 0.76
                    ):
                        continue
                    score = k + 0.015 * abs(v[-1] - v[0])
                    if best is None or score > best[0]:
                        best = (score, sub, sign)
            if best:
                marks.append(best[1:])
    return marks


def tie_break_hands(notes, dt):
    # Keep the complete roll if possible. Only auxiliary cymbals yield to nearby shell hits.
    times = sorted(t for t, r in notes.items() if r.keys() - {"K"})
    pref = {"H": "R", "O": "R", "C": "R", "F": "R", "S": "L", "R": "L", "T": "L"}
    pos = {"H": 0, "O": 0, "C": 1, "S": 1, "R": 1, "T": 2, "F": 3}
    for k, i in enumerate(times):
        r = notes[i]
        near = (k and i - times[k - 1] <= 1.001) or (
            k + 1 < len(times) and times[k + 1] - i <= 1.001
        )
        limit = 1 if near else 2
        while len(r.keys() - {"K"}) > limit:
            c = code_in(r, "HOCRFTS")
            del r[c]
    # Dynamic programming across the two most recent strokes per hand.
    paths = {((None, None), (None, None)): 0}
    links = []
    for j, i in enumerate(times):
        hits = sorted(notes[i].keys() - {"K"})
        new = {}
        prev = {}
        for pair, cost in paths.items():
            for order in itertools.permutations([0, 1], len(hits)):
                cur = [None, None]
                for hand, c in zip(order, hits):
                    cur[hand] = c
                total = cost
                for hand, c in enumerate(cur):
                    if not c:
                        continue
                    total += int(pref[c] != "RL"[hand])
                    for back in (1, 2):
                        last = pair[-back][hand]
                        if not last:
                            continue
                        gap = i - times[j - back]
                        if gap * dt < 0.098 or (back == 1 and gap <= 1.001):
                            total = np.inf
                        if gap < 2.1:
                            total += 0.65 * abs(pos[last] - pos[c]) + (
                                20 if abs(pos[last] - pos[c]) == 3 else 0
                            )
                        break
                key = (pair[1], tuple(cur))
                if total < new.get(key, np.inf):
                    new[key] = total
                    prev[key] = pair
        if not new:
            raise ValueError(("Unplayable", i, notes[i]))
        links.append(prev)
        paths = new
    key = min(paths, key=paths.get)
    mapping = {}
    for i, prev in reversed(list(zip(times, links))):
        for c, h in zip(key[-1], "RL"):
            if c:
                mapping[i, c] = h
        key = prev[key]
    last = {}
    for i in times:
        for c in list(notes[i].keys() - {"K"}):
            h = mapping[i, c]
            if h in last:
                j, d = last[h]
                if (i - j) * dt < 0.098 - 1e-6:
                    raise ValueError("Hand interval below 98 ms")
                if i - j <= 2.01 and abs(pos[d] - pos[c]) == 3:
                    u = i if c == "F" else j
                    if "T" not in notes[u]:
                        notes[u]["T"] = notes[u].pop("F")
                        mapping[u, "T"] = mapping.pop((u, "F"))
                        if c == "F":
                            c = "T"
            last[h] = (i, c)
    return mapping


class Song:
    def __init__(
        self,
        v3: Path,
        src: Path,
        stem: Path,
        out: Path,
        *,
        analysis: Path | None = None,
    ):
        analysis = analysis or src
        self.out = out
        self.stem = stem
        self.scores = [load(v3 / x / "song.json") for x in GRADES]
        s = self.scores[-1]
        if s["bpm"] <= 0 or not s["barStartSec"]:
            raise ValueError("Missing tempo or bar grid")
        for grade, score in zip(GRADES, self.scores):
            if "dynamics" in score or any(
                score.get(key) != s.get(key)
                for key in ("bpm", "barStartSec", "audioOffsetSec", "shortBars")
            ):
                raise ValueError(
                    f"Expected V3 with matching tempo and timing for {grade}"
                )
            if any(
                e["step"] not in range(16) or not 1 <= e["bar"] <= len(s["barStartSec"])
                for e in score["events"]
            ):
                raise ValueError(f"Invalid V3 grid for {grade}")
        self.v3 = [grids(s) for s in self.scores]
        original = load(src / "fusion/conservative-song.json")
        self.fused = grids(original)
        self.rawtimes = {
            (loc(e), e.get("sourceNote", e["note"])): e["timeSec"]
            for e in original["events"]
        }
        self.det = [{} for _ in self.fused]
        for e in load(src / "pretrained/song.json")["events"]:
            c = e["code"]
            i = loc(e)
            self.det[i][c] = max(e["confidence"], self.det[i].get(c, 0))
        s = self.scores[-1]
        self.bpm = s["bpm"]
        self.dt = 15 / self.bpm
        self.grid = BarGrid.of(s)
        self.n = n = len(self.fused)
        if n != 16 * len(s["barStartSec"]):
            raise ValueError("Analysis and V3 score lengths differ")
        self.ev = evidence(s, analysis)
        bands = np.load(analysis / "bands.npy")
        # Robust local evidence in each attack window, preserving the unnormalised contour.
        m = np.rint(self.grid.seconds(np.arange(n)) * 300).astype(int)

        def band(ix):
            a = np.linalg.norm(bands[:, ix], axis=1)
            return 20 * np.log10(
                1e-5 + np.array([max(a[max(0, k - 9) : k + 15], default=0) for k in m])
            )

        self.eng = band([2, 3, 4, 5, 6, 7])
        self.low = band([0, 1])
        self.high = band([8, 9, 18, 19])
        self.side = band([11, 12])
        self.advanced = [r.copy() for r in self.v3[-1]]
        self.changes = []
        self.refine()

    def refine(self):
        A = self.advanced
        for v in self.ev.get("kickMoves", []):
            if v["confidence"] < 0.75:
                continue
            i = loc(v)
            j = (v["bar"] - 1) * 16 + int(v["to"])
            if "K" in A[i] and "K" not in A[j] and abs(i - j) == 1:
                A[j]["K"] = A[i].pop("K")
                self.changes.append((i, "kick", j))
        for e in self.ev.get("extra", []):
            if e["articulation"] == "K" and e["confidence"] >= 0.80:
                i = loc(e)
                if not any("K" in r for r in A[i - 1 : i + 2]):
                    A[i]["K"] = vel(e["velocity"])
                    self.changes.append((i, "repeated_kick", A[i]["K"]))
        # Only bridge holes in a steady eighth-note hat line with matching model
        # and treble transients. A rest next to a roll or a break is left intact.
        for i in range(4, self.n - 4, 2):
            if A[i].keys() - {"K"} or self.det[i].get("H", 0) < 0.72:
                continue
            close = [i - 4, i - 2, i + 2, i + 4]
            if sum(bool(code_in(self.v3[-1][j], "HO")) for j in close) < 2:
                continue
            if any(A[j].keys() - {"K"} for j in (i - 1, i + 1)):
                continue
            if self.high[i] - max(self.high[i - 1], self.high[i + 1]) < 3:
                continue
            A[i]["H"] = vel(49 + 20 * self.det[i]["H"])
            self.changes.append((i, "hat", A[i]["H"]))
        # Recover masked accents only in shell passages. Never add a tom merely because of stereo width.
        for i, (r, f, d) in enumerate(zip(A, self.fused, self.det)):
            s = code_in(r, "SR")
            tom = code_in(f, "TF")
            if not s or not tom or "K" in r or r[s] > 62 or f[tom] - r[s] < 32:
                continue
            dense = sum(bool(head(v)) for v in A[max(i - 3, 0) : i + 4]) >= 3
            if not dense:
                continue
            proof = max(d.get("F", 0), d.get("T", 0))
            if proof >= 0.62 or (
                self.side[i] >= 33 and d.get("S", 0) < 0.58 and f[tom] >= 91
            ):
                r.pop(s)
                r[tom] = vel(0.87 * f[tom] + 0.13 * 80)
                self.changes.append((i, "restore_tom", tom))
            elif self.eng[i] > 40:
                r[s] = vel(0.65 * r[s] + 0.35 * f[tom])
                self.changes.append((i, "accent", s))
        # Blend the measured attack with the original velocity, with a median reference per family.
        for sky, arr in [
            ("K", self.low),
            ("SR", self.eng),
            ("TF", self.eng),
            ("HO", self.high),
        ]:
            data = [(i, k) for i, r in enumerate(A) for k in sky if k in r]
            if len(data) < 5:
                continue
            mid = np.median([arr[i] for i, k in data])
            ref = np.median([A[i][k] for i, k in data])
            for i, k in data:
                v = A[i][k]
                if k in "SR" and "K" in A[i]:
                    continue
                if k in "HO" and head(A[i]):
                    continue
                delta = float(np.clip((ref + 2.55 * (arr[i] - mid) - v) * 0.20, -6, 6))
                A[i][k] = vel(v + delta)
        self.marks = contours(A, self.eng)
        # For a single voiced snare phrase use the measured RMS envelope as an
        # additional constraint. A mixed chord is not a trustworthy snare level.
        # The same kit maps velocity to amplitude with exponent 1.35.
        with sf.SoundFile(self.stem) as stem:
            for ids, direction in self.marks:
                if any(set(A[i]) != {"S"} for i in ids):
                    continue
                envelope = []
                for i in ids:
                    stem.seek(
                        max(
                            0,
                            round((self.grid.seconds(i) - 0.02) * stem.samplerate),
                        )
                    )
                    x = stem.read(round(0.1 * stem.samplerate))
                    if not x.size:
                        raise ValueError("Drum stem ends before the score")
                    envelope.append(float(np.sqrt(np.mean(x * x))))
                if (
                    min(envelope) < 0.001
                    or direction * (envelope[-1] - envelope[0]) <= 0
                ):
                    continue
                peak = max(A[i]["S"] for i in ids)
                for i, x in zip(ids, envelope):
                    target = peak * (x / max(envelope)) ** (1 / 1.35)
                    old = A[i]["S"]
                    A[i]["S"] = vel(old + np.clip(0.90 * (target - old), -16, 16))
                    self.changes.append((i, "envelope", A[i]["S"]))
        self.phrases = list(runs(A))

    def shape(self, level):
        A = self.advanced
        if level == "advanced":
            return [r.copy() for r in A]
        beginner = level == "beginner"
        g = [r.copy() for r in self.v3[GRADES.index(level)]]
        for i, action, value in self.changes:
            if action == "kick" and "K" in g[i]:
                g[value]["K"] = g[i].pop("K")
            if action == "repeated_kick" and (not beginner or i % 2 == 0):
                g[i]["K"] = value
            if action == "hat" and not beginner and not (g[i].keys() - {"K"}):
                g[i]["H"] = value
        for i, r in enumerate(g):
            if not r:
                continue
            # Respect real rests longer than half a beat rather than bridging them with a new groove.
            if not any(A[max(i - 2, 0) : i + 3]):
                r.clear()
                continue
            for c, w in list(r.items()):
                k = (
                    c
                    if c in A[i]
                    else head(A[i])
                    if c in SHELL
                    else code_in(A[i], "HO")
                    if c in "HO"
                    else None
                )
                if k:
                    if (
                        c in SHELL
                        and k in "TF"
                        and c in "SR"
                        and "K" not in r
                        and not beginner
                    ):
                        r.pop(c)
                        c = k
                    v = A[i][k]
                    if beginner:
                        v = vel(0.78 * v + 0.22 * w)
                        if c == "H":
                            v = min(78, v)
                    r[c] = v
                elif c in "HK":
                    env = self.high if c == "H" else self.low
                    local = env[max(0, i - 16) : i + 17]
                    active = local[local > 5]
                    if len(active):
                        r[c] = vel(
                            w + np.clip(0.7 * (env[i] - np.median(active)), -9, 5)
                        )
        if beginner:
            for j in range(12, self.n, 16):
                old = self.v3[0][j : j + 4]
                if not all(head(r) for r in old):
                    continue
                # Replace synthetic last-beat rolls with the actual source phrase or eighth-note pulse.
                ids = [i for i in range(j, j + 4) if head(A[i])]
                if len(ids) >= 3:
                    for i in range(j, j + 4):
                        g[i] = {}
                        if head(A[i]):
                            k = head(A[i])
                            g[i]["T" if k in "TF" else "S"] = A[i][k]
                        if "K" in A[i] and i % 2 == 0 and not g[i]:
                            g[i]["K"] = A[i]["K"]
                else:
                    for i in range(j, j + 4):
                        g[i] = {}
                        if i % 2 == 0:
                            if "K" in A[i]:
                                g[i]["K"] = A[i]["K"]
                            if head(A[i]):
                                g[i]["S"] = A[i][head(A[i])]
                            if code_in(A[i], "HOC") or (i == j and head(A[i])):
                                g[i]["H"] = 67 if i == j else 54
                    if len(ids) >= 1 and not any(head(r) for r in g[j : j + 4]):
                        p = ids[0]
                        g[p - p % 2]["S"] = A[p][head(A[p])]
                self.changes.append((j, "beginner_phrase", len(ids)))
        # Preserve the shape of a run, including its quiet start. Long runs at high tempo
        # get a lighter entrance in the intermediate score and a full last beat.
        for ids in self.phrases:
            for _, group in itertools.groupby(ids, key=lambda i: i // 16):
                part = list(group)
                if len(part) < 3:
                    continue
                if beginner:
                    if len(part) < 4:
                        continue
                    last = (part[-1] // 4) * 4
                    take = [i for i in part if i >= last]
                    if len(take) < 3:
                        take = part[-4:]
                    if len(take) > 4:
                        take = take[-4:]
                    if last % 16 < 8 and len(part) < 6:
                        continue
                    for i in part:
                        if i in take:
                            c = head(A[i])
                            replace_hand(g, i, "T" if c in "TF" else "S", A[i][c])
                        elif i % 2 != 0:
                            g[i].clear()
                        elif head(g[i]):
                            replace_hand(g, i, "S", vel(A[i][head(A[i])] * 0.92))
                    continue
                for i in part:
                    if len(part) > 7 and self.bpm >= 120 and i < part[-1] - 3 and i % 2:
                        g[i] = {c: v for c, v in g[i].items() if c == "K"}
                        continue
                    c = head(A[i])
                    replace_hand(g, i, "S" if c == "R" else c, A[i][c])
        if beginner:
            # Never introduce four successive eighth-note kicks in the easier arrangement.
            for i in range(6, self.n):
                if all("K" in g[i - k] for k in (0, 2, 4, 6)):
                    g[i - 2 if not i % 4 else i].pop("K")
        return g

    def export(self, level):
        base = self.scores[GRADES.index(level)]
        dest = self.out / level
        dest.mkdir(exist_ok=True)
        g = self.shape(level)
        for i in range(len(g)):
            if i >= 2 and all("K" in v for v in g[i - 2 : i + 1]):
                j = min(range(i - 2, i + 1), key=lambda j: (j % 4 == 0, g[j]["K"]))
                del g[j]["K"]
        notes = {
            i: r
            for i, r in enumerate(g)
            if r and self.grid.holds(i) and self.grid.written(i) <= base["durationSec"]
        }
        extras = {}
        for e in self.ev.get("extra", []):
            x = e["step"]
            i = (e["bar"] - 1) * 16 + x
            c = e["articulation"]
            if (
                level != "advanced"
                or c not in SHELL
                or e["confidence"] < 0.70
                or i >= self.n
                or not self.grid.holds(i)
                or self.grid.written(i) > base["durationSec"]
                or (i % 1 and self.dt < 0.098)
            ):
                continue
            if i != int(i) and (i * 2) % 1:
                continue
            if head(notes.get(i, {})) or "K" in notes.get(i, {}):
                continue
            if i in notes and (e["confidence"] < 0.82 or "C" in notes[i]):
                continue
            if i % 1 and not any(
                head(notes.get(k, {})) for k in (int(i), math.ceil(i))
            ):
                continue
            if any(0 < abs(i - j) < 0.50 for j in notes):
                continue
            notes[i] = {c: vel(e["velocity"])}
            extras[i] = e
        if not notes:
            raise ValueError(f"No playable hits for {level}")
        # Slots skip over the missing end of a short bar. Hands need the real distance.
        at = {i: float(self.grid.sixteenths(i)) for i in notes}
        assign = tie_break_hands({at[i]: r for i, r in notes.items()}, self.dt)
        dyn = []
        for ids, sign in self.marks:
            sub = [i for i in ids if head(notes.get(i, {}))]
            if len(sub) < 3 or sub[-1] - sub[0] > len(sub):
                continue
            vv = [notes[i][head(notes[i])] for i in sub]
            if sign * (vv[-1] - vv[0]) >= 18:
                dyn.append(
                    {
                        "bar": sub[0] // 16 + 1,
                        "start": sub[0] % 16,
                        "end": sub[-1] % 16,
                        "kind": "crescendo" if sign > 0 else "diminuendo",
                    }
                )
        # Mark only exceptional accents and very soft unaccompanied snare strokes.
        events = []
        gm = base["instruments"] | {"D": 51}
        cymbals = dict(base.get("cymbals", []))

        def written(i, k):
            """Write a hi-hat as a ride when the nearest stroke in the song is one."""
            near = min(cymbals, key=lambda j: abs(i - j)) if k == "H" and cymbals else None
            return "D" if cymbals.get(near) == "D" else k

        for i in sorted(notes):
            r = notes[i]
            for k, v in sorted(r.items()):
                bar = int(i // 16) + 1
                step = i % 16
                if step == int(step):
                    step = int(step)
                near = [
                    a[head(a)]
                    for j, a in enumerate(g[max(0, int(i) - 6) : int(i) + 7])
                    if head(a)
                ]
                accent = (
                    k in SHELL
                    and v >= 103
                    and len(near) >= 3
                    and v >= np.median(near) + 17
                    and v >= max(near) - 3
                )
                ghost = (
                    k == "S"
                    and v <= 48
                    and "K" not in r
                    and len(near) >= 2
                    and max(near) >= 80
                    and level != "beginner"
                )
                t = self.grid.written(i)
                row = {
                    "bar": bar,
                    "step": step,
                    "code": "S" if k == "R" else written(i, k),
                    "articulation": written(i, k),
                    "note": gm[written(i, k)],
                    "velocity": v,
                    "limb": "RF" if k == "K" else assign[at[i], k],
                    "timeSec": t,
                    "gridSec": t,
                    "accent": bool(accent),
                    "ghost": bool(ghost),
                }
                if i in extras:
                    row.update(
                        sourceTimeSec=extras[i]["timeSec"], reason=extras[i]["reason"]
                    )
                elif (i, gm[k]) in self.rawtimes:
                    row["sourceTimeSec"] = self.rawtimes[i, gm[k]]
                events.append(row)
        s = {
            **base,
            "instruments": gm,
            "model": "V4 local experiment • phrase dynamics",
            "events": events,
            "dynamics": dyn,
            "grid": "16th step, half steps for 32nds",
        }
        s["levels"] = []
        for name, allowed in [("킥 · 스네어", "KS"), ("전체 타격", "KSHOTFCD")]:
            bars = []
            for b in range(0, self.n, 16):
                beats = []
                for j in range(b, b + 16, 4):
                    hits = [
                        "".join(
                            c
                            for k in notes.get(j + n / 2, {})
                            if (c := "S" if k == "R" else written(j + n / 2, k)) in allowed
                        )
                        for n in range(8)
                    ]
                    stride = (
                        1
                        if any(hits[1::2])
                        else 2
                        if any(hits[2::4])
                        else 4
                        if hits[4]
                        else 8
                    )
                    beats.append(" ".join(hits[::stride]))
                bars.append(beats)
            s["levels"].append({"name": name, "bars": bars})
        mid = mido.MidiFile(type=0, ticks_per_beat=960)
        tr = mid.add_track()
        tr.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(self.bpm)))

        def tick(slot):
            return round(float(self.grid.sixteenths(slot)) * 240)

        last = 0
        beats = [n // 4 for n in self.grid.lengths]
        meters = [
            (tick(16 * i), -1, int(n)) for i, n in enumerate(beats) if i and n != beats[i - 1]
        ]
        tr.append(mido.MetaMessage("time_signature", numerator=beats[0], denominator=4))
        for now, key, v in sorted(
            meters
            + [
                (
                    tick((e["bar"] - 1) * 16 + e["step"]) + delta,
                    e["note"],
                    0 if delta else e["velocity"],
                )
                for e in events
                for delta in [0, 60]
            ]
        ):
            if key < 0:
                tr.append(
                    mido.MetaMessage(
                        "time_signature", numerator=v, denominator=4, time=now - last
                    )
                )
            else:
                tr.append(
                    mido.Message(
                        "note_on" if v else "note_off",
                        note=key,
                        channel=9,
                        velocity=v,
                        time=now - last,
                    )
                )
            last = now
        tr.append(mido.MetaMessage("end_of_track", time=tick(self.n) - last))
        mid.save(dest / "play.mid")
        (dest / "song.json").write_text(
            json.dumps(s, ensure_ascii=False, indent=1), "utf8"
        )
        print(
            level,
            len(events),
            len(extras),
            "accent",
            sum(e["accent"] for e in events),
            "ghost",
            sum(e["ghost"] for e in events),
            dyn,
        )

    def run(self):
        self.out.mkdir(parents=True, exist_ok=False)
        (self.out / "evidence.json").write_text(
            json.dumps(self.ev, indent=2, ensure_ascii=False), "utf8"
        )
        for grade in GRADES:
            self.export(grade)
        (self.out / "decisions.json").write_text(
            json.dumps(
                [
                    {"bar": i // 16 + 1, "step": i % 16, "action": k, "value": v}
                    for i, k, v in self.changes
                ],
                ensure_ascii=False,
                indent=2,
            ),
            "utf8",
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--v3",
        type=Path,
        required=True,
        help="Folder with beginner, middle and advanced song.json files",
    )
    parser.add_argument(
        "--analysis", type=Path, required=True, help="Song-specific analysis directory"
    )
    parser.add_argument(
        "--stem", type=Path, required=True, help="Aligned separated drum stem"
    )
    parser.add_argument(
        "--out",
        type=Path,
        required=True,
        help="New output directory outside this repository",
    )
    args = parser.parse_args()
    out = args.out.resolve()
    if out.exists() or out.is_relative_to(Path(__file__).resolve().parents[2]):
        parser.error("Choose an unused output directory outside the repository")
    Song(args.v3, args.analysis, args.stem, out).run()


if __name__ == "__main__":
    main()
