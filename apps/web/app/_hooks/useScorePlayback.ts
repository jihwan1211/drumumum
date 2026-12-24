import { type PlaybackOptions, usePlayback } from "@/_hooks/usePlayback";
import { usePlaybackAutoScroll } from "@/_hooks/usePlaybackAutoScroll";
import { barStarts, toBeats } from "@/_utils/rhythm";
import { BARS_PER_ROW } from "@/constants";
import type { Bars } from "@/types";

export function useScorePlayback(
  bars: Bars,
  originalBpm: number,
  {
    barsPerRow = BARS_PER_ROW,
    ...options
  }: PlaybackOptions & { barsPerRow?: number } = {},
) {
  const playback = usePlayback(bars, originalBpm, options);
  const { selection, playbackPosition, secondsPerBeat } = playback;
  const starts = barStarts(bars);
  const position = Math.max(0, playbackPosition);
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
      position,
      total: bars.length,
      elapsedSeconds: toBeats(starts, position) * secondsPerBeat,
      totalSeconds: toBeats(starts, bars.length) * secondsPerBeat,
      originalBpm,
      selection,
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
