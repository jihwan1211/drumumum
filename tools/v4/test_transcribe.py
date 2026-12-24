"""Regression checks without audio, pretrained models or a running service."""

import json
import unittest
from collections import Counter
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import audio_analysis as audio
import mido
import numpy as np
import soundfile as sf
from arranger import contours, tie_break_hands
from detection import downbeat, tempo

import levels
from fusion import confirm, decode, recover, rename, score, screen, widen
from transcribe import (
    CACHE_FILES,
    REPO,
    arrange,
    external,
    move,
    parser,
    run,
    validate_cache,
    write,
)


def groove(bpm):
    """Four minutes with equal kicks on beats 1 and 3, starting at 0.5 seconds."""
    step = 15 / bpm
    return [
        (round((0.5 + (bar * 16 + i) * step) * 300), code, 2)
        for bar in range(int(240 / (16 * step)))
        for i, code in [(0, "K"), (4, "S"), (8, "K"), (12, "S")]
    ]


class Timing(unittest.TestCase):
    def test_requires_repeated_onsets(self):
        with self.assertRaisesRegex(ValueError, "kick and snare"):
            tempo([])

    def test_whole_and_fractional_tempo(self):
        for expected in (74.1, 98, 121.7, 133.7, 137, 142.9):
            with self.subTest(bpm=expected):
                self.assertAlmostEqual(tempo(groove(expected)), expected, delta=0.02)

    def test_sixteenths_keep_a_double_time_groove_at_its_written_tempo(self):
        step = 15 / 110
        raw = sorted(
            (round((0.5 + i * step) * 300), code, 2)
            for i in range(16 * 60)
            for code in ("K" if i % 4 == 0 else "S" if i % 4 == 2 else "", "H")
            if code
        )
        self.assertAlmostEqual(tempo(raw), 110, delta=0.02)

    def test_harmony_decides_between_equal_half_bars(self):
        bpm, rate = 110, 44100
        bar = 240 / bpm
        t = np.arange(int(40 * bar * rate)) / rate
        for start in (0.5, 0.5 + bar / 2):
            chord = np.floor((t - start) / bar).astype(int) % 2
            backing = np.sin(2 * np.pi * np.where(chord, 220.0, 293.66) * t) * 0.1
            with self.subTest(start=start):
                offset, _ = downbeat(
                    groove(bpm),
                    bpm,
                    np.c_[backing, backing],
                    np.zeros((len(t), 2)),
                    np.zeros((int(t[-1] * 50) + 1, 61)),
                )
                error = (offset - start + bar / 2) % bar - bar / 2
                self.assertAlmostEqual(error, 0, delta=0.03)

    def bars(self, bpm, lengths):
        """Bars found for a rock groove with a new chord on every bar of the given 16ths."""
        step, raw, starts = 15 / bpm, [], [0]
        for size in lengths:
            starts.append(starts[-1] + size)
            for i, code in ((0, "K"), (4, "S"), (8, "K"), (10, "K"), (12, "S")):
                if i < size:
                    raw.append((round((0.5 + (starts[-2] + i) * step) * 300), code, 2))
        t = np.arange(int((0.5 + starts[-1] * step) * 44100)) / 44100
        chord = np.searchsorted(0.5 + np.array(starts) * step, t, side="right") % 2
        backing = np.sin(2 * np.pi * np.where(chord, 220.0, 293.66) * t) * 0.1
        silence = np.zeros((len(t), 2))
        return downbeat(raw, bpm, np.c_[backing, backing], silence, np.zeros((len(t) // 882 + 1, 61)))

    def test_a_two_beat_bar_is_found_and_a_steady_song_has_none(self):
        offset, lengths = self.bars(120, [16] * 20 + [8] + [16] * 20)
        self.assertAlmostEqual(offset, 0.5, delta=0.03)
        self.assertEqual(lengths, [16] * 20 + [8])
        self.assertEqual(self.bars(120, [16] * 40)[1], [])

    def test_bars_after_a_short_bar_start_on_time_at_every_level(self):
        groove = {0: 36, 4: 38, 8: 36, 12: 38, **dict.fromkeys(range(2, 16, 4), 42)}
        starts = [0, 2, 3, 5, 7]
        notes = [
            (start + step / 8, key, 90, 0.95)
            for start, size in zip(starts, (16, 8, 16, 16, 16))
            for step, key in groove.items()
            if step < size
        ]
        song = score(sorted(notes), 120, 0, 9, "t", "a", [16, 8])
        self.assertEqual(song["barStartSec"], starts)
        self.assertEqual(song["shortBars"], [{"bar": 2, "beats": 2}])
        played, _ = levels.solo(song)
        for grade in ("beginner", "middle", "advanced"):
            events = levels.grade(played, grade)["events"]
            with self.subTest(grade=grade):
                self.assertLess(max(e["step"] for e in events if e["bar"] == 2), 8)
                self.assertIn((3, 0, "K", 3.0), [
                    (e["bar"], e["step"], e["code"], e["timeSec"]) for e in events
                ])

    def test_confidence_threshold_and_local_maximum(self):
        p = np.zeros((8, 61))
        p[2:5, 9] = [0.45, 0.81, 0.65]
        p[4, 11] = 0.49
        notes = decode(p, np.ones_like(p))
        self.assertEqual([n for n in notes if n[1] == 36], [(0.06, 36, 127, 0.81)])

    def test_one_stroke_heard_as_hat_and_ride_is_one_ride(self):
        notes = [(0.0, 42, 60, 0.8), (0.0, 49, 90, 0.9), (0.5, 42, 60, 0.8), (0.52, 51, 50, 0.4)]
        events = score(notes, 120, 0, 4, "t", "a")["events"]
        self.assertEqual(
            [(e["step"], e["code"], e["velocity"], e["confidence"]) for e in events],
            [(0, "C", 90, 0.9), (0, "H", 60, 0.8), (4, "D", 60, 0.8)],
        )

    def test_a_snare_heard_with_a_tom_needs_a_clear_lead(self):
        close = [(0.0, 38, 90, 0.6), (0.0, 48, 80, 0.5)]
        ahead = [(0.5, 38, 90, 0.9), (0.5, 48, 80, 0.5)]
        apart = [(1.0, 38, 90, 0.4), (1.125, 48, 80, 0.9)]
        events = score(close + ahead + apart, 120, 0, 4, "t", "a")["events"]
        self.assertEqual(
            [(e["step"], e["code"]) for e in events],
            [(0, "T"), (4, "S"), (4, "T"), (8, "S"), (9, "T")],
        )

    def test_kick_with_a_snare_spectrum_is_dropped_but_a_soft_kick_stays(self):
        bands = np.full((1200, 20), 0.01)
        kick, soft, snare = (1.0, 36, 100, 0.98), (2.0, 36, 80, 0.9), (3.0, 36, 90, 0.7)
        bands[300:310, :4] = [200, 250, 40, 40]
        bands[600:610, :4] = [40, 60, 15, 15]
        bands[900:910, :4] = [15, 60, 200, 200]
        self.assertEqual(screen([kick, soft, snare], bands), [kick, soft])

    def test_notes_in_near_silence_are_dropped(self):
        bands = np.full((1200, 20), 0.01)
        bands[300:310, 3:8] = bands[600:610, 3:8] = 50
        loud, late, silent = (1.0, 38, 90, 0.8), (2.0, 38, 90, 0.8), (3.0, 38, 70, 0.6)
        self.assertEqual(screen([loud, late, silent], bands), [loud, late])

    def test_detector_support_lowers_the_hat_threshold(self):
        quiet = (1.0, 42, 60, 0.4)
        self.assertEqual(list(confirm([quiet], [])), [])
        self.assertEqual(list(confirm([quiet], [(300, "O", 2)])), [quiet])
        self.assertEqual(list(confirm([quiet], [(330, "H", 2)])), [])

    def test_soft_snares_become_ghost_level_and_kicks_keep_their_velocity(self):
        notes = [(0.5 * i, 38, 98, 0.9) for i in range(8)]
        notes += [(4.0, 38, 68, 0.6), (4.5, 36, 70, 0.9)]
        velocities = [v for _, _, v, _ in widen(notes)]
        self.assertEqual(velocities[:8], [100] * 8)
        self.assertLessEqual(velocities[8], 48)
        self.assertEqual(velocities[9], 70)

    def test_slots_keep_the_likeliest_hit_of_each_family(self):
        notes = [(1.93, 38, 80, 0.9), (1.99, 46, 70, 0.6), (2.02, 42, 60, 0.8), (2.0, 36, 90, 1)]
        events = score(notes, 120, 0, 4, "t", "a")["events"]
        self.assertEqual(
            [(e["bar"], e["step"], e["code"]) for e in events],
            [(1, 15, "S"), (2, 0, "H"), (2, 0, "K")],
        )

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


class Levels(unittest.TestCase):
    def grades(self, bar):
        """Four equal bars given as {step: codes}, reduced to every level."""
        notes = [
            (2.0 * b + step / 8, {"K": 36, "S": 38, "H": 42, "O": 46}[c], 90, 0.95)
            for b in range(4)
            for step, codes in bar.items()
            for c in codes
        ]
        played, _ = levels.solo(score(sorted(notes), 120, 0, 8, "t", "a"))
        return {
            g: Counter((e["step"], e["code"]) for e in levels.grade(played, g)["events"])
            for g in ("beginner", "middle", "advanced")
        }

    def test_quarter_note_groove_is_not_filled_with_eighths(self):
        grades = self.grades({0: "KO", 4: "SO", 8: "KO", 12: "SO"})
        self.assertEqual(grades["middle"], grades["advanced"])
        self.assertEqual({s for s, _ in grades["beginner"]}, {0, 4, 8, 12})

    def test_open_hats_survive_without_a_closing_stroke(self):
        advanced = self.grades({0: "KO", 4: "SO", 8: "KO", 12: "SO"})["advanced"]
        self.assertEqual(sum(n for (_, c), n in advanced.items() if c == "O"), 16)

    def test_half_time_backbeat_stays_on_beat_three(self):
        beginner = self.grades({0: "KH", 2: "H", 4: "H", 6: "KH", 8: "SH", 10: "H", 12: "H", 14: "H"})["beginner"]
        self.assertEqual({s for s, c in beginner if c == "S"}, {8})

    def test_easier_levels_never_have_more_notes(self):
        sixteenths = {i: ("K" if i % 8 == 0 else "S" if i % 8 == 4 else "") + "H" for i in range(16)}
        grades = self.grades(sixteenths)
        self.assertLess(grades["beginner"].total(), grades["advanced"].total())
        self.assertLessEqual(grades["middle"].total(), grades["advanced"].total())


class Rides(unittest.TestCase):
    """At 120 BPM a bar lasts two seconds and an eighth note 0.25."""

    def test_rides_missing_from_the_drum_stem_are_added(self):
        wide = [(i / 4, 42 if i in (3, 5) else 51, 40, 0.6) for i in range(16)]
        kick, hat = (0.0, 36, 90, 1), (0.75, 42, 60, 0.9)
        self.assertEqual(
            recover([kick, hat], wide, 120),
            sorted([kick, hat] + [(i / 4, 51, 40, 0.6) for i in range(16) if i != 3]),
        )

    def test_a_few_rides_or_a_hat_groove_add_nothing(self):
        few = [(i / 4, 51, 40, 0.6) for i in range(5)]
        groove = [(i / 8, 51 if i % 5 == 0 else 42, 40, 0.6) for i in range(64)]
        for wide in (few, groove, []):
            with self.subTest(notes=len(wide)):
                self.assertEqual(recover([], wide, 120), [])

    def test_dull_hats_become_rides_only_in_a_passage_that_goes_on_between_drums(self):
        def renamed(count, treble=0.01, drums=()):
            p, bands = np.zeros((400, 61)), np.full((2400, 20), 0.01)
            p[:, 42 - 27], p[:, 51 - 27] = 0.8, 0.4
            bands[:, 7], bands[:, 8] = 0.05, treble
            hats = [(i / 4, 42, 90, 0.8) for i in range(count)]
            kicks = [(i / 4, 36, 90, 0.9) for i in drums]
            return Counter(n[1] for n in rename(sorted(hats + kicks), p, bands, 120))

        self.assertEqual(renamed(8), {51: 8})
        self.assertEqual(renamed(8, drums=(0, 1, 2, 3, 5, 6, 7)), {51: 8, 36: 7})
        self.assertEqual(renamed(3), {42: 3})
        self.assertEqual(renamed(8, treble=0.2), {42: 8})
        self.assertEqual(renamed(8, drums=range(8)), {42: 8, 36: 8})

    def test_every_level_keeps_the_ride_passage_and_the_hat_passage(self):
        """Four bars at 120 BPM. Eighths on the ride for two bars, then on the hi-hat."""
        p = np.zeros((400, 61))
        for i in range(32):
            frame = round(i * 12.5)
            p[frame, 42 - 27] = 0.9
            p[frame, 51 - 27] = 0.5 if i < 16 else 0
            p[frame, (38 if i % 4 == 2 else 36) - 27] = 0.9 if i % 2 == 0 else 0
        for grade, (song, _) in self.arranged(p, []).items():
            steady = {(e["bar"] <= 2, e["code"], e["note"]) for e in song["events"] if e["code"] in "HOCD"}
            with self.subTest(grade=grade):
                self.assertEqual(steady, {(True, "D", 51), (False, "H", 42)})
                self.assertIn("D", song["levels"][1]["bars"][0][1])

    def test_a_snare_run_through_a_short_bar_stays_playable_and_on_the_midi_grid(self):
        p = np.zeros((400, 61))
        for i in range(60):
            code = 38 if 16 <= i < 26 or i % 8 == 4 else 36 if i % 8 == 0 else 42
            p[round(i * 6.25), code - 27] = 0.9 if i % 2 == 0 or 16 <= i < 26 else 0
        for grade, (song, midi) in self.arranged(p, [16, 8]).items():
            strokes = {}
            for e in song["events"]:
                strokes.setdefault(e["limb"], []).append(e["timeSec"])
            meters, ticks, now = [], set(), 0
            for m in midi.tracks[0]:
                now += m.time
                if m.type == "time_signature":
                    meters.append((now, m.numerator))
                elif m.type == "note_on":
                    ticks.add(now)
            with self.subTest(grade=grade):
                for hand in "RL":
                    self.assertGreater(min(np.diff(strokes[hand]), default=1), 0.13)
                self.assertEqual(meters, [(0, 4), (16 * 240, 2), (24 * 240, 4)])
                self.assertEqual(ticks, {round(e["timeSec"] / 0.125 * 240) for e in song["events"]})

    def arranged(self, p, lengths):
        """Song and MIDI of every level for eight seconds at 120 BPM."""
        with TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "cache/dettato").mkdir(parents=True)
            np.savez(root / "cache/dettato/output.npz", p=p, v=p, wide_p=p, wide_v=p)
            np.save(root / "cache/bands.npy", np.full((8 * 300 + 1, 20), 0.01))
            sf.write(root / "cache/drums.wav", np.zeros((8 * audio.RATE, 2)), audio.RATE)
            with patch("transcribe.detection.locate", return_value=(120, 0, lengths)):
                arrange(root, root / "cache", root / "work", root / "out", "t", "a")
            return {
                grade: (
                    json.loads((root / "out" / grade / "song.json").read_text("utf8")),
                    mido.MidiFile(root / "out" / grade / "play.mid"),
                )
                for grade in ("beginner", "middle", "advanced")
            }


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
                "format": audio.FORMAT,
                "files": files,
                "sampleRate": audio.RATE,
                "demucs": audio.DEMUCS_SHA,
                "dettato": audio.DETTATO_SHA,
                "sourceSha256": audio.digest(self.source),
            },
        )
        validate_cache(folder, self.source)
        self.source.write_bytes(b"different")
        with self.assertRaisesRegex(ValueError, "source, models"):
            validate_cache(folder, self.source)
        self.source.write_bytes(b"test placeholder")
        (folder / CACHE_FILES[-1]).write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "Cache file changed"):
            validate_cache(folder, self.source)
        report = json.loads((folder / "analysis.json").read_text("utf8"))
        del report["format"]
        (folder / "analysis.json").write_text(json.dumps(report), "utf8")
        with self.assertRaisesRegex(ValueError, "format"):
            validate_cache(folder, self.source)

    def test_move_waits_for_a_scanner_to_release_the_folder(self):
        folder = self.root / "result"
        folder.mkdir()
        rename = Path.rename
        attempts = iter([PermissionError, PermissionError, rename])

        def busy(source, target):
            step = next(attempts)
            if step is not rename:
                raise step
            return rename(source, target)

        with patch.object(Path, "rename", busy), patch("transcribe.sleep"):
            move(folder, self.root / "악보")
        self.assertEqual({p.name for p in self.root.iterdir()}, {"입력.mp3", "악보"})

    def test_no_partial_output_when_arrangement_fails(self):
        out = self.root / "악보"
        args = parser().parse_args([str(self.source), "--out", str(out)])
        with (
            patch("transcribe.prepare", return_value={}),
            patch("transcribe.arrange", side_effect=ValueError("unsupported meter")),
            self.assertRaisesRegex(ValueError, "unsupported meter"),
        ):
            run(args)
        self.assertEqual(list(self.root.iterdir()), [self.source])


if __name__ == "__main__":
    unittest.main()
