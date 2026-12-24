import type { Hit } from "@drumrumrum/contracts";
import { useEffect, useEffectEvent, useRef } from "react";
import { startPlayback } from "../_utils/audio/startPlayback";
import type { Bars, LoopSelection } from "../types";

interface Options {
  bars: Bars;
  events?: readonly Hit[];
  running: boolean;
  secondsPerBeat: number;
  metronome: boolean;
  position: number;
  seekVersion: number;
  selection: LoopSelection;
  onRound?: () => void;
  onPosition: (position: number) => void;
  onEnd: () => void;
}

export function useAudioPlayback(options: Options) {
  const {
    bars,
    events,
    running,
    secondsPerBeat,
    metronome,
    selection,
    seekVersion,
  } = options;
  const audio = useRef<AudioContext | null>(null);
  const total = bars.length;
  const range = selection.mode === "active" ? selection.range : null;
  const repeatAll = selection.mode === "all";
  // The scheduler reads the latest score without restarting on every cursor update.
  const getBars = useEffectEvent(() => options.bars);
  const startPosition = useEffectEvent(() => Math.max(0, options.position));
  const onPosition = useEffectEvent((position: number) =>
    options.onPosition(position),
  );
  const onEnd = useEffectEvent(() => options.onEnd());
  const onRound = useEffectEvent(() => options.onRound?.());

  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: An explicit seek must reschedule audio even when the target bar is unchanged.
  useEffect(() => {
    if (!running || !audio.current) return;
    return startPlayback(audio.current, {
      getBars,
      events,
      secondsPerBeat,
      metronome,
      startBar: startPosition(),
      loop: repeatAll ? { start: 0, end: total } : range,
      onPosition,
      onEnd,
      onRound: repeatAll ? onRound : undefined,
    });
  }, [
    running,
    events,
    total,
    secondsPerBeat,
    metronome,
    range,
    repeatAll,
    seekVersion,
  ]);

  return () => {
    audio.current ??= new AudioContext();
    void audio.current.resume();
  };
}
