"""Detect snare and cymbal attacks, estimate a constant tempo and find the bar starts."""

from itertools import product

import numpy as np
from audio_analysis import RATE, read_mix
from scipy.ndimage import uniform_filter1d
from scipy.signal import find_peaks

from fusion import CODES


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
    for k, v in rise(b[:, 3] - 0.12 * b[:, 1], 23, 32 * scale):
        hits.append((k, "S", v / 32))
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


# Evidence that a short bar must add over the rest of the song. A clear bar start is worth 2 to 4.
SHORT_BAR_COST = 12


def bar_lengths(raw, bpm, fine, change, crashes):
    """First 16th and the 16ths of every bar, for 4/4 with a few bars of one to three beats."""
    n = len(change)
    hits = np.zeros((2, n + 16))
    for k, code, v in raw:
        i = round((k / 300 - fine) * bpm / 15)
        if code in "KS" and 0 <= i < n:
            hits["KS".index(code), i] = max(hits["KS".index(code), i], min(4, v))
    hits /= np.maximum(hits.sum(1) / np.maximum(1, np.count_nonzero(hits, axis=1)), 1e-9)[:, None]
    kick, snare = (np.lib.stride_tricks.sliding_window_view(h, n) for h in hits)
    start = (change - change.mean()) / (change.std() + 1e-9) / 2 + crashes
    worth = {4: start + 0.675 * kick[0] - 0.5 * snare[0]}
    worth[8] = worth[4] + 0.5 * snare[4] - 0.25 * kick[4]
    worth[12] = worth[8] + 0.5 * kick[8] - 0.5 * snare[8]
    worth[16] = worth[12] + 0.5 * snare[12] - 0.25 * kick[12]
    best, length = np.zeros(n + 1), np.zeros(n, int)
    for i in reversed(range(n)):
        total = {
            size: worth[size][i] + best[min(n, i + size)] - SHORT_BAR_COST * (size < 16)
            for size in (16, 12, 8, 4)
        }
        length[i] = max(total, key=total.get)
        best[i] = total[length[i]]
    first = i = int(best[:16].argmax())
    lengths = []
    while i < n:
        lengths.append(int(length[i]))
        i += lengths[-1]
    return first, lengths


def downbeat(raw, bpm, mix, stem, probabilities):
    """Find the first bar start, and the 16ths of the bars up to the last short one.

    A steady song picks among 16 grid phases from the groove, harmony and crashes.
    """
    step = 15 / bpm
    fine = (np.angle(grid_phase(raw, bpm)) / (2 * np.pi) * step) % step
    fit = backbeat(raw, bpm, 4)
    n = min(len(mix), len(stem))
    grid = np.arange(fine, n / RATE, step)
    change = harmonic_change(mix[:n].mean(1) - stem[:n].mean(1), grid, 8 * step)
    crash = probabilities[:, [k - 27 for k in (49, 55, 57)]].max(1)
    near = np.round(grid * 50).astype(int)[:, None] + np.arange(-2, 4)
    crashes = crash[np.clip(near, 0, len(crash) - 1)].max(1)
    first, lengths = bar_lengths(raw, bpm, fine, change, crashes)
    while lengths and lengths[-1] == 16:
        lengths.pop()
    if lengths:
        return float(fine + first * step), lengths
    scores = [
        fit[round((fine + q * step) * 300) % len(fit)]
        + change[q::16].mean()
        + crashes[q::16].mean()
        for q in range(16)
    ]
    return float(fine + np.argmax(scores) * step), []


def locate(source, stem, notes, probabilities):
    """Return the BPM, the second at which the first bar starts and any short bars."""
    raw = [(round(t * 300), CODES[key], v / 32) for t, key, v, p in notes if p >= 0.5]
    mix = read_mix(source)
    bpm = tempo(raw)
    if backbeat(raw, bpm, 3).max() > backbeat(raw, bpm, 4).max():
        reject_triple_meter(mix, bpm)
    offset, lengths = downbeat(raw, bpm, mix, stem, probabilities)
    if offset > notes[0][0] + 7.5 / bpm:
        offset -= 240 / bpm
        lengths = lengths and [16, *lengths]
    return bpm, offset, lengths
