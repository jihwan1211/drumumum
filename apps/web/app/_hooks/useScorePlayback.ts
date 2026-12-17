import type { Bars } from "../types";
import { usePlayback } from "./usePlayback";
import { usePlaybackAutoScroll } from "./usePlaybackAutoScroll";

export function useScorePlayback(
  bars: Bars,
  originalBpm: number,
  onRound?: () => void,
) {
  const playback = usePlayback(bars, originalBpm, onRound);
  const { selection, playbackPosition } = playback;
  usePlaybackAutoScroll(
    selection.mode === "selecting" ? -1 : playbackPosition,
    selection.mode === "active",
  );
  return {
    resetPlayback: playback.resetPlayback,
    toggleLoop: playback.toggleLoop,
    scoreProps: {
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
      onBeginLoop: playback.beginLoop,
      onClearLoop: playback.clearLoop,
      onToggleMetronome: playback.toggleMetronome,
    },
  };
}
