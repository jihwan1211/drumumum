import { BEATS_PER_BAR } from "../constants";
import type { Bars } from "../types";
import { drumCode } from "./drumCode";
export const STEPS_PER_BEAT = 12;
export const STEPS_PER_BAR = STEPS_PER_BEAT * BEATS_PER_BAR;
export function notesAtStep(bars: Bars, step: number) {
  const bar = bars[Math.floor(step / STEPS_PER_BAR) % bars.length];
  const beat = bar[Math.floor(step / STEPS_PER_BEAT) % BEATS_PER_BAR];
  const hits = beat.split(" ");
  const index = ((step % STEPS_PER_BEAT) * hits.length) / STEPS_PER_BEAT;
  return Number.isInteger(index) ? Array.from(hits[index], drumCode) : [];
}
