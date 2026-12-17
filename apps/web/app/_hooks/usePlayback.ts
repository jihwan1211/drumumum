import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { startPlayback } from "../_utils/audio/startPlayback";
import { BEATS_PER_BAR } from "../constants";
import type { Bars } from "../types";
import { useBarLoop } from "./useBarLoop";

export function usePlayback(
  bars: Bars,
  originalBpm: number,
  onRound?: () => void,
) {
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
  const repeatScore = !!onRound && !loop;
  const total = bars.length;
  const getBars = useEffectEvent(() => bars);
  const nextRound = useEffectEvent(() => onRound?.());
  const resetPlayback = useCallback(() => {
    setRunning(false);
    barLoop.clear();
    moveTo(0);
  }, [barLoop.clear, moveTo]);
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
      getBars,
      secondsPerBar,
      startBar: resumeAt.current,
      loop: repeatScore ? { start: 0, end: total } : loop,
      metronome,
      onPosition(position) {
        if (repeatScore && position < resumeAt.current) nextRound();
        resumeAt.current = position;
        setPlaybackPosition(position);
      },
      onEnd() {
        resumeAt.current = 0;
        setPlaybackPosition(-1);
        setRunning(false);
      },
    });
  }, [
    running,
    total,
    repeatScore,
    secondsPerBar,
    loop,
    metronome,
    seekVersion,
  ]);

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
    resetPlayback,
    changeBpm: (value: number) => setBpm(value),
    toggleLoop: barLoop.toggle,
    beginLoop: barLoop.begin,
    clearLoop: barLoop.clear,
    toggleMetronome: () => setMetronome((value) => !value),
  };
}
