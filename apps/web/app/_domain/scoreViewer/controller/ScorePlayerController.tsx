import type { Hit } from "@drumrumrum/contracts";
import { useMemo } from "react";
import PlaybackControlsView from "../../../_components/PlaybackControlsView";
import ScoreView from "../../../_components/ScoreView";
import ToolbarView from "../../../_components/ToolbarView";
import { useFullscreen } from "../../../_hooks/useFullscreen";
import { useScorePlayback } from "../../../_hooks/useScorePlayback";
import type { Bars } from "../../../types";

function printScore() {
  window.print();
}
export default function ScorePlayerController({
  song,
  bars,
  events,
  level,
  levels,
  onSelectLevel,
  genre,
}: {
  song: { title: string; artist: string; bpm: number; parts: string[] };
  bars: Bars;
  events?: Hit[];
  level: number;
  levels: { name: string }[];
  onSelectLevel: (level: number) => void;
  genre?: string;
}) {
  const { full, toggleFullscreen } = useFullscreen();
  const name = levels[level].name;
  const { scoreProps, controlsProps } = useScorePlayback(bars, song.bpm, {
    events,
  });
  const rows = useMemo(
    () => song.parts.map((part) => ({ part })),
    [song.parts],
  );
  return (
    <>
      <main>
        <ToolbarView
          levels={levels}
          level={level}
          full={full}
          onSelectLevel={onSelectLevel}
          onToggleFullscreen={toggleFullscreen}
          onPrint={printScore}
        />
        <ScoreView
          title={song.title}
          artist={song.artist}
          bpm={song.bpm}
          subtitle={
            <>
              {genre && (
                <>
                  {genre} <span>·</span>{" "}
                </>
              )}
              {name}
            </>
          }
          rows={rows}
          events={events}
          {...scoreProps}
        />
      </main>
      <PlaybackControlsView {...controlsProps} />
    </>
  );
}
