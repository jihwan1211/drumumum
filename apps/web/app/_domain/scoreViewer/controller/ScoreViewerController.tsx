"use client";
import { useCallback, useState } from "react";
import { useFullscreen } from "../hooks/useFullscreen";
import { usePlayback } from "../hooks/usePlayback";
import { usePlaybackAutoScroll } from "../hooks/usePlaybackAutoScroll";
import type { Song } from "../types";
import PlaybackControlsView from "../view/PlaybackControlsView";
import ScoreView from "../view/ScoreView";
import ToolbarView from "../view/ToolbarView";

function printScore() {
  window.print();
}
export default function ScoreViewerController({ song }: { song: Song }) {
  const [level, setLevel] = useState(1);
  const { full, toggleFullscreen } = useFullscreen();
  const { bars } = song.levels[level];
  const playback = usePlayback(bars, song.bpm);
  usePlaybackAutoScroll(
    playback.selection.mode === "selecting" ? -1 : playback.playbackPosition,
    playback.selection.mode === "active",
  );
  const selectLevel = useCallback((index: number) => setLevel(index), []);
  return (
    <>
      <main>
        <ToolbarView
          levels={song.levels}
          level={level}
          full={full}
          onSelectLevel={selectLevel}
          onToggleFullscreen={toggleFullscreen}
          onPrint={printScore}
        />
        <ScoreView
          song={song}
          level={level}
          playbackPosition={playback.playbackPosition}
          selection={playback.selection}
          onSelectBar={playback.selectBar}
        />
      </main>
      <PlaybackControlsView
        position={Math.max(0, playback.playbackPosition)}
        total={bars.length}
        secondsPerBar={playback.secondsPerBar}
        running={playback.running}
        bpm={playback.bpm}
        originalBpm={song.bpm}
        selection={playback.selection}
        metronome={playback.metronome}
        onSeek={playback.seek}
        onTogglePlayback={playback.togglePlayback}
        onChangeBpm={playback.changeBpm}
        onBeginLoop={playback.beginLoop}
        onClearLoop={playback.clearLoop}
        onToggleMetronome={playback.toggleMetronome}
      />
    </>
  );
}
