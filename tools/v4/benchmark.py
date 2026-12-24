"""Score the transcription against annotated recordings in the MDB Drums layout."""

import argparse
import contextlib
import io
import json
import os
import sys
import tempfile
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

TOLERANCE = 0.05
FAMILIES = {
    "kick": ("K", "KD"),
    "snare": ("SR", "SD SDG SDB SDD SDF SDNS SST"),
    "hat": ("HO", "CHH OHH PHH"),
    "tom": ("TF", "HIT HFT MHT LFT"),
    "cymbal": ("CD", "CRC CHC SPC RDC RDB"),
}
# Reported next to the families but left out of the mean, which counts each hit once.
DETAIL = {"open hat": ("O", "OHH"), "ride": ("D", "RDC RDB")}
# The score format holds steady straight 4/4 only. These swing, use triplets or drift.
OUT_OF_SCOPE = "BebopJazz CoolJazz FreeJazz FusionJazz ModalJazz Reggae Rockabilly SwingJazz"
HOLDOUT = "Beatles Britpop FunkJazz Gospel Hendrix Shadows"
STAGES = {
    "model": "work/pretrained/song.json",
    "fused": "work/fusion/conservative-song.json",
    "advanced": "result/advanced/song.json",
    "middle": "result/middle/song.json",
    "beginner": "result/beginner/song.json",
}


def split_of(name):
    short = name.removeprefix("MusicDelta_")
    if short in OUT_OF_SCOPE.split():
        return "other"
    return "holdout" if short in HOLDOUT.split() else "dev"


def rows(path):
    return [line.split() for line in path.read_text("utf8").splitlines() if line.strip()]


def matches(truth, found):
    truth, found = sorted(truth), sorted(found)
    i = j = hits = 0
    while i < len(truth) and j < len(found):
        gap = found[j] - truth[i]
        if abs(gap) <= TOLERANCE:
            hits += 1
        i += gap >= -TOLERANCE
        j += gap <= TOLERANCE
    return hits


def compare(annotations, events, time):
    result = {}
    for family, (codes, labels) in {**FAMILIES, **DETAIL}.items():
        truth = [float(t) for t, label in annotations if label in labels.split()]
        found = [e[time] for e in events if e["code"] in codes]
        result[family] = (matches(truth, found), len(found), len(truth))
    return result


def run(root, name):
    import transcribe

    annotations = rows(root / f"annotations/subclass/{name}_subclass.txt")
    beats = [(float(t), int(n)) for t, n in rows(root / f"annotations/beats/{name}_MIX.beats")]
    source = root / f"audio/full_mix/{name}_MIX.wav"
    report = {"name": name, "split": split_of(name)}
    with tempfile.TemporaryDirectory(prefix="drumly-benchmark-") as temp:
        temp = Path(temp)
        try:
            with contextlib.redirect_stdout(io.StringIO()):
                transcribe.arrange(
                    source,
                    root / "cache" / name.removeprefix("MusicDelta_"),
                    temp / "work",
                    temp / "result",
                    name,
                    "benchmark",
                )
        except Exception as error:
            return {
                **report,
                "error": f"{type(error).__name__}: {error}",
                "barsAligned": 0.0,
                "stages": {stage: compare(annotations, [], "") for stage in STAGES},
            }
        songs = {
            stage: json.loads((temp / path).read_text("utf8"))
            for stage, path in STAGES.items()
        }
    song = songs["advanced"]
    downbeats = np.array([t for t, n in beats if n == 1])
    starts = np.array(song["barStartSec"])
    starts = starts[(starts > downbeats[0] - 0.07) & (starts < downbeats[-1] + 0.07)]
    nearest = abs(starts[:, None] - downbeats).min(1)
    slots = {
        grade: {(e["bar"], e["step"], e["code"]) for e in songs[grade]["events"]}
        for grade in ("beginner", "middle", "advanced")
    }
    return {
        **report,
        "bpm": song["bpm"],
        "truthBpm": 60 / np.polyfit(range(len(beats)), [t for t, _ in beats], 1)[0],
        "barsAligned": float(np.mean(nearest < 0.07)),
        "stages": {
            stage: compare(
                annotations,
                data["events"],
                "timeSec" if stage in ("model", "fused") else "gridSec",
            )
            for stage, data in songs.items()
        },
        "counts": {grade: len(hits) for grade, hits in slots.items()},
        "notInAdvanced": {
            grade: len(slots[grade] - slots["advanced"]) for grade in ("beginner", "middle")
        },
    }


def scores(reports, stage):
    total = Counter()
    for report in reports:
        for family, counts in report["stages"][stage].items():
            for key, value in zip(("hit", "found", "truth"), counts):
                total[family, key] += value
    result = {}
    for family in [*FAMILIES, *DETAIL]:
        hit, found, truth = (total[family, key] for key in ("hit", "found", "truth"))
        result[family] = (2 * hit / max(1, found + truth), hit, found, truth)
    return result


def print_report(reports):
    for split in ("dev", "holdout", "other"):
        group = [r for r in reports if r["split"] == split]
        good = [r for r in group if "error" not in r]
        if not group:
            continue
        aligned = np.mean([r["barsAligned"] for r in group])
        print(
            f"\n[{split}] tracks {len(group)}, errors {len(group) - len(good)},"
            f" bars aligned {aligned:.0%}. A failed track counts as all notes missed."
        )
        for r in group:
            if "error" in r:
                print(f"  {r['name']:24} {r['error']}")
        print("  stage      mean F1  " + "".join(f"{f:>24}" for f in [*FAMILIES, *DETAIL]))
        for stage in STAGES:
            s = scores(group, stage)
            mean = np.mean([s[family][0] for family in FAMILIES])
            cells = "".join(
                f"{f'{f1:.3f} ({hit}/{found}/{truth})':>24}" for f1, hit, found, truth in s.values()
            )
            print(f"  {stage:9}  {mean:.3f}    {cells}")
        for r in good:
            advanced = scores([r], "advanced")
            cells = " ".join(f"{v[0]:.2f}" if v[1] + v[2] + v[3] else "   -" for v in advanced.values())
            print(
                f"  {r['name'].removeprefix('MusicDelta_'):11} bpm {r['bpm']:7.2f} / {r['truthBpm']:6.2f}"
                f"  bars aligned {r['barsAligned']:4.0%}  advanced F1 {cells}"
                f"  notes {r['counts']}  not in advanced {r['notInAdvanced']}"
            )
    print("\nCells show F1 (matched/written/annotated) within 50 ms.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataset", type=Path, help="Folder with annotations/, audio/ and cache/")
    parser.add_argument("--split", choices=("dev", "holdout", "other"), action="append")
    parser.add_argument("--json", type=Path, help="Also write every count to a new file")
    parser.add_argument("--workers", type=int, default=min(8, os.cpu_count() or 1))
    args = parser.parse_args()
    names = [
        p.stem.removesuffix("_subclass")
        for p in sorted((args.dataset / "annotations/subclass").glob("*.txt"))
    ]
    names = [n for n in names if not args.split or split_of(n) in args.split]
    if not names:
        parser.error("No annotated tracks found")
    with ProcessPoolExecutor(args.workers) as pool:
        reports = list(pool.map(run, [args.dataset] * len(names), names))
    print_report(reports)
    if args.json:
        with args.json.open("x", encoding="utf8") as f:
            json.dump(reports, f, indent=1)
    sys.exit(any("error" in r for r in reports if r["split"] != "other"))


if __name__ == "__main__":
    main()
