import { BARS_PER_ROW, BEATS_PER_BAR } from "../../../constants";
import type { Practice } from "../types";

// Rotate each length group by a nonzero offset so no row keeps its fill.
export function shuffleFills(
  song: Practice,
  level: number,
  random = Math.random,
): Practice {
  const current = song.levels[level];
  const { exercises, bars } = current;
  const groups = new Map<number, number[]>();
  exercises.forEach(({ length }, row) => {
    const group = groups.get(length) ?? [];
    group.push(row);
    groups.set(length, group);
  });
  const nextBars = bars.slice();
  const nextExercises = exercises.slice();
  for (const [length, rows] of groups) {
    if (rows.length < 2) continue;
    const offset = 1 + Math.floor(random() * (rows.length - 1));
    rows.forEach((row, i) => {
      const source = rows[(i + offset) % rows.length];
      nextExercises[row] = {
        ...exercises[row],
        title: exercises[source].title,
      };
      const end = (row + 1) * BARS_PER_ROW;
      const sourceEnd = (source + 1) * BARS_PER_ROW;
      if (length === 0.5) {
        const half = BEATS_PER_BAR / 2;
        nextBars[end - 1] = [
          ...bars[end - 1].slice(0, half),
          ...bars[sourceEnd - 1].slice(half),
        ];
      } else {
        for (let n = 1; n <= length; n++)
          nextBars[end - n] = bars[sourceEnd - n];
      }
    });
  }
  const levels = song.levels.slice();
  levels[level] = { ...current, exercises: nextExercises, bars: nextBars };
  return { ...song, levels };
}
