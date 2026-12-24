"""Check V3 hits against Dettato and separated-stem band energies.

Evidence weights are heuristics, not calibrated probabilities.
"""

from collections import Counter
from pathlib import Path

import numpy as np
from scipy.ndimage import percentile_filter
from scipy.signal import find_peaks

from bar_grid import BarGrid


def evidence(song: dict, folder: Path):
    """Use the advanced V3 grid as the common time base for all grades."""
    slots = BarGrid.of(song)
    dt = slots.step
    n = len(song["barStartSec"]) * 16
    old = [{} for _ in range(n)]
    for hit in song["events"]:
        old[(hit["bar"] - 1) * 16 + hit["step"]][hit["articulation"]] = hit["velocity"]

    def has(i, codes):
        return 0 <= i < n and bool(set(old[i]) & set(codes))

    bands = np.load(folder / "bands.npy")
    with np.load(folder / "dettato/output.npz", allow_pickle=False) as model:
        scores, velocity = model["p"], model["v"]
    if scores.ndim != 2 or scores.shape != velocity.shape or scores.shape[1] < 24:
        raise ValueError("Expected Dettato probability and velocity matrices at 50 Hz")
    if bands.ndim != 2 or bands.shape[1] < 20:
        raise ValueError("Expected 20 stereo energy bands at 300 Hz")

    def peaks(keys, cutoff):
        ids = np.array(keys) - 27
        q = scores[:, ids].max(axis=1)
        for i in find_peaks(q, height=cutoff, distance=2)[0]:
            t = i / 50
            step = slots.slot(t)
            if i < 4 or i >= len(q) - 7 or not (0 <= step < n - 0.5):
                continue
            key = ids[scores[i, ids].argmax()]
            yield step, t, float(q[i]), round(127 * velocity[i, key])

    def reference(x):
        # Block-level 95th percentile and adjacent blocks for quiet verses vs loud choruses.
        width = 600
        blocks = np.pad(x, (0, (-len(x)) % width)).reshape(-1, width)
        levels = np.percentile(blocks, 95, axis=1)
        smooth = percentile_filter(levels, 65, size=3, mode="nearest")
        return np.repeat(np.maximum(smooth, 0.26 * np.percentile(x, 99)), width)[
            : len(x)
        ]

    drum = np.linalg.norm(np.hypot(bands[:, 2:8], bands[:, 12:18]), axis=1)
    bass = np.hypot(bands[:, 0], bands[:, 10])
    kick_body = np.linalg.norm(np.hypot(bands[:, 1:4], bands[:, 11:14]), axis=1)
    dref = reference(drum)
    kref = reference(bass)
    bref = reference(kick_body)
    drum99 = max(np.percentile(drum, 99), 1e-8)
    bass99 = max(np.percentile(bass, 99), 1e-8)
    hits = []
    moves = []
    triplets = []
    seen = set()

    def add(step, at, art, vel, confidence, reason):
        grid = round(float(step) * 2) / 2
        key = (grid, art)
        if key in seen or grid < 0 or grid >= n:
            return
        if grid.is_integer() and has(int(grid), "SRTF" if art != "K" else "K"):
            return
        seen.add(key)
        hits.append(
            {
                "bar": int(grid // 16) + 1,
                "step": grid % 16,
                "articulation": art,
                "velocity": int(np.clip(round(vel), 25, 120)),
                "confidence": round(min(float(confidence), 0.99), 3),
                "timeSec": round(float(at), 5),
                "reason": reason,
            }
        )

    # Never create a new onset from a broad or fading tail. Compare the local peak to
    # the background immediately before it using a ~17ms spectral rise.
    snares = []
    for step, t, q, v in peaks([38, 40], 0.45):
        j = round(t * 300)
        if j < 11 or j + 14 > len(drum):
            continue
        delta = drum[j - 6 : j + 9] - drum[j - 11 : j + 4]
        h = j - 6 + int(delta.argmax())
        intensity = drum[h : h + 6].max()
        rise = delta.max()
        if intensity < max(0.075 * dref[j], 0.035 * drum99):
            continue
        if rise < 0.06 * dref[j] or rise < 0.26 * intensity:
            continue
        # Fused and model timestamps must have separate waveform support.
        at = h / 300
        if abs(at - t) > 0.025:
            continue
        p = slots.slot(at)
        peak = np.sqrt(intensity / drum99)
        conf = (
            0.58 * q
            + 0.25 * min(1.0, rise / (0.65 * intensity))
            + 0.17 * min(1.0, intensity / (0.30 * dref[j]))
        )
        vel = 0.46 * v + 0.54 * (107 * peak)
        snares.append((step, p, at, vel, conf, q))
    for i, (x, p, t, v, r, q) in enumerate(snares):
        if not i:
            continue
        a = round(x - 0.5)
        if not has(a, "SR"):
            continue
        if abs(x - a - 0.5) > 0.14 or abs(p - a - 0.5) > 0.16:
            continue
        x0, p0, tprev, _, _, q0 = snares[i - 1]
        if abs(x0 - a) > 0.16 or abs(p0 - a) > 0.16 or min(q, q0) < 0.46:
            continue
        if not (0.34 * dt <= t - tprev <= 0.66 * dt):
            continue
        art = "R" if has(a, "R") else "S"
        add(a + 0.5, t, art, v, max(0.72, r + 0.08), "double_attack")
        # Complete the roll when a third onset occupies the following whole slot.
        if i + 1 < len(snares):
            x1, p1, at1, v1, r1, _ = snares[i + 1]
            if (
                abs(x1 - a - 1) < 0.14
                and abs(p1 - a - 1) < 0.16
                and 0.33 * dt <= at1 - t <= 0.68 * dt
            ):
                add(a + 1, at1, art, v1, max(0.73, r1 + 0.10), "double_tail")
    # Whole-step gaps are recovered only with actual flanking roll evidence.
    for x, p, t, v, confidence, q in snares:
        a = round(x)
        if abs(x - a) > 0.18 or abs(p - a) > 0.20 or has(a, "SRTF"):
            continue
        neighbours = [has(a + d, "SR") for d in [-2, -1, 1, 2]]
        if not (
            neighbours[1]
            and neighbours[2]
            or all(neighbours[:2])
            or all(neighbours[2:])
        ):
            continue
        if q < 0.5 or confidence < 0.57:
            continue
        # Isolated overlapping kick/shell onsets can masquerade as a quiet snare.
        if has(a, "K") and q < 0.75:
            continue
        if has(a, "HO") and q < 0.6:
            continue
        art = (
            "R"
            if any(has(a + d, "R") for d in [-1, 1])
            and not any(has(a + d, "S") for d in [-1, 1])
            else "S"
        )
        add(a, t, art, v, max(0.70, confidence + 0.08), "roll_gap")
    # Flag coherent off-grid runs for manual comparison only, without changing the grid.
    for beat in range(0, n - 2, 4):
        offsets = [
            (x - beat, t)
            for x, p, t, v, r, q in snares
            if beat + 0.45 < x < beat + 3.65 and q > 0.52
        ]
        thirds = [
            (x, t)
            for x, t in offsets
            if abs(x - round(x * 1.5) / 1.5) < 0.13 and abs(x - round(x)) > 0.19
        ]
        if len(thirds) >= 2:
            triplets.append(
                {
                    "bar": beat // 16 + 1,
                    "step": beat % 16,
                    "unquantized": [round(float(x + beat % 16), 3) for x, t in thirds],
                }
            )
    # A late sub-bass swell alone does not justify moving the foot. Require an
    # earlier mid-bass attack, subsequent bass growth and a model-confirmed kick.
    all_k = [
        (round(x), t, q, v)
        for x, t, q, v in peaks([36], 0.80)
        if abs(x - round(x)) < 0.21
    ]
    k_slots = {a for a, _, _, _ in all_k}
    k_missing = 0
    for a, t, q, v in all_k:
        if has(a, "K"):
            continue
        k_missing += 1
        j = round(t * 300)
        if j < 13 or j + 29 > len(bass):
            continue
        body = (kick_body[j - 7 : j + 10] - kick_body[j - 12 : j + 5]).max()
        baseline = np.median(bass[j - 13 : j - 5])
        growth = bass[j - 3 : j + 29].max() - baseline
        if body < 0.14 * bref[j] or growth < 0.21 * kref[j]:
            continue
        if has(a + 1, "K") and a + 1 not in k_slots and a % 16 < 15:
            if (
                growth < 0.32 * kref[j]
                or bass[j + 8 : j + 29].max() < bass[j - 3 : j + 8].max()
            ):
                continue
            moves.append(
                {
                    "bar": a // 16 + 1,
                    "step": (a + 1) % 16,
                    "to": a % 16,
                    "confidence": round(q, 3),
                }
            )
        elif not has(a + 1, "K") and not has(a - 1, "K") and not has(a, "SRTF"):
            # Restrict new kick additions to repeated, clearly audible rhythmic cells.
            support = sum(a + d in k_slots for d in [-32, -16, 16, 32])
            if (
                support >= 2
                and growth >= 0.30 * kref[j]
                and (q >= 0.85 or support >= 3)
            ):
                add(
                    a,
                    t,
                    "K",
                    0.55 * v + 0.45 * min(100, 95 * np.sqrt(growth / bass99)),
                    q,
                    "kick_repeat",
                )
    hits.sort(key=lambda e: (e["bar"], e["step"]))
    return {
        "extra": hits,
        "kickMoves": moves,
        "stats": {
            "byReason": Counter(h["reason"] for h in hits),
            "kickCandidates": len(all_k),
            "missingKickBeforeAudit": k_missing,
            "possibleTuplets": triplets,
            "onsetTimeSource": "separated stereo bands @300 Hz with Dettato @50 Hz",
        },
    }
