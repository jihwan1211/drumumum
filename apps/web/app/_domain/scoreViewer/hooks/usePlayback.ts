import { useCallback, useEffect, useRef, useState } from "react";
import { startPlayback } from "../audio/startPlayback";
import { BEATS_PER_BAR } from "../constants";
import type { Bars } from "../types";
import { useBarLoop } from "./useBarLoop";

export function usePlayback(bars: Bars, originalBpm: number) {
  const [running, setRunning] = useState(false);
  const [bpm, setBpm] = useState(originalBpm);
  const [metronome, setMetronome] = useState(false);
  const [playbackPosition, setPlaybackPosition] = useState(-1);
  const [seekVersion, restart] = useState(0);

  const audio = useRef<AudioContext | null>(null);
  const resumeAt = useRef(0);
  const secondsPerBar = (BEATS_PER_BAR * 60) / bpm;

  const moveTo = useCallback((position: number) => {
    resumeAt.current = position;
    setPlaybackPosition(position);
    restart((value) => value + 1);
  }, []);

  const barLoop = useBarLoop(moveTo);
  const loop = barLoop.range;
  useEffect(
    () => () => {
      void audio.current?.close();
      audio.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!running || !audio.current) return;
    return startPlayback(audio.current, {
      bars,
      secondsPerBar,
      startBar: resumeAt.current,
      loop,
      metronome,
      onPosition(position) {
        resumeAt.current = position;
        setPlaybackPosition(position);
      },
      onEnd() {
        resumeAt.current = 0;
        setPlaybackPosition(-1);
        setRunning(false);
      },
    });
  }, [running, bars, secondsPerBar, loop, metronome, seekVersion]);

  const togglePlayback = () => {
    if (!running) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    }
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
    changeBpm: (value: number) => setBpm(value),
    beginLoop: barLoop.begin,
    clearLoop: barLoop.clear,
    toggleMetronome: () => setMetronome((value) => !value),
  };
}
