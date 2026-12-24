import { BARS_PER_EXERCISE } from "@/_domain/fills/constants";
import type { Practice } from "@/_domain/fills/types";
import { BEATS_PER_BAR } from "@/constants";

// Fisher–Yates followed by swaps for any fills still in their previous row.
function shuffleRows(rows: number[], random: () => number) {
  const sources = rows.slice();
  for (let i = sources.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [sources[i], sources[j]] = [sources[j], sources[i]];
  }
  for (let i = 0; i < rows.length; i++) {
    if (sources[i] !== rows[i]) continue;
    const j = (i + 1 + Math.floor(random() * (rows.length - 1))) % rows.length;
    [sources[i], sources[j]] = [sources[j], sources[i]];
  }
  return sources;
}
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
    const sources = shuffleRows(rows, random);
    rows.forEach((row, i) => {
      const source = sources[i];
      nextExercises[row] = {
        ...exercises[row],
        title: exercises[source].title,
      };
      const end = (row + 1) * BARS_PER_EXERCISE;
      const sourceEnd = (source + 1) * BARS_PER_EXERCISE;
      if (length === 0.5) {
        const half = BEATS_PER_BAR / 2;
        nextBars[end - 1] = [
          ...bars[end - 1].slice(0, half),
          ...bars[sourceEnd - 1].slice(half),
        ];
      } else {
        nextBars[end - 1] = bars[sourceEnd - 1];
      }
    });
  }
  const levels = song.levels.slice();
  levels[level] = { ...current, exercises: nextExercises, bars: nextBars };
  return { ...song, levels };
}
