"use client";
import { useCallback, useState, useMemo } from "react";
import { useFullscreen } from "../../../_hooks/useFullscreen";
import { useScorePlayback } from "../../../_hooks/useScorePlayback";
import PlaybackControlsView from "../../../_components/PlaybackControlsView";
import ScoreView from "../../../_components/ScoreView";
import ToolbarView from "../../../_components/ToolbarView";
import type { Song } from "../types";

function printScore() {
  window.print();
}
export default function ScoreViewerController({ song }: { song: Song }) {
  const [level, setLevel] = useState(1);
  const { full, toggleFullscreen } = useFullscreen();
  const { name, bars } = song.levels[level];
  const { scoreProps, controlsProps } = useScorePlayback(bars, song.bpm);
  const rows = useMemo(
    () => song.parts.map((part) => ({ part })),
    [song.parts],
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
          title={song.title}
          artist={song.artist}
          bpm={song.bpm}
          subtitle={
            <>
              Pop Rock <span>·</span> {name}
            </>
          }
          rows={rows}
          {...scoreProps}
        />
      </main>
      <PlaybackControlsView {...controlsProps} />
    </>
  );
}
