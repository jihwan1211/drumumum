"""Detect stereo attacks, estimate a constant tempo and find the bar starts."""

from itertools import product

import numpy as np
from audio_analysis import RATE, read_mix
from scipy.ndimage import uniform_filter1d
from scipy.signal import find_peaks

from fusion import CODES, decode

gm = {"C": 49, "O": 46, "H": 42, "T": 48, "S": 38, "F": 41, "K": 36}


def rise(y, dist, cut):
    z = uniform_filter1d(y, 4)
    diff = z - np.roll(z, 9)
    diff[:9] = 0
    p = find_peaks(diff, height=cut, distance=dist, prominence=0.65 * cut)[0]
    for i in p:
        k = i - 9 + np.argmax(np.diff(z[i - 9 : i + 3]))
        yield k, diff[i]


def detect(b, scale=1):
    hits = []
    for typ, sig, dist, cut in [
        ("K", b[:, 0], 25, 70),
        ("S", b[:, 3] - 0.12 * b[:, 1], 23, 32),
        ("T", b[:, 11] + b[:, 12], 26, 32),
    ]:
        for k, v in rise(sig, dist, cut * scale):
            m = b[k : k + 18].max(0)
            if typ == "K" and m[0] < 0.45 * m[1] and m[11] > 30:
                continue
            code = typ
            if typ == "T":
                code = "F" if m[10] > 0.23 * m[11] else "T"
            hits.append((k, code, v / cut))
    # High-frequency attacks. Discount broadband energy from simultaneous shells.
    high = np.hypot(b[:, 9], b[:, 19])
    cym = uniform_filter1d(high + 0.6 * b[:, 18] + 0.22 * b[:, 17], 3)
    for k, v in rise(cym, 29, 6 * scale):
        if k + 42 >= len(b):
            continue
        m = b[k : k + 17].max(0)
        shell = max(0, m[3] - 0.15 * m[1])
        sustain = cym[k + 20 : k + 42].mean()
        tail = b[k + 24 : k + 44, 18].mean()
        if (
            v < scale * 6 + min(21, shell * 0.14) + 0.06 * m[11]
            and sustain < 10 * scale
        ):
            continue
        if shell > 60 and sustain < 9 and m[9] < 0.13 * shell:
            continue
        if m[11] > 30 and sustain < 9:
            continue
        prior = cym[max(0, k - 14) : k - 4].mean() if k > 4 else 0
        if prior > 18 and v < prior * 0.48:
            continue
        code = (
            "C"
            if tail > 17 and tail > 1.35 * b[k + 12 : k + 42, 9].mean() and sustain > 16
            else "O"
            if sustain > 12 and sustain > 0.42 * v
            else "H"
        )
        hits.append((k, code, v / 6))
    return sorted(hits)


def model_onsets(probabilities, velocities):
    """Model attacks as (300 Hz frame, code, weight), one per code and instant."""
    strongest = {}
    for t, key, velocity, _ in decode(probabilities, velocities):
        if key in CODES:
            at = round(t * 300), CODES[key]
            strongest[at] = max(velocity / 32, strongest.get(at, 0))
    return sorted((k, code, weight) for (k, code), weight in strongest.items())


def grid_phase(raw, bpm):
    """Mean direction of every onset on the 16th grid. Its length is 1 on a perfect grid."""
    t = np.unique([k / 300 for k, _, _ in raw])
    return np.mean(np.exp(2j * np.pi * t * bpm / 15))


def backbeat(raw, bpm, meter):
    """Score kicks on odd beats and snares on even beats for each 300 Hz bar phase."""
    beat = 60 / bpm
    phase = np.linspace(0, meter, round(meter * beat * 300), endpoint=False)
    fit = 0
    for c in "KS":
        t, w = map(np.array, zip(*((k / 300, min(4, v)) for k, a, v in raw if a == c)))
        pos = (t / beat) % meter
        score = np.zeros(len(phase))
        per_beat = []
        for j in range(meter):
            if (c == "K") != (j % 2 == 0):
                continue
            delta = (pos[:, None] - phase - j + meter / 2) % meter - meter / 2
            component = np.average(
                np.exp(-0.5 * (delta * beat / 0.033) ** 2), axis=0, weights=w
            ) * (1.35 if c == "K" and j == 0 else 1)
            score += component
            per_beat.append(component)
        if meter == 4 and c == "S":
            score *= 0.5 + np.minimum(*per_beat) / (score + 1e-10)
        fit += score
    return fit


def tempo(raw):
    """Pick the BPM whose 16th grid holds every onset and whose backbeat fits 4/4."""
    t, w = {}, {}
    for c in "KS":
        pulses = [(k / 300, min(4, v)) for k, a, v in raw if a == c]
        if len(pulses) < 2:
            raise ValueError("Not enough kick and snare onsets to estimate tempo")
        t[c], w[c] = map(np.array, zip(*pulses))

    def pulse(rate):
        return sum(
            abs(np.average(np.exp(2j * np.pi * t[c] * rate / 60), weights=w[c]))
            for c in "KS"
        )

    rates = np.arange(5600, 14401) / 20
    strength = np.array([pulse(rate) for rate in rates])
    # Quarter notes alone repeat equally well at several multiples of the beat.
    strong = find_peaks(np.pad(strength, 1), height=0.9 * strength.max())[0] - 1
    candidates = []
    for sub, div in product(rates[strong], [2, 8 / 3, 3, 4, 6, 8]):
        bpm = float(sub / div)
        # A wider snap drifts onto the wrong 16th in long songs.
        if abs(bpm - round(bpm)) < 0.02:
            bpm = round(bpm, 0)
        if 60 <= bpm <= 205:
            fit = backbeat(raw, bpm, 4).max()
            candidates.append((fit * abs(grid_phase(raw, bpm)), bpm))
    return max(candidates)[1]


def reject_triple_meter(mix, bpm):
    """Compare 3- and 4-beat recurrence in the original mix."""
    win = np.lib.stride_tricks.sliding_window_view(mix.mean(1), 2048)[::441]
    m = np.log1p(
        np.vstack(
            [
                abs(np.fft.rfft(z * np.hanning(2048)))[:, :600]
                .reshape(len(z), 60, 10)
                .mean(-1)
                for z in np.array_split(win, 60)
            ]
        )
    )

    def recurrence(beats):
        n = round(beats * 6000 / bpm)
        if n >= len(m) - 1:
            raise ValueError("Too few bars for meter analysis")
        return np.corrcoef(m[n:].ravel(), m[:-n].ravel())[0, 1]

    three, four = ((recurrence(k) + recurrence(k * 2)) / 2 for k in (3, 4))
    if not four > three:
        raise ValueError("Unsupported or ambiguous meter. Only steady 4/4 is supported")


def harmonic_change(backing, times, span):
    """Pitch-class change across each time, summed over the chord and bass registers."""
    size, hop = 8192, 2048
    frames = np.lib.stride_tricks.sliding_window_view(np.pad(backing, size // 2), size)
    spectrum = np.sqrt(abs(np.fft.rfft(frames[::hop] * np.hanning(size), axis=1)))
    hz = np.fft.rfftfreq(size, 1 / RATE)
    total = np.zeros(len(times))
    for low, high in ((40, 260), (130, 2000)):
        bins = np.flatnonzero((hz >= low) & (hz < high))
        pitch = np.round(12 * np.log2(hz[bins] / 440)).astype(int) % 12
        chroma = np.stack(
            [spectrum[:, bins[pitch == c]].sum(1) / max(1, sum(pitch == c)) for c in range(12)], 1
        )
        cumulative = np.vstack([np.zeros(12), np.cumsum(chroma, axis=0)])
        before, at, after = (
            cumulative[np.clip(((times + d) * RATE / hop).astype(int), 0, len(chroma))]
            for d in (-span, 0, span)
        )
        u, v = at - before, after - at
        u, v = (x - x.mean(1, keepdims=True) for x in (u, v))
        norm = np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1)
        total += np.where(norm > 1e-9, 1 - (u * v).sum(1) / (norm + 1e-9), 0)
    return total


def downbeat(raw, bpm, mix, stem, probabilities):
    """Choose the bar start among 16 grid phases from the groove, harmony and crashes."""
    step = 15 / bpm
    fine = (np.angle(grid_phase(raw, bpm)) / (2 * np.pi) * step) % step
    fit = backbeat(raw, bpm, 4)
    n = min(len(mix), len(stem))
    grid = np.arange(fine, n / RATE, step)
    change = harmonic_change(mix[:n].mean(1) - stem[:n].mean(1), grid, 8 * step)
    crash = probabilities[:, [k - 27 for k in (49, 55, 57)]].max(1)
    near = np.round(grid * 50).astype(int)[:, None] + np.arange(-2, 4)
    crashes = crash[np.clip(near, 0, len(crash) - 1)].max(1)
    scores = [
        fit[round((fine + q * step) * 300) % len(fit)]
        + change[q::16].mean()
        + crashes[q::16].mean()
        for q in range(16)
    ]
    return float(fine + np.argmax(scores) * step)


def transcribe(source, bands, probabilities, velocities, stem, title, artist):
    raw = detect(bands)
    onsets = model_onsets(probabilities, velocities)
    mix = read_mix(source)
    bpm = tempo(onsets)
    if backbeat(onsets, bpm, 3).max() > backbeat(onsets, bpm, 4).max():
        reject_triple_meter(mix, bpm)
    offset = downbeat(onsets, bpm, mix, stem, probabilities)
    dur = len(stem) / RATE
    step = 15 / bpm
    if offset > min(x[0] for x in raw) / 300 + step / 2:
        offset -= 16 * step
    bars = int(np.ceil((dur - offset) / (16 * step)))

    def project(hits):
        grid = {}
        for k, c, v in hits:
            time = k / 300
            ix = round((time - offset) / step)
            if not 0 <= ix < bars * 16 or offset + ix * step > dur:
                continue
            key = (ix, "cym" if c in "COH" else "tom" if c in "TF" else c)
            if key in grid and grid[key][2] > v:
                continue
            grid[key] = (time, c, v)
        return sorted((i, c, time, v) for (i, _), (time, c, v) in grid.items())

    notes = project(raw)
    events = []
    lanes = [""] * (16 * bars)
    for i, c, time, v in notes:
        lanes[i] += c
        events.append(
            {
                "bar": i // 16 + 1,
                "step": i % 16,
                "code": c,
                "note": gm[c],
                "velocity": min(125, round(32 + 42 * np.log1p(v))),
                "timeSec": round(time, 5),
                "gridSec": round(offset + i * step, 5),
                "deltaMs": round(1000 * (time - offset - i * step), 2),
            }
        )

    def view(codes):
        def pack(g):
            return " ".join(g if g[1] or g[3] else g[::2] if g[2] else g[:1])

        return [
            [pack(codes[j : j + 4]) for j in range(i, i + 16, 4)]
            for i in range(0, len(codes), 16)
        ]

    # Independent instrument filter for viewer index 0. Index 1 is the full result.
    song = {
        "title": title,
        "artist": artist,
        "bpm": bpm,
        "parts": [f"{i + 1}–{min(i + 4, bars)}마디" for i in range(0, bars, 4)],
        "levels": [
            {
                "name": "킥 · 스네어",
                "bars": view(["".join(c for c in g if c in "KS") for g in lanes]),
            },
            {"name": "전체 타격", "bars": view(lanes)},
        ],
        "arrangementType": None,
        "difficulty": None,
        "timeSignature": [4, 4],
        "audioOffsetSec": round(offset, 6),
        "durationSec": dur,
        "barStartSec": [round(offset + i * 16 * step, 6) for i in range(bars)],
        "instruments": gm,
        "events": events,
    }
    if not events:
        raise ValueError("No drum events on the estimated grid")
    return song
