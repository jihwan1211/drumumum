"""Regression checks without audio, pretrained models or a running service."""

import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import audio_analysis as audio
import numpy as np
from arranger import contours, tie_break_hands
from detection import tempo

from fusion import align_hits, decode
from transcribe import CACHE_FILES, REPO, external, parser, run, validate_cache, write


class Timing(unittest.TestCase):
    def test_requires_repeated_onsets(self):
        with self.assertRaisesRegex(ValueError, "kick and snare"):
            tempo([])

    def test_tempo_and_downbeat_for_whole_and_fractional_bpm(self):
        pattern = [(0, "K", 3), (4, "S", 2), (8, "K", 2), (10, "K", 2), (12, "S", 2)]
        for expected in (74.1, 98, 121.7, 133.7, 137, 142.9):
            step = 15 / expected
            raw = [
                (round((0.5 + (bar * 16 + i) * step) * 300), code, strength)
                for bar in range(int(240 / (16 * step)))
                for i, code, strength in pattern
            ]
            with self.subTest(bpm=expected):
                _, bpm, meter, offset = tempo(raw)
                self.assertAlmostEqual(bpm, expected, delta=0.02)
                self.assertEqual(meter, 4)
                self.assertAlmostEqual(offset, 0.5, delta=0.03)

    def test_confidence_threshold_and_local_maximum(self):
        p = np.zeros((8, 61))
        p[2:5, 9] = [0.45, 0.81, 0.65]
        p[4, 11] = 0.49
        notes = decode(p, np.ones_like(p))
        self.assertEqual(notes, [(0.06, 36, 127, 0.81)])

    def test_lag_can_cross_a_bar(self):
        s = {
            "bpm": 120,
            "barStartSec": [0, 2],
            "audioOffsetSec": 0,
            "durationSec": 4,
            "events": [
                {
                    "bar": 1,
                    "step": 15,
                    "code": "S",
                    "note": 38,
                    "timeSec": 1.936,
                    "velocity": 80,
                }
            ],
        }
        self.assertEqual(set(align_hits(s, [], {"S": -0.005})), {(16, "S")})
        self.assertEqual(set(align_hits(s, [], {})), {(15, "S")})
        s["events"].append(
            {"bar": 2, "step": 0, "code": "S", "note": 38, "timeSec": 2, "velocity": 90}
        )
        self.assertEqual(set(align_hits(s, [], {"S": -0.005})), {(15, "S"), (16, "S")})

    def test_ramp_requires_multiple_changes_in_both_signals(self):
        grid = [{"S": v} for v in (40, 55, 70, 85)]
        energy = np.array([0.0, 2.0, 4.0, 6.0])
        self.assertEqual(contours(grid, energy), [([0, 1, 2, 3], 1)])
        self.assertEqual(contours(grid[::-1], energy[::-1]), [([0, 1, 2, 3], -1)])
        self.assertFalse(contours(grid, np.array([0, 0, 0, 7])))
        self.assertFalse(contours(grid, energy[::-1]))

    def test_feet_and_hands_are_independent(self):
        slots = {0: {"K": 91, "S": 80, "H": 65}, 0.5: {"T": 85}}
        assigned = tie_break_hands(slots, 0.15)
        self.assertIn("K", slots[0])
        self.assertIn("S", slots[0])
        self.assertNotIn("H", slots[0])
        self.assertNotEqual(assigned[0, "S"], assigned[0.5, "T"])


class LocalIO(unittest.TestCase):
    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.source = self.root / "입력.mp3"
        self.source.write_bytes(b"test placeholder")

    def test_model_must_match_before_deserialization(self):
        with self.assertRaisesRegex(ValueError, "Unexpected model"):
            audio.verified_bytes(self.source, audio.DEMUCS_SHA)

    def test_rejects_output_in_repo_and_existing_folders(self):
        with self.assertRaises(ValueError):
            external(REPO / "data")
        args = parser().parse_args([str(self.source), "--out", str(self.root)])
        with self.assertRaises(FileExistsError):
            run(args)

    def test_cache_is_bound_to_source_and_every_file(self):
        folder = self.root / "cache"
        files = {}
        for name in CACHE_FILES:
            path = folder / name
            path.parent.mkdir(exist_ok=True, parents=True)
            path.write_bytes(b"data")
            files[name] = audio.digest(path)
        write(
            folder / "analysis.json",
            {
                "files": files,
                "sampleRate": audio.RATE,
                "demucs": audio.DEMUCS_SHA,
                "dettato": audio.DETTATO_SHA,
                "sourceSha256": audio.digest(self.source),
            },
        )
        validate_cache(folder, self.source)
        self.source.write_bytes(b"different")
        with self.assertRaisesRegex(ValueError, "source or models"):
            validate_cache(folder, self.source)
        self.source.write_bytes(b"test placeholder")
        (folder / CACHE_FILES[-1]).write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "Cache file changed"):
            validate_cache(folder, self.source)

    def test_no_partial_output_when_arrangement_fails(self):
        out = self.root / "악보"
        args = parser().parse_args([str(self.source), "--out", str(out), "--portable"])
        self.assertIsNone(args.kit)
        with (
            patch("transcribe.prepare", return_value={}),
            patch("transcribe.arrange", side_effect=ValueError("unsupported meter")),
            self.assertRaisesRegex(ValueError, "unsupported meter"),
        ):
            run(args)
        self.assertEqual(list(self.root.iterdir()), [self.source])


if __name__ == "__main__":
    unittest.main()
