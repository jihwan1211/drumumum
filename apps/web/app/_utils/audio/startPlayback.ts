import type { Hit } from "@drumrumrum/contracts";
import { BEATS_PER_BAR } from "../../constants";
import type { BarRange, Bars } from "../../types";
import { notesAtStep, STEPS_PER_BEAT } from "../rhythm";
import { scheduleSound } from "./scheduleSound";

const LOOKAHEAD_SECONDS = 0.1;
const START_DELAY_SECONDS = 0.04;
// The clock must divide evenly into triplets and eight 32nd notes per beat.
const TICKS_PER_BEAT = 24;
const TICKS_PER_BAR = BEATS_PER_BAR * TICKS_PER_BEAT;
const TICKS_PER_SIXTEENTH = TICKS_PER_BEAT / 4;

function groupHits(events: readonly Hit[]) {
  const groups = new Map<number, Hit[]>();
  for (const event of events) {
    const tick =
      (event.bar - 1) * TICKS_PER_BAR + event.step * TICKS_PER_SIXTEENTH;
    const group = groups.get(tick);
    if (group) group.push(event);
    else groups.set(tick, [event]);
  }
  return groups;
}

interface Options {
  getBars: () => Bars;
  events?: readonly Hit[];
  secondsPerBar: number;
  startBar: number;
  loop: BarRange | null;
  metronome: boolean;
  onPosition: (bar: number) => void;
  onEnd: () => void;
  onRound?: () => void;
}
export function startPlayback(
  ctx: AudioContext,
  {
    getBars,
    events,
    secondsPerBar,
    startBar,
    loop,
    metronome,
    onPosition,
    onEnd,
    onRound,
  }: Options,
) {
  const output = ctx.createGain();
  output.connect(ctx.destination);
  const startTime =
    ctx.currentTime + START_DELAY_SECONDS - startBar * secondsPerBar;

  // Keep the audio clock continuous. Wrap only the note index and visual cursor.
  const wrap = (value: number, unitsPerBar: number) => {
    if (!loop) return value;
    const first = loop.start * unitsPerBar;
    const length = (loop.end - loop.start) * unitsPerBar;
    return first + ((value - first) % length);
  };
  const hits = events ? groupHits(events) : undefined;
  const totalTicks = getBars().length * TICKS_PER_BAR;
  let round = 0;
  let tick = Math.ceil(startBar * TICKS_PER_BAR);
  let frame: number | undefined;

  const update = () => {
    // A new round keeps the opening groove, so lookahead stays on the same clock.
    const bars = getBars();
    const now = ctx.currentTime;
    const position = (now - startTime) / secondsPerBar;
    if (position >= bars.length && !loop) {
      onEnd();
      return;
    }
    // Skip expired beats when a background tab becomes visible again.
    tick = Math.max(tick, Math.floor(position * TICKS_PER_BAR));
    const until =
      (position + LOOKAHEAD_SECONDS / secondsPerBar) * TICKS_PER_BAR;
    while (tick < until && (loop || tick < totalTicks)) {
      const time = Math.max(
        now,
        startTime + (tick * secondsPerBar) / TICKS_PER_BAR,
      );
      const index = wrap(tick, TICKS_PER_BAR);
      if (hits) {
        for (const hit of hits.get(index) ?? [])
          scheduleSound(ctx, output, hit.articulation, time, hit.velocity);
      } else {
        // Practice patterns can change during a round. Read the live bars.
        const step = (index * STEPS_PER_BEAT) / TICKS_PER_BEAT;
        for (const code of notesAtStep(bars, step))
          scheduleSound(ctx, output, code, time);
      }
      if (metronome && tick % TICKS_PER_BEAT === 0)
        scheduleSound(ctx, output, "M", time);
      tick++;
    }
    if (position >= startBar) {
      const currentRound = Math.floor(position / bars.length);
      if (currentRound > round) {
        round = currentRound;
        onRound?.();
      }
      onPosition(wrap(position, 1));
    }
    frame = requestAnimationFrame(update);
  };

  update();

  return () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    output.disconnect();
  };
}
