"""The scorer must separate a right answer from a late, missing or mislabelled one."""

import unittest

from benchmark import DETAIL, FAMILIES, compare, matches, scores

TRUTH = [("1.0", "KD"), ("1.0", "CHH"), ("1.5", "SD"), ("1.75", "SDG"), ("2.0", "LFT"), ("2.5", "RDC"), ("3.0", "OHH")]
ANSWER = [(1.0, "K"), (1.0, "H"), (1.5, "S"), (1.75, "S"), (2.0, "F"), (2.5, "C"), (3.0, "O")]


def f1(answer):
    events = [{"timeSec": t, "code": c} for t, c in answer]
    report = {"stages": {"advanced": compare(TRUTH, events, "timeSec")}}
    return {family: s[0] for family, s in scores([report], "advanced").items()}


class Scoring(unittest.TestCase):
    def test_right_answer_is_perfect(self):
        self.assertEqual(f1(ANSWER), dict.fromkeys([*FAMILIES, *DETAIL], 1.0))

    def test_late_notes_do_not_count(self):
        self.assertEqual(f1([(t + 0.06, c) for t, c in ANSWER]), dict.fromkeys([*FAMILIES, *DETAIL], 0.0))

    def test_tom_written_as_snare_costs_both_families(self):
        result = f1([(t, "S" if c == "F" else c) for t, c in ANSWER])
        self.assertEqual(result["tom"], 0)
        self.assertAlmostEqual(result["snare"], 0.8)
        self.assertEqual(result["kick"], 1)

    def test_open_hat_written_as_closed_costs_only_the_detail(self):
        result = f1([(t, "H" if c == "O" else c) for t, c in ANSWER])
        self.assertEqual((result["hat"], result["open hat"]), (1, 0))

    def test_each_note_matches_once(self):
        self.assertEqual(matches([1.0], [0.98, 1.0, 1.02]), 1)
        self.assertEqual(matches([1.0, 1.04], [1.03]), 1)
        self.assertEqual(matches([1.0, 1.08], [1.04, 1.12]), 2)


if __name__ == "__main__":
    unittest.main()
