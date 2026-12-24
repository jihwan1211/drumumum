"""Sixteen slots per bar. A short bar leaves its last slots empty and takes less time."""

import numpy as np


class BarGrid:
    def __init__(self, bpm, offset, lengths):
        """`lengths` holds the sixteenths of every bar."""
        self.offset = offset
        self.step = 15 / bpm
        self.lengths = np.array(lengths)
        self.starts = np.cumsum([0, *lengths])
        self.skipped = 16 * np.arange(len(lengths) + 1) - self.starts

    @classmethod
    def of(cls, song):
        lengths = [16] * len(song["barStartSec"])
        for short in song.get("shortBars", []):
            lengths[short["bar"] - 1] = 4 * short["beats"]
        return cls(song["bpm"], song["audioOffsetSec"], lengths)

    def sixteenths(self, slot):
        """Sixteenths from the first bar to a slot."""
        return slot - self.skipped[np.asarray(slot // 16, dtype=int)]

    def seconds(self, slot):
        return self.offset + self.sixteenths(slot) * self.step

    def written(self, slot):
        """Seconds as the score files store them."""
        return round(float(self.seconds(slot)), 6)

    def slot(self, seconds):
        """Fractional slot. A time just before a bar belongs to that bar."""
        x = (seconds - self.offset) / self.step
        bar = np.searchsorted(self.starts, x + 0.5, side="right") - 1
        return x + self.skipped[np.clip(bar, 0, len(self.lengths))]

    def holds(self, slot):
        return slot % 16 < self.lengths[int(slot // 16)]
