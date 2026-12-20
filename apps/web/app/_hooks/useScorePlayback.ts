import { BARS_PER_ROW } from "../constants";
import type { Bars } from "../types";
import { type PlaybackOptions, usePlayback } from "./usePlayback";
import { usePlaybackAutoScroll } from "./usePlaybackAutoScroll";

export function useScorePlayback(
  bars: Bars,
  originalBpm: number,
  {
    barsPerRow = BARS_PER_ROW,
    ...options
  }: PlaybackOptions & { barsPerRow?: number } = {},
) {
  const playback = usePlayback(bars, originalBpm, options);
  const { selection, playbackPosition } = playback;
  usePlaybackAutoScroll(
    selection.mode === "selecting" ? -1 : playbackPosition,
    selection.mode === "active",
    barsPerRow,
  );
  return {
    resetPlayback: playback.resetPlayback,
    toggleLoop: playback.toggleLoop,
    scoreProps: {
      barsPerRow,
      bars,
      selection,
      playbackPosition,
      onSelectBar: playback.selectBar,
    },
    controlsProps: {
      position: Math.max(0, playbackPosition),
      total: bars.length,
      originalBpm,
      selection,
      secondsPerBar: playback.secondsPerBar,
      running: playback.running,
      bpm: playback.bpm,
      metronome: playback.metronome,
      onSeek: playback.seek,
      onTogglePlayback: playback.togglePlayback,
      onChangeBpm: playback.changeBpm,
      onCycleRepeat: playback.cycleRepeat,
      onClearLoop: playback.clearLoop,
      onToggleMetronome: playback.toggleMetronome,
    },
  };
}
