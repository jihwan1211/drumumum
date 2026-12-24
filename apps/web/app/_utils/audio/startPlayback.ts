import type { Hit } from "@drumrumrum/contracts";
import { scheduleSound } from "@/_utils/audio/scheduleSound";
import {
  barStarts,
  notesAtStep,
  STEPS_PER_BEAT,
  toBeats,
  toPosition,
} from "@/_utils/rhythm";
import type { BarRange, Bars } from "@/types";

const LOOKAHEAD_SECONDS = 0.1;
const START_DELAY_SECONDS = 0.04;
// The clock must divide evenly into triplets and eight 32nd notes per beat.
const TICKS_PER_BEAT = 24;
const TICKS_PER_SIXTEENTH = TICKS_PER_BEAT / 4;

function groupHits(events: readonly Hit[], starts: number[]) {
  const groups = new Map<number, Hit[]>();
  for (const event of events) {
    const tick =
      starts[event.bar - 1] * TICKS_PER_BEAT + event.step * TICKS_PER_SIXTEENTH;
    const group = groups.get(tick);
    if (group) group.push(event);
    else groups.set(tick, [event]);
  }
  return groups;
}

interface Options {
  getBars: () => Bars;
  events?: readonly Hit[];
  secondsPerBeat: number;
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
    secondsPerBeat,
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
  const starts = barStarts(getBars());
  const totalBeats = starts[starts.length - 1];
  const startBeat = toBeats(starts, startBar);
  const startTime =
    ctx.currentTime + START_DELAY_SECONDS - startBeat * secondsPerBeat;

  // Keep the audio clock continuous. Wrap only the note index and visual cursor.
  const wrap = (value: number, unitsPerBeat: number) => {
    if (!loop) return value;
    const first = starts[loop.start] * unitsPerBeat;
    const length = starts[loop.end] * unitsPerBeat - first;
    return first + ((value - first) % length);
  };
  const hits = events ? groupHits(events, starts) : undefined;
  const totalTicks = totalBeats * TICKS_PER_BEAT;
  let round = 0;
  let tick = Math.ceil(startBeat * TICKS_PER_BEAT);
  let frame: number | undefined;

  const update = () => {
    // A new round keeps the opening groove, so lookahead stays on the same clock.
    const bars = getBars();
    const now = ctx.currentTime;
    const beat = (now - startTime) / secondsPerBeat;
    if (beat >= totalBeats && !loop) {
      onEnd();
      return;
    }
    // Skip expired beats when a background tab becomes visible again.
    tick = Math.max(tick, Math.floor(beat * TICKS_PER_BEAT));
    const until = (beat + LOOKAHEAD_SECONDS / secondsPerBeat) * TICKS_PER_BEAT;
    while (tick < until && (loop || tick < totalTicks)) {
      const time = Math.max(
        now,
        startTime + (tick * secondsPerBeat) / TICKS_PER_BEAT,
      );
      const index = wrap(tick, TICKS_PER_BEAT);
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
    if (beat >= startBeat) {
      const currentRound = Math.floor(beat / totalBeats);
      if (currentRound > round) {
        round = currentRound;
        onRound?.();
      }
      onPosition(toPosition(starts, wrap(beat, 1)));
    }
    frame = requestAnimationFrame(update);
  };

  update();

  return () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    output.disconnect();
  };
}
