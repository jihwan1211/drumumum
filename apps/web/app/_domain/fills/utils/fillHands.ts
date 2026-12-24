import { BARS_PER_EXERCISE } from "@/_domain/fills/constants";
import type { Exercise } from "@/_domain/fills/types";
import { BEATS_PER_BAR } from "@/constants";
import type { Bars, Hand } from "@/types";

export function fillHands(bars: Bars, exercises: Exercise[]): Hand[][][] {
  return exercises.flatMap(({ length }, row) => {
    const start = row * BARS_PER_EXERCISE;
    const firstBeat = (BARS_PER_EXERCISE - length) * BEATS_PER_BAR;
    let tripletStrokes = 0;
    return bars.slice(start, start + BARS_PER_EXERCISE).map((bar, i) =>
      bar.map((beat, j) => {
        if (i * BEATS_PER_BAR + j < firstBeat) return [];
        const hits = beat.split(" ");
        const triplet = hits.length === 3;
        let strokes = triplet ? tripletStrokes : 0;
        const hands = hits.map((hit): Hand => {
          if (hit === "K") return null;
          return strokes++ % 2 === 0 ? "R" : "L";
        });
        tripletStrokes = triplet ? strokes : 0;
        return hands;
      }),
    );
  });
}
