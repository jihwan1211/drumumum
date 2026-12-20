import type { BarRange, Bars } from "../../types";
import { notesAtStep, STEPS_PER_BAR, STEPS_PER_BEAT } from "../rhythm";
import { scheduleSound } from "./scheduleSound";

const LOOKAHEAD_SECONDS = 0.1;
const START_DELAY_SECONDS = 0.04;
interface Options {
  getBars: () => Bars;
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
  const totalSteps = getBars().length * STEPS_PER_BAR;
  let round = 0;
  let step = Math.ceil(startBar * STEPS_PER_BAR);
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
    step = Math.max(step, Math.floor(position * STEPS_PER_BAR));
    const until =
      (position + LOOKAHEAD_SECONDS / secondsPerBar) * STEPS_PER_BAR;
    while (step < until && (loop || step < totalSteps)) {
      const time = Math.max(
        now,
        startTime + (step * secondsPerBar) / STEPS_PER_BAR,
      );
      for (const code of notesAtStep(bars, wrap(step, STEPS_PER_BAR)))
        scheduleSound(ctx, output, code, time);
      if (metronome && step % STEPS_PER_BEAT === 0)
        scheduleSound(ctx, output, "M", time);
      step++;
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
