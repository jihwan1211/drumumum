"""Create a local Drumly V4 arrangement from one user-provided audio file."""

import argparse
import json
import os
import struct
import sys
import tempfile
from pathlib import Path
from time import perf_counter

import audio_analysis as audio
import calibration
import detection
import numpy as np
import soundfile as sf
from arranger import GRADES, Song, load

import fusion
import levels

REPO = Path(__file__).resolve().parents[2]
CACHE_FILES = ("drums.wav", "bands.npy", "dettato/output.npz")


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("x", encoding="utf8") as f:
        json.dump(value, f, ensure_ascii=False, indent=1, allow_nan=False)


def external(path):
    resolved = path.expanduser().resolve()
    if resolved.is_relative_to(REPO):
        raise ValueError("Choose an output or cache directory outside this repository")
    return resolved


def validate_cache(cache, source):
    report = load(cache / "analysis.json")
    if (
        report["sourceSha256"] != audio.digest(source)
        or report["sampleRate"] != audio.RATE
        or report["demucs"] != audio.DEMUCS_SHA
        or report["dettato"] != audio.DETTATO_SHA
    ):
        raise ValueError(
            "Cache does not match the source or models. Choose a new cache directory"
        )
    for name in CACHE_FILES:
        if audio.digest(cache / name) != report["files"][name]:
            raise ValueError(f"Cache file changed: {name}")
    return report


def prepare(source, cache, args):
    if cache.exists():
        print("Checking cached audio analysis", flush=True)
        return validate_cache(cache, source)
    if not args.demucs or not args.dettato:
        raise ValueError(
            "Supply local --demucs and --dettato weights or a matching --cache"
        )
    cache.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(
        dir=cache.parent, prefix="drumly-analysis-"
    ) as temp:
        stage = Path(temp) / "data"
        report = audio.analyze(source, args.demucs, args.dettato, stage, args.threads)
        if cache.exists():
            raise FileExistsError(cache)
        stage.rename(cache)
    return report


def arrange(source, cache, work, out, title, artist, kit):
    """Only local analytical intermediates cross between the legacy and V4 stages."""
    bands = np.load(cache / "bands.npy", allow_pickle=False)
    with np.load(cache / "dettato/output.npz", allow_pickle=False) as data:
        p, v = data["p"], data["v"]
    stem, rate = sf.read(cache / "drums.wav", dtype="float32", always_2d=True)
    if (
        rate != audio.RATE
        or stem.shape[1] != 2
        or p.ndim != 2
        or p.shape[1] != 61
        or p.shape != v.shape
    ):
        raise ValueError("Unexpected analysis format")
    if (
        bands.shape != (len(stem) // 147 + 1, 20)
        or abs(len(p) - len(stem) * 50 / rate) > 2
    ):
        raise ValueError("Analysis time bases do not match")
    score = detection.transcribe(source, bands, p, len(stem) / rate, title, artist)
    print(f"{score['bpm']:g} BPM - {len(score['barStartSec'])} bars - 4/4", flush=True)
    predicted, notes = fusion.model_hits(score, stem, rate, p, v)
    lag = calibration.lags(score, stem, kit)
    combined, changes = fusion.merge(score, bands, notes, lag)
    solo, edits = levels.solo(combined, predicted)
    write(work / "detected.json", score)
    write(work / "pretrained/song.json", predicted)
    write(work / "fusion/conservative-song.json", combined)
    write(work / "fusion/changes.json", changes)
    write(work / "solo.json", solo)
    write(work / "solo-edits.json", edits)
    for grade in GRADES:
        write(work / "v3" / grade / "song.json", levels.grade(solo, grade))
    # V4 uses relative RMS. Keep the PCM24 stem and avoid another audio encode.
    Song(work / "v3", work, cache / "drums.wav", out, analysis=cache).run()
    return {
        "bpm": score["bpm"],
        "bars": len(score["barStartSec"]),
        "audioOffsetSec": score["audioOffsetSec"],
        "detected": len(score["events"]),
        "dettato": len(predicted["events"]),
        "fused": len(combined["events"]),
        "solo": len(solo["events"]),
        "lagSeconds": lag,
        "calibration": "local GM" if kit else "median",
        "hits": {g: len(load(out / g / "song.json")["events"]) for g in GRADES},
    }


def run(args):
    source = args.source.expanduser().resolve(strict=True)
    out = external(args.out)
    if out.exists():
        raise FileExistsError(f"Output already exists: {out}")
    cache = external(args.cache) if args.cache else None
    if cache and (out.is_relative_to(cache) or cache.is_relative_to(out)):
        raise ValueError("Use separate, non-overlapping output and cache directories")
    title = (args.title if args.title is not None else source.stem).strip()
    artist = args.artist.strip()
    if not title or not artist:
        raise ValueError("Empty title or artist")
    if args.threads < 1:
        raise ValueError("threads must be positive")
    kit = args.kit
    if kit is not None and not kit.is_file():
        raise FileNotFoundError(kit)
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent, prefix="drumly-job-") as temp:
        stage = Path(temp)
        analysis = cache or stage / "analysis"
        result = stage / "result"
        work = stage / "work"
        start = perf_counter()
        reused = analysis.exists()
        report = prepare(source, analysis, args)
        prepared = perf_counter()
        summary = arrange(source, analysis, work, result, title, artist, kit)
        summary.update(
            sourceSha256=report["sourceSha256"],
            cacheReused=reused,
            seconds={
                "prepare": round(prepared - start, 2),
                "transcription": round(perf_counter() - prepared, 2),
            },
            analysisSeconds=report["seconds"],
            versions=report["versions"],
        )
        write(result / "run.json", summary)
        if args.keep_work:
            work.rename(result / "work")
        if out.exists():
            raise FileExistsError(out)
        result.rename(out)
    print(f"V4 ready: {out}", flush=True)
    return summary


def parser():
    default_kit = (
        Path(os.environ.get("SystemRoot", "C:/Windows")) / "System32/drivers/gm.dls"
    )
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path, help="Local MP3, WAV or FLAC")
    p.add_argument("--title", help="Defaults to the file name without extension")
    p.add_argument("--artist", default="미상")
    p.add_argument(
        "--out", type=Path, required=True, help="New folder for V4 JSON and MIDI"
    )
    p.add_argument(
        "--demucs",
        type=Path,
        default=os.getenv("DRUMLY_DEMUCS"),
        help="Local 955717e8-8726e21a.th",
    )
    p.add_argument(
        "--dettato",
        type=Path,
        default=os.getenv("DRUMLY_DETTATO"),
        help="Local drums.onnx",
    )
    p.add_argument("--threads", type=int, default=8)
    p.add_argument(
        "--cache",
        type=Path,
        help="Create or reuse verified per-song analysis outside the repo",
    )
    p.add_argument(
        "--keep-work",
        action="store_true",
        help="Keep intermediate transcriptions under work/",
    )
    kits = p.add_mutually_exclusive_group()
    kits.add_argument("--kit", type=Path, help="Local Windows GM DLS calibration file")
    kits.add_argument(
        "--portable",
        action="store_const",
        dest="kit",
        const=None,
        help="Use median attack calibration",
    )
    p.set_defaults(
        kit=default_kit if os.name == "nt" and default_kit.is_file() else None
    )
    return p


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="backslashreplace")
    args = parser().parse_args()
    try:
        run(args)
    except (
        OSError,
        ValueError,
        KeyError,
        RuntimeError,
        ImportError,
        struct.error,
    ) as exc:
        print(f"Transcription failed: {exc}", file=sys.stderr)
        sys.exit(1)
