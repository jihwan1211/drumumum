import { grooves } from "@/_domain/fills/grooves";
import type { LevelPatterns } from "@/_domain/fills/patterns";
import type { Exercise } from "@/_domain/fills/types";
import { BEATS_PER_BAR } from "@/constants";
import type { Bars } from "@/types";

export function buildLevel({ name, patterns }: LevelPatterns) {
  const bars: Bars = [];
  const exercises: Exercise[] = [];
  for (const [rhythm, title, pattern] of patterns) {
    const [label, ...groove] = grooves[rhythm];
    // Spaces separate beats, letters within each beat are successive hits.
    const fill = pattern.split(" ").map((beat) => Array.from(beat).join(" "));
    const half = BEATS_PER_BAR / 2;
    if (fill.length !== half && fill.length !== BEATS_PER_BAR)
      throw new Error(`필인 길이 오류: ${name} ${title}`);
    const intro = groove.slice(0, BEATS_PER_BAR - fill.length);
    bars.push(groove, [...intro, ...fill]);
    exercises.push({
      rhythm: label,
      title,
      length: fill.length === half ? 0.5 : 1,
    });
  }
  return { name, bars, exercises };
}
