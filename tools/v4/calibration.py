"""Estimate detector lag from isolated kick/snare attacks. No playback or file output."""

import struct
from fractions import Fraction

import mido
import numpy as np
from audio_analysis import RATE
from scipy import fft
from scipy.ndimage import gaussian_filter1d
from scipy.signal import resample_poly


def chunks(b):
    i = 0
    while i + 8 <= len(b):
        tag, n = struct.unpack_from("<4sI", b, i)
        data = b[i + 8 : i + 8 + n]
        if tag in (b"RIFF", b"LIST"):
            tag, data = data[:4], data[4:]
        yield tag.decode("ascii", "replace"), data
        i += 8 + n + (n % 2)


def many(b, t):
    return [data for tag, data in chunks(b) if tag == t]


def one(b, t):
    result = next((data for tag, data in chunks(b) if tag == t), None)
    if result is None:
        raise ValueError(f"Invalid DLS kit, missing {t}. Try --portable")
    return result


def templates(path):
    """Read only the local GM percussion patch used for onset calibration."""
    sr = RATE
    d = one(path.read_bytes(), "DLS ")
    waves = many(one(d, "wvpl"), "wave")
    kit = next(
        (
            i
            for i in many(one(d, "lins"), "ins ")
            if struct.unpack("<III", one(i, "insh"))[1:] == (2147483648, 0)
        ),
        None,
    )
    if kit is None:
        raise ValueError("No standard GM drum kit. Try --portable")
    samples = {}
    weights = {
        36: 0.98,
        38: 0.91,
        41: 0.84,
        48: 0.82,
        42: 0.43,
        46: 0.42,
        49: 0.55,
    }
    for r in many(one(kit, "lrgn"), "rgn "):
        key = struct.unpack_from("<H", one(r, "rgnh"))[0]
        if key not in weights:
            continue
        w = waves[struct.unpack_from("<I", one(r, "wlnk"), 8)[0]]
        raw = np.frombuffer(one(w, "data"), "<i2").astype(float)
        ws = one(r, "wsmp")
        base, fine = struct.unpack_from("<Hh", ws, 4)
        if len(ws) > 20:
            start, n = struct.unpack_from("<II", ws, 28)
            loop = raw[start : start + n]
            raw = np.r_[raw[:start], np.tile(loop, 10)]
        fac = Fraction(2 * 2 ** ((base - key - fine / 100) / 12)).limit_denominator(500)
        a = resample_poly(raw, fac.numerator, fac.denominator)
        a = a[np.argmax(abs(a) > 0.018 * abs(a).max()) :]
        decay = {49: 0.52, 46: 0.22, 41: 0.24, 48: 0.19}.get(key)
        if decay:
            a = a[: int(sr * 4 * decay)]
            a *= np.exp(-np.maximum(0, np.arange(len(a)) / sr - 0.062) / decay)
        a[-200:] *= np.linspace(1, 0, min(len(a), 200))
        pan = {42: -0.22, 46: -0.22, 49: 0.27, 41: 0.34, 48: -0.15}.get(key, 0)
        samples[key] = (
            a[:, None] / abs(a).max() * weights[key] * np.sqrt([1 - pan, 1 + pan])
        )
    if set(weights) != set(samples):
        raise ValueError("Incomplete GM kit. Try --portable")
    return samples


def reference_peaks(song, samples, centers):
    """Analyse only short windows around isolated detections in the first 50 bars.
    Include ringing from nearby detected hits and use 960 PPQ timing like the PoC.
    """
    tick = mido.bpm2tempo(song["bpm"]) / 960e6
    width = 3072
    half = width // 2
    context = 26
    length = width + (2 * context + 4) * 147
    windows = np.zeros((len(centers), length, 2), dtype=np.float32)
    starts = (centers - context) * 147 - half
    next_hat = None
    for hit in reversed(song["events"]):
        time = round(hit["timeSec"] / tick) * tick
        i = round(time * RATE)
        if i > starts.max() + length:
            continue
        key = hit["note"]
        sample = samples[key] * (hit["velocity"] / 105) ** 1.35
        if key in (42, 46):
            if next_hat is not None and i + len(sample) > next_hat:
                sample = sample[: max(0, next_hat - i)]
                sample[-220:] *= np.linspace(1, 0, min(220, len(sample)))[:, None]
            next_hat = i
        for j in np.flatnonzero((starts + length > i) & (starts < i + len(sample))):
            begin = max(0, i - starts[j])
            offset = max(0, starts[j] - i)
            size = min(length - begin, len(sample) - offset)
            windows[j, begin : begin + size] += sample[offset : offset + size]
    blocks = [flux(w) for w in windows]
    return np.array(
        [gaussian_filter1d(v, 1, axis=0)[6:-6].argmax(axis=0) - 20 for v in blocks]
    )


def flux(window):
    frames = np.lib.stride_tricks.sliding_window_view(window, 3072, axis=0)[::147]
    edges = np.searchsorted(np.fft.rfftfreq(3072, 1 / RATE), [28, 135, 300])
    z = np.sqrt(
        (abs(fft.rfft(frames * np.hanning(3072).astype("f"), workers=2)) ** 2).sum(1)
    )
    delta = np.maximum(0, z[4:] - z[:-4])
    return np.sqrt(np.add.reduceat(delta**2, edges, axis=1)[:, :2])


def lags(song, stem, kit):
    """Median difference between detector and stereo flux peaks in 300 Hz frames."""
    n = min(len(song["barStartSec"]) * 16, 800)
    coords = song["audioOffsetSec"] + np.arange(n) * 15 / song["bpm"]
    center = np.round(coords * 300 - 2).astype(int)
    # The initial window is also the local reference for the minimum attack energy.
    limit = min(len(stem), max(0, center[-1] + 24) * 147)
    data = np.pad(stem[:limit], ((1536, 1536), (0, 0)))
    z = np.vstack(
        [
            flux(data[k * 147 : (k + 803) * 147 + 3072])
            for k in range(0, limit // 147 - 3, 800)
        ]
    )
    norm = np.maximum(np.percentile(z, 99.8, axis=0), 1e-9)
    z = gaussian_filter1d(z / norm, 1, axis=0)
    patch = z[np.clip(center[:, None] + np.arange(-20, 21), 0, len(z) - 1)]
    peaks = patch.argmax(1) - 20
    strong = patch.max(1) > 0.25
    by_slot = [[] for _ in range(n)]
    for e in song["events"]:
        i = (e["bar"] - 1) * 16 + e["step"]
        if i < n:
            by_slot[i].append(e)
    result = {}
    samples = None
    for k, code in enumerate(("K", "S")):
        ids = [
            i
            for i, r in enumerate(by_slot)
            if len(r) == 1 and r[0]["code"] == code and strong[i, k]
        ]
        if not ids:
            result[code] = 0.0
            continue
        if kit is not None:
            if samples is None:
                samples = templates(kit)
            ref = reference_peaks(song, samples, center[ids])[:, k]
        else:
            # Median template peak relative to the attack detector for a dry hit.
            ref = (
                np.array([round(by_slot[i][0]["timeSec"] * 300) for i in ids])
                - center[ids]
                - (3 if code == "K" else 5)
            )
        result[code] = float(np.median(ref - peaks[ids, k]) / 300)
    return result
