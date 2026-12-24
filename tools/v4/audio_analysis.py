"""CPU-only stem separation, stereo band energies and Dettato posteriors."""

import hashlib
import random
from math import gcd
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

RATE = 44100
# Raise when the files of an analysis change, so that older caches are refused.
FORMAT = 2
DEMUCS_SHA = "8726e21a993978c7ba086d3872e7608d7d5bfca646ca4aca459ffda844faa8b4"
DETTATO_SHA = "3bb7679ab3993c4093d3076c682b14ffff0814fd1c66c57f5aec5214762e8e06"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def verified_bytes(path, expected):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"Unexpected model {path.name}. Expected SHA256 {expected}")
    return data


def read_mix(path: Path):
    data, rate = sf.read(path, dtype="float32", always_2d=True)
    if data.shape[1] not in (1, 2) or len(data) < rate * 4:
        raise ValueError("Provide at least four seconds of mono or stereo audio")
    if not np.isfinite(data).all() or data.mean(axis=1).std() < 1e-7:
        raise ValueError("The mono mix is silent or contains non-finite samples")
    if rate != RATE:
        divisor = gcd(rate, RATE)
        data = resample_poly(data, RATE // divisor, rate // divisor, axis=0)
    return np.repeat(data, 2, axis=1) if data.shape[1] == 1 else data


def separate(mix, checkpoint, threads):
    """Return the drum stem and the stem of other instruments at the same gain."""
    import io

    import torch
    from demucs.apply import apply_model
    from demucs.states import load_model

    torch.set_num_threads(threads)
    random.seed(42)
    torch.manual_seed(42)
    # Demucs 4 stores Python objects. Deserialize only the pinned, verified bytes.
    model = load_model(
        torch.load(io.BytesIO(checkpoint), map_location="cpu", weights_only=False)
    ).eval()
    if model.samplerate != RATE or not {"drums", "other"} <= set(model.sources):
        raise ValueError("Expected the stereo 44.1 kHz Demucs drum model")
    x = torch.from_numpy(mix.T.copy())
    ref = x.mean(0)
    with torch.no_grad():
        out = apply_model(
            model,
            ((x - ref.mean()) / ref.std())[None],
            device="cpu",
            shifts=1,
            overlap=0.25,
        )
        drums, other = (
            (out[0, model.sources.index(name)] * ref.std() + ref.mean()).T.contiguous().numpy()
            for name in ("drums", "other")
        )
    peak = float(abs(drums).max())
    if not np.isfinite(peak) or peak < 1e-7 or drums.shape != mix.shape:
        raise ValueError("Demucs could not isolate a usable drum track")
    return drums * (0.96 / peak), other * (0.96 / peak)


def energies(stem):
    size = 2048
    bins = np.searchsorted(
        np.fft.rfftfreq(size, 1 / RATE),
        [30, 85, 145, 190, 275, 500, 1100, 3000, 6000, 10000, 16500],
    )
    window = np.hanning(size)

    def channel(y):
        frames = np.lib.stride_tricks.sliding_window_view(np.pad(y, size // 2), size)[
            ::147
        ]
        chunks = []
        for i in range(0, len(frames), 1024):
            power = abs(np.fft.rfft(frames[i : i + 1024] * window)) ** 2
            chunks.append(np.sqrt(np.add.reduceat(power, bins, axis=1)[:, :-1]))
        return np.vstack(chunks)

    return np.c_[channel(stem.mean(1)), channel((stem[:, 0] - stem[:, 1]) / 2)]


def infer(stem, model, threads):
    import onnxruntime as ort

    options = ort.SessionOptions()
    options.intra_op_num_threads = threads
    session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])
    x = stem.mean(1)
    y = resample_poly(x, 160, 441)
    ps, vs = [], []
    # Keep overlapping context on both sides, retaining each 32 s block once.
    for i in range(0, len(x) // RATE + 1, 32):
        left = max(i - 4, 0)
        end = i + 36
        a = x[None, left * RATE : end * RATE]
        b = y[None, left * 16000 : end * 16000]
        n = min(b.size // 160, (a.size - 1) // 441 + 1)
        _, p, v, *_ = session.run(
            None, {"audio44": a, "audio16": b, "frames": np.array(n, dtype=np.int64)}
        )
        start = (i - left) * 50
        ps.append(p[0, start : start + 1600])
        vs.append(v[0, start : start + 1600])
    return np.vstack(ps), np.vstack(vs)


def analyze(source: Path, demucs: Path, dettato: Path, dest: Path, threads: int):
    """Create a fresh private workspace. A manifest is written only on success."""
    import json
    from importlib.metadata import version
    from time import perf_counter

    if threads < 1:
        raise ValueError("threads must be positive")
    if dest.resolve().is_relative_to(Path(__file__).resolve().parents[2]):
        raise ValueError("Keep analysis outside the repository")
    if dest.exists():
        raise FileExistsError(dest)
    checkpoint = verified_bytes(demucs, DEMUCS_SHA)
    model = verified_bytes(dettato, DETTATO_SHA)
    source_hash = digest(source)
    mix = read_mix(source)
    dest.mkdir(parents=True)
    print("Demucs - CPU", flush=True)
    start = perf_counter()
    stem, other = separate(mix, checkpoint, threads)
    del mix, checkpoint
    sf.write(dest / "drums.wav", stem, RATE, subtype="PCM_24")
    stem = sf.read(dest / "drums.wav", dtype="float32")[0]
    separated = perf_counter()
    print(f"Demucs {separated - start:.1f}s - stereo analysis + Dettato", flush=True)
    np.save(dest / "bands.npy", energies(stem))
    p, v = infer(stem, model, threads)
    wide_p, wide_v = infer(stem + other, model, threads)
    (dest / "dettato").mkdir()
    np.savez(dest / "dettato/output.npz", p=p, v=v, wide_p=wide_p, wide_v=wide_v)
    report = {
        "format": FORMAT,
        "sourceSha256": source_hash,
        "frames": len(stem),
        "sampleRate": RATE,
        "demucs": DEMUCS_SHA,
        "dettato": DETTATO_SHA,
        "versions": {
            pkg: version(pkg)
            for pkg in ("torch", "demucs", "onnxruntime", "numpy", "soundfile", "scipy")
        },
        "seconds": {
            "separation": round(separated - start, 2),
            "analysis": round(perf_counter() - separated, 2),
        },
    }
    report["files"] = {
        name: digest(dest / name)
        for name in ("drums.wav", "bands.npy", "dettato/output.npz")
    }
    (dest / "analysis.json").write_text(json.dumps(report, indent=2), "utf8")
    print(report["seconds"], flush=True)
    return report
