"""Turn Dettato probabilities into hits and confirm them with the stereo detector."""

import numpy as np
from scipy.signal import find_peaks

from bar_grid import BarGrid

CODES = {
    36: "K",
    **dict.fromkeys((37, 38, 39, 40), "S"),
    **dict.fromkeys((41, 43), "F"),
    **dict.fromkeys((45, 47, 48, 50), "T"),
    # The model often hears a bright or loose hi-hat as a tambourine or cabasa.
    **dict.fromkeys((42, 44, 54, 69), "H"),
    46: "O",
    **dict.fromkeys((51, 53, 59), "D"),
    **dict.fromkeys((49, 52, 55, 57), "C"),
}
FAMILY = {"K": "K", "S": "S", "H": "H", "O": "H", "T": "T", "F": "T", "C": "C", "D": "C"}
# Columns of bands.npy that carry each family.
BANDS = {
    "K": slice(0, 2),
    "S": slice(3, 8),
    "H": slice(8, 10),
    "T": slice(1, 5),
    "C": slice(7, 10),
}
# Lowest model probability when the detector also hears the family, and when it does not.
LIMITS = {
    "K": (0.5, 0.5),
    "S": (0.2, 0.3),
    "H": (0.3, 0.75),
    "T": (0.2, 0.2),
    "C": (0.3, 0.3),
}
INSTRUMENTS = {"C": 49, "D": 51, "O": 46, "H": 42, "T": 48, "S": 38, "F": 41, "K": 36}


def decode(probabilities, velocities):
    """One (seconds, key, velocity, probability) per family and probability peak."""
    notes = []
    for family, limits in LIMITS.items():
        keys = np.array([k for k, code in CODES.items() if FAMILY[code] == family]) - 27
        p = probabilities[:, keys]
        for j in find_peaks(p.max(1), height=min(limits), distance=3)[0]:
            key = keys[p[j].argmax()]
            velocity = max(1, int(np.clip(velocities[j, key], 0, 1) * 127))
            notes.append((float(j) / 50, int(key) + 27, velocity, float(p[j].max())))
    return sorted(notes)


def screen(notes, bands):
    """Drop notes in near silence and kicks with the spectrum of a snare body."""
    kept = []
    for family, span in BANDS.items():
        group = [n for n in notes if FAMILY[CODES[n[1]]] == family]
        if not group:
            continue
        frames = [round(n[0] * 300) for n in group]
        peak = np.array([bands[max(0, k - 6) : k + 27].max(0) for k in frames]) + 1e-5
        level = 20 * np.log10(np.linalg.norm(peak[:, span], axis=1))
        good = level > np.median(level) - 40
        if family == "K":
            ratio = 20 * np.log10(peak[:, 0] / np.hypot(peak[:, 2], peak[:, 3]))
            clear = np.array([n[3] >= 0.9 for n in group])
            good &= ratio >= np.median(ratio[clear] if clear.any() else ratio) - 15
        kept += [n for n, ok in zip(group, good) if ok]
    return sorted(kept)


def widen(notes):
    """Undo the flattened dynamics of snares and toms, with a clear stroke at 100.

    A labelled ghost note is about 12 dB softer than a plain snare. The model gives it
    30 velocity steps less, which the app plays only 4 dB softer.
    """
    clear = {
        family: np.percentile([n[2] for n in notes if FAMILY[CODES[n[1]]] == family] or [0], 75)
        for family in "ST"
    }
    for t, key, v, p in notes:
        family = FAMILY[CODES[key]]
        if family in clear:
            v = int(np.clip(round(100 + 2 * (v - clear[family])), 1, 125))
        yield t, key, v, p


def confirm(notes, heard):
    """Keep a note that is likely enough given whether the detector heard its family."""
    times = {
        family: np.array([k / 300 for k, code, _ in heard if FAMILY[code] == family])
        for family in LIMITS
    }
    for note in notes:
        family = FAMILY[CODES[note[1]]]
        supported = np.any(abs(times[family] - note[0]) < 0.035)
        if note[3] >= LIMITS[family][0 if supported else 1]:
            yield note


def rename(notes, wide_probabilities, bands, bpm):
    """Call the hi-hats of a ride passage rides.

    The model finds most ride strokes but names them hi-hats. A ride is duller than a
    hi-hat, and the model hears it better with the other instruments mixed in. Snares and
    toms make a hi-hat sound dull too, so a passage needs several such strokes in a bar and
    one that sounds between the other drums.
    """

    def loudest(p, codes):
        return max(p[key - 27] for key, code in CODES.items() if code in codes)

    def looks_like_ride(note):
        frame, k = round(note[0] * 50), round(note[0] * 300)
        p = wide_probabilities[max(0, frame - 2) : frame + 3].max(0) + 1e-4
        sound = np.sqrt(np.mean(bands[max(0, k - 1) : k + 15] ** 2, axis=0)) + 1e-7
        dullness = np.hypot(sound[7], sound[17]) / np.linalg.norm(sound[[8, 9, 18, 19]])
        likeness = loudest(p, "D") / loudest(p, "HO") * dullness**3
        return CODES[note[1]] == "D" or likeness > 0.3

    notes = list(notes)
    bar = 240 / bpm
    played = [n for n in notes if CODES[n[1]] in "HOD"]
    drums = np.array([n[0] for n in notes if FAMILY[CODES[n[1]]] in "KST"])
    times = np.array([n[0] for n in played])
    rides = np.array([looks_like_ride(n) for n in played], dtype=bool)
    alone = np.array([not np.any(abs(drums - t) <= 0.05) for t in times], dtype=bool)
    renamed = set()
    for note, ride in zip(played, rides):
        t = note[0]
        for start, end in ((t - bar - 0.01, t + 0.01), (t - 0.01, t + bar + 0.01)):
            near = (times > start) & (times < end)
            steady = rides[near].sum() >= 4 and rides[near].mean() > 0.5
            if ride and steady and np.any(rides & alone & near):
                renamed.add(note)
    return [(n[0], 51, *n[2:]) if n in renamed else n for n in notes]


def recover(notes, wide, bpm):
    """Add the rides that the separator left in the stem of other instruments.

    `wide` holds the notes heard with that stem mixed in. Guitars and keys can pass for a
    ride there, so a stroke counts only next to a bar full of rides. In such a passage a
    hi-hat that the drum stem lacks is one more stroke of the same hand.
    """

    def times(group, codes):
        return np.array([n[0] for n in group if CODES[n[1]] in codes])

    def count(group, start, end):
        return np.sum((group > start) & (group < end))

    notes = list(notes)
    bar, half = 240 / bpm, 7.5 / bpm
    played, rides = times(notes, "HOCD"), times(wide, "D")
    # The model often hears one ride stroke as a hi-hat too.
    hats = np.array([t for t in times(wide, "H") if not count(rides, t - half, t + half)])
    found = []
    for t, key, v, p in wide:
        passage = any(
            count(rides, *span) >= 6 and count(rides, *span) > count(hats, *span)
            for span in ((t - bar - 0.01, t + 0.01), (t - 0.01, t + bar + 0.01))
        )
        missing = CODES[key] == "H" and not count(played, t - half, t + half)
        if passage and (CODES[key] == "D" or missing):
            found.append((t, 51, v, p))
    return sorted(notes + found)


def score(notes, bpm, offset, duration, title, artist, lengths=()):
    """Place notes on the 16th grid, keeping the likeliest one per family and slot.

    `lengths` holds the 16ths of the first bars. The rest are whole 4/4 bars.
    """
    rest = (duration - offset) / (15 / bpm) - sum(lengths)
    grid = BarGrid(bpm, offset, [*lengths, *[16] * int(np.ceil(rest / 16))])
    bars = len(grid.lengths)
    slots = {}
    for note in notes:
        t, key, _, p = note
        i = round(grid.slot(t))
        at = i, FAMILY[CODES[key]]
        if 0 <= i < 16 * bars and grid.holds(i) and grid.seconds(i) <= duration:
            slots[at] = max(note, slots.get(at, note), key=lambda n: n[3])
    # The model often hears one ride stroke as a hi-hat too, and rates the hi-hat higher.
    for i, family in list(slots):
        if family == "H" and (i, "C") in slots and CODES[slots[i, "C"][1]] == "D":
            t, key, v, p = slots[i, "C"]
            hat = slots.pop((i, "H"))
            slots[i, "C"] = t, key, max(v, hat[2]), max(p, hat[3])
    # The model often hears one tom stroke as a snare too, and rates the snare about as high.
    for i, family in list(slots):
        if family == "T" and (i, "S") in slots and slots[i, "S"][3] < slots[i, "T"][3] + 0.2:
            del slots[i, "S"]
    if not slots:
        raise ValueError("No drum events on the estimated grid")
    short = [{"bar": i + 1, "beats": int(n) // 4} for i, n in enumerate(grid.lengths) if n < 16]
    return {
        "title": title,
        "artist": artist,
        "bpm": bpm,
        "parts": [f"{i + 1}–{min(i + 4, bars)}마디" for i in range(0, bars, 4)],
        "levels": [{"name": "킥 · 스네어"}, {"name": "전체 타격"}],
        "timeSignature": [4, 4],
        "audioOffsetSec": round(offset, 6),
        "durationSec": duration,
        "barStartSec": [grid.written(16 * i) for i in range(bars)],
        **({"shortBars": short} if short else {}),
        "instruments": INSTRUMENTS,
        "events": [
            {
                "bar": i // 16 + 1,
                "step": i % 16,
                "code": CODES[key],
                "note": INSTRUMENTS[CODES[key]],
                "sourceNote": key,
                "velocity": velocity,
                "confidence": round(p, 5),
                "timeSec": t,
                "gridSec": round(float(grid.seconds(i)), 5),
            }
            for (i, _), (t, key, velocity, p) in sorted(slots.items())
        ],
    }
