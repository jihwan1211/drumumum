import type { Hit } from "@drumrumrum/contracts";
import { useCallback, useState } from "react";
import { BEATS_PER_BAR } from "../constants";
import type { Bars } from "../types";
import { useAudioPlayback } from "./useAudioPlayback";
import { useBarLoop } from "./useBarLoop";

export interface PlaybackOptions {
  events?: readonly Hit[];
  onRound?: () => void;
  resumeAll?: boolean;
}
export function usePlayback(
  bars: Bars,
  originalBpm: number,
  { events, onRound, resumeAll = false }: PlaybackOptions = {},
) {
  const [running, setRunning] = useState(false);
  const [bpm, setBpm] = useState(originalBpm);
  const [metronome, setMetronome] = useState(false);
  const [playbackPosition, setPlaybackPosition] = useState(-1);
  const [seekVersion, restart] = useState(0);
  const secondsPerBar = (BEATS_PER_BAR * 60) / bpm;
  const moveTo = useCallback((position: number) => {
    setPlaybackPosition(position);
    restart((value) => value + 1);
  }, []);
  const barLoop = useBarLoop(moveTo, resumeAll);
  const resetPlayback = useCallback(() => {
    setRunning(false);
    barLoop.clear();
    moveTo(0);
  }, [barLoop.clear, moveTo]);
  const resumeAudio = useAudioPlayback({
    bars,
    events,
    running,
    secondsPerBar,
    metronome,
    seekVersion,
    position: playbackPosition,
    selection: barLoop.selection,
    onPosition: setPlaybackPosition,
    onRound,
    onEnd: () => {
      setPlaybackPosition(-1);
      setRunning(false);
    },
  });
  const togglePlayback = () => {
    if (!running) resumeAudio();
    setRunning(!running);
  };
  return {
    playbackPosition,
    running,
    bpm,
    selection: barLoop.selection,
    metronome,
    secondsPerBar,
    seek: barLoop.seek,
    selectBar: barLoop.selectBar,
    togglePlayback,
    resetPlayback,
    changeBpm: (value: number) => setBpm(value),
    toggleLoop: barLoop.toggle,
    cycleRepeat: barLoop.cycle,
    clearLoop: barLoop.clear,
    toggleMetronome: () => setMetronome((value) => !value),
  };
}
