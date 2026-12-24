"""Detect stereo attacks, estimate a constant tempo and recover bar phase."""

import numpy as np
from audio_analysis import read_mix
from scipy.ndimage import gaussian_filter1d, uniform_filter1d
from scipy.signal import find_peaks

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


def refine_meter(source, probabilities, bpm):
    """Compare 3- and 4-beat recurrence in the original mix if drums suggest 3."""
    x = read_mix(source)
    win = np.lib.stride_tricks.sliding_window_view(x.mean(1), 2048)[::441]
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
    beat = 60 / bpm

    def recurrence(k):
        n = round(k * beat * 100)
        if n >= len(m) - 1:
            raise ValueError("Too few bars for meter analysis")
        return np.corrcoef(m[n:].ravel(), m[:-n].ravel())[0, 1]

    scores = {k: (recurrence(k) + recurrence(k * 2)) / 2 for k in (3, 4)}
    if not all(np.isfinite(list(scores.values()))) or scores[4] <= scores[3]:
        raise ValueError("Unsupported or ambiguous meter. Only steady 4/4 is supported")
    meter = 4
    period = meter * beat
    pos = np.round(np.arange(len(m)) % (period * 100)).astype(int)
    anchor = (
        gaussian_filter1d(np.bincount(pos, weights=m[:, 0]), 3, mode="wrap").argmax()
        / 100
    )
    kicks = find_peaks(probabilities[:, 9], height=0.5, distance=3)[0] / 50
    residual = (kicks - anchor + period / 2) % period - period / 2
    nearby = residual[abs(residual) < beat / 4]
    if len(nearby) == 0:
        raise ValueError("Unable to align downbeats to detected kicks")
    offset = float(anchor + np.median(nearby))
    return offset


def tempo(raw):
    """Compare periodicity and the support for strong beats and backbeats."""
    t, w = {}, {}
    for c in "KS":
        pulses = [(k / 300, min(4, v)) for k, a, v in raw if a == c]
        if len(pulses) < 2:
            raise ValueError("Not enough kick and snare onsets to estimate tempo")
        t[c], w[c] = map(np.array, zip(*pulses))

    def strength(c, hz):
        return abs(np.average(np.exp(2j * np.pi * t[c] * hz), weights=w[c]))

    def pulse(rate):
        return sum(strength(c, rate / 60) for c in "KS")

    sub = float(max(np.arange(5600, 14401) / 20, key=pulse))
    candidates = []
    for div in [2, 8 / 3, 3, 4, 6, 8]:
        bpm = sub / div
        # A wider snap drifts onto the wrong 16th in long songs.
        if abs(bpm - round(bpm)) < 0.02:
            bpm = round(bpm, 0)
        if not 60 <= bpm <= 205:
            continue
        beat = 60 / bpm
        for meter in [3, 4]:
            phase = np.linspace(0, meter, round(meter * beat * 300), endpoint=False)
            fit = 0
            for c in "KS":
                pos = (t[c] / beat) % meter
                score = np.zeros(len(phase))
                per_beat = []
                for j in range(meter):
                    if (c == "K") != (j % 2 == 0):
                        continue
                    delta = (pos[:, None] - phase - j + meter / 2) % meter - meter / 2
                    component = np.average(
                        np.exp(-0.5 * (delta * beat / 0.033) ** 2), axis=0, weights=w[c]
                    ) * (1.35 if c == "K" and j == 0 else 1)
                    score += component
                    per_beat.append(component)
                if meter == 4 and c == "S":
                    score *= 0.5 + np.minimum(*per_beat) / (score + 1e-10)
                fit += score
            best = fit.argmax()
            candidates.append(
                (round(float(fit[best]), 5), bpm, meter, float(phase[best] * beat))
            )
    return max(candidates)


def transcribe(source, bands, probabilities, duration, title, artist):
    raw = detect(bands)
    _, bpm, meter, offset = tempo(raw)
    if meter != 4:
        offset = refine_meter(source, probabilities, bpm)
    meter = 4
    dur = duration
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
        "timeSignature": [meter, 4],
        "audioOffsetSec": round(offset, 6),
        "durationSec": dur,
        "barStartSec": [round(offset + i * 16 * step, 6) for i in range(bars)],
        "instruments": gm,
        "events": events,
    }
    if not events:
        raise ValueError("No drum events on the estimated grid")
    return song
