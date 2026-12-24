import { drumCode } from "@/_utils/drumCode";
import type { Bars } from "@/types";
export const STEPS_PER_BEAT = 12;
export function notesAtStep(bars: Bars, step: number) {
  const beats = bars.flat();
  const beat = beats[Math.floor(step / STEPS_PER_BEAT) % beats.length];
  const hits = beat.split(" ");
  const index = ((step % STEPS_PER_BEAT) * hits.length) / STEPS_PER_BEAT;
  return Number.isInteger(index) ? Array.from(hits[index], drumCode) : [];
}

/** Beats before each bar, followed by the total. */
export function barStarts(bars: Bars) {
  const starts = [0];
  for (const bar of bars) starts.push(starts[starts.length - 1] + bar.length);
  return starts;
}
// A position counts bars, with the played part of the current bar as a fraction.
export function toBeats(starts: number[], position: number) {
  const bar = Math.min(Math.floor(position), starts.length - 2);
  return starts[bar] + (position - bar) * (starts[bar + 1] - starts[bar]);
}
export function toPosition(starts: number[], beats: number) {
  const next = starts.findIndex((start) => start > beats);
  const bar = (next < 0 ? starts.length : next) - 1;
  const length = starts[bar + 1] - starts[bar];
  return next < 0 ? bar : bar + (beats - starts[bar]) / length;
}
