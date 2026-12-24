"""Project Dettato onto the source grid and merge only corroborated attacks."""

from copy import deepcopy

import mido
import numpy as np
from scipy.signal import find_peaks


def decode(p, v):
    notes = []
    for i, key in enumerate(range(27, 88)):
        for j in find_peaks(p[:, i], height=0.5, distance=3)[0]:
            notes.append(
                (
                    float(j) / 50,
                    key,
                    max(1, int(np.clip(v[j, i], 0, 1) * 127)),
                    round(float(p[j, i]), 5),
                )
            )
    return sorted(notes)


def model_hits(song, x, sr, probabilities, velocities):
    s = deepcopy(song)
    ref = abs(x).max()
    step = 15 / s["bpm"]
    offset = s["audioOffsetSec"]
    mapping = {
        36: "K",
        37: "S",
        38: "S",
        39: "S",
        40: "S",
        41: "F",
        42: "H",
        43: "F",
        44: "H",
        45: "T",
        46: "O",
        49: "C",
        51: "C",
        55: "C",
        57: "C",
    }
    selected = {}
    for t, key, v, q in decode(probabilities, velocities):
        i = round((t - offset) / step)
        if not 0 <= i < 16 * len(s["barStartSec"]) or key not in mapping:
            continue
        if (
            abs(x[max(0, int((t - 0.04) * sr)) : int((t + 0.06) * sr)]).max(initial=0)
            < 0.015 * ref
        ):
            continue
        code = mapping[key]
        family = "hat" if code in "HO" else "tom" if code in "TF" else code
        if (i, family) not in selected or q > selected[i, family][3]:
            selected[i, family] = (t, key, v, q)

    events = []
    lanes = [""] * (len(s["barStartSec"]) * 16)
    for (i, _), (t, k, v, q) in sorted(selected.items()):
        code = mapping[k]
        lanes[i] += code
        events.append(
            {
                "bar": i // 16 + 1,
                "step": i % 16,
                "code": code,
                "note": s["instruments"][code],
                "sourceNote": k,
                "velocity": v,
                "confidence": q,
                "timeSec": t,
                "gridSec": round(offset + i * step, 5),
                "deltaMs": round(1000 * (t - offset - i * step), 2),
            }
        )
    s.update(
        events=events,
        model="Dettato Drums / kit",
        difficulty=None,
        arrangementType=None,
    )

    def pack(g):
        return " ".join(g if g[1] or g[3] else g[::2] if g[2] else g[:1])

    for level, keep in zip(s["levels"], ["KS", "KSHOTFC"]):
        clean = ["".join(c for c in val if c in keep) for val in lanes]
        level["bars"] = [
            [pack(clean[j : j + 4]) for j in range(i, i + 16, 4)]
            for i in range(0, len(clean), 16)
        ]
    return s, sorted(selected.values())


def rim_candidates(song, bd):
    """Recover sharp, mid-frequency rim attacks only in unoccupied shell slots."""
    n = len(song["barStartSec"]) * 16
    g = song["audioOffsetSec"] + np.arange(n) * (15 / song["bpm"])
    j = np.round(g * 300).astype(int)
    blocked = {
        (e["bar"] - 1) * 16 + e["step"] for e in song["events"] if e["code"] in "KSTF"
    }

    def sample(lo, hi):
        return bd[np.clip(j[:, None] + np.arange(lo, hi), 0, len(bd) - 1)]

    m = sample(-9, 10).max(1)
    pre = sample(-21, -10).mean(1)
    mask = (
        (m[:, 5] > 20)
        & (m[:, 3] < 0.8 * m[:, 5])
        & (m[:, 6] >= 20)
        & (m[:, 5] > pre[:, 5] * 2)
        & (m[:, 0] < 20)
    )
    for i in np.flatnonzero(mask):
        i = int(i)
        if i in blocked or g[i] > song["durationSec"]:
            continue
        sig = bd[np.clip(j[i] + np.arange(-10, 11), 0, len(bd) - 1), 5]
        at = g[i] + (np.argmax(sig[4:] - sig[:-4]) - 8) / 300
        yield i, (float(at), 37, round(min(92, 40 + 4 * np.sqrt(m[i, 5]))))


def fam(k):
    if k == 36:
        return "K"
    if k in (37, 38, 39, 40):
        return "S"
    if k in (41, 43, 45, 48):
        return "T"
    return "Y"


def align_hits(song, rims, lags):
    """Reproject lag-corrected onsets, keeping each existing family slot unique."""
    step = 15 / song["bpm"]
    offset = song["audioOffsetSec"]
    tempo = mido.bpm2tempo(song["bpm"])
    size = 16 * len(song["barStartSec"])
    base = {}
    clock = []
    crossing = False
    for hit in song["events"]:
        i = (hit["bar"] - 1) * 16 + hit["step"]
        at = hit["timeSec"] - lags.get(hit["code"], 0)
        tick = max(0, round(at * 960e6 / tempo))
        seconds = tick * tempo / 960e6
        k = hit["note"]
        base[i, fam(k)] = (seconds, k, hit["velocity"])
        clock.append((tick, i, k, hit["velocity"]))
        crossing |= round((seconds - offset) / step) != i
    for i, (at, k, vel) in rims:
        base[i, "S"] = (round(at, 5), k, vel)
        clock.append((max(0, round(at * 960e6 / tempo)), i, k, vel))
    if not crossing:
        return base
    # When any onset crosses a boundary, reproduce the performance MIDI clock
    # (960 PPQ, 50-tick gates) so that chord members agree on the same instant.
    elapsed = 0.0
    last = 0
    occupied = set(base)
    result = {}
    for tick, k, vel, i in sorted(
        (t + d, k, 0 if d else v, i) for t, i, k, v in clock for d in (0, 50)
    ):
        elapsed += mido.tick2second(tick - last, 960, tempo)
        last = tick
        if not vel:
            continue
        target = round((elapsed - offset) / step)
        if (
            not 0 <= target < size
            or offset + target * step > song["durationSec"]
            or (target, fam(k)) in occupied
            or (target, fam(k)) in result
        ):
            target = i
        result[target, fam(k)] = elapsed, k, vel
    return result


def merge(song, b, model_notes, lags):
    s = deepcopy(song)
    step = 15 / s["bpm"]
    offset = s["audioOffsetSec"]

    def slot(t):
        return round((t - offset) / step)

    base = align_hits(s, rim_candidates(s, b), lags)
    det = {}
    for t, k, v, q in model_notes:
        key = slot(t), fam(k)
        if offset + key[0] * step > s["durationSec"]:
            continue
        if key not in det or det[key][3] < q:
            det[key] = (t, k, v, q)
    signals = {
        "K": b[:, 0],
        "S": b[:, 3],
        "T": b[:, 11],
        "Y": np.hypot(b[:, 9], b[:, 19]),
    }

    def env(t, f):
        j = round(t * 300)
        y = signals[f]
        start = max(0, j - 12)
        part = y[start : j + 19]
        if len(part) < 6:
            return 0.0, 0.0, 0.0, 0.0
        d = part[5:] - part[:-5]
        return (
            part.max(),
            d.max(),
            (np.argmax(d) + start - j + 2) / 300,
            part[:6].mean(),
        )

    notes = {}
    changes = []
    # Original RMS band values are measured before the final comparison renderer.
    for key, (t, k, v) in base.items():
        i, f = key
        q = det[key][3] if key in det else None
        nv = v
        if k in (38, 36):
            peak, rise, _, _ = env(t, f)
            ceiling = round(110 * (peak / (210 if f == "K" else 180)) ** 0.75)
            if key in det:
                ceiling = round(0.8 * ceiling + 0.2 * det[key][2])
            elif peak < 85:
                ceiling = round(0.80 * ceiling)
            nv = min(v, max(38, ceiling))
        elif k == 37:
            nv = min(112, round(v * 1.32))
        if nv != v:
            changes.append([i // 16 + 1, i % 16 + 1, "velocity", k, v, nv])
        notes[key] = (t, k, nv, q)
    for key, (t, k, v, q) in det.items():
        i, f = key
        if key in base or q < 0.8:
            continue
        peak, rise, shift, bg = env(t, f)
        if f == "Y":
            if peak < 12 or rise < 4 or peak < 2 * bg:
                continue
            if any((i, h) in base for h in "ST") and rise < 9:
                continue
            k = 46 if k == 46 else 49 if k in (49, 51, 55, 57) else 42
            nv = min(v, round(25 + 12 * np.sqrt(peak)))
        elif f == "K":
            if peak < 55 or rise < 35 or any((i, h) in base for h in "ST"):
                continue
            k = 36
            nv = min(v, round(110 * np.sqrt(peak / 210)))
        elif f == "S":
            if peak < 38 or rise < 25 or (i, "T") in base:
                continue
            k = 38
            nv = min(v, round(110 * np.sqrt(peak / 180)))
        else:
            continue
        at = t + float(np.clip(shift, -0.02, 0.02))
        if slot(at) != i:
            at = t
        notes[key] = (at, k, nv, q)
        changes.append([i // 16 + 1, i % 16 + 1, "add", k, 0, nv])
    mapping = {36: "K", 37: "S", 38: "S", 41: "F", 42: "H", 46: "O", 48: "T", 49: "C"}
    events = []
    lanes = [""] * (len(s["barStartSec"]) * 16)
    for key, (t, k, v, q) in sorted(notes.items()):
        i = key[0]
        code = mapping[k]
        lanes[i] += code
        events.append(
            {
                "bar": i // 16 + 1,
                "step": i % 16,
                "code": code,
                "note": s["instruments"][code],
                "sourceNote": k,
                "velocity": v,
                "dettatoFamilyScore": q,
                "origin": "base" if key in base else "dettato",
                "timeSec": t,
                "gridSec": round(offset + i * step, 5),
                "deltaMs": round(1000 * (t - offset - i * step), 2),
            }
        )
    s.update(
        events=events,
        model="Selective + Dettato",
        difficulty=None,
        arrangementType=None,
    )

    def pack(g):
        return " ".join(g if g[1] or g[3] else g[::2] if g[2] else g[:1])

    for level, keep in zip(s["levels"], ["KS", "KSHOTFC"]):
        clean = ["".join(c for c in val if c in keep) for val in lanes]
        level["bars"] = [
            [pack(clean[j : j + 4]) for j in range(i, i + 16, 4)]
            for i in range(0, len(clean), 16)
        ]
    return s, changes
