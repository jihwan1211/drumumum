import { Music2 } from "lucide-react";
import { BARS_PER_ROW } from "../constants";
import type { LoopSelection, Song } from "../types";
import ScoreRowView from "./ScoreRowView";

export default function ScoreView({
  song,
  level,
  selection,
  playbackPosition,
  onSelectBar,
}: {
  song: Song;
  level: number;
  selection: LoopSelection;
  playbackPosition: number;
  onSelectBar: (index: number) => void;
}) {
  const { name, bars } = song.levels[level];
  const currentRow = Math.floor(playbackPosition / BARS_PER_ROW);
  return (
    <div className="scroll">
      <article>
        <div className="heading">
          <h1>{song.title}</h1>
          <p>{song.artist}</p>
          <strong>
            <Music2 fill="currentColor" size={20} /> = {song.bpm}
          </strong>
          <small>
            Pop Rock <span>·</span> {name}
          </small>
        </div>

        {song.parts.map((part, i) => (
          <ScoreRowView
            key={i}
            part={part}
            i={i}
            bars={bars}
            playbackPosition={currentRow === i ? playbackPosition : -1}
            last={i === song.parts.length - 1}
            selection={selection}
            onSelectBar={onSelectBar}
          />
        ))}
        <footer>
          drumrumrum <span>{bars.length} 마디</span>
        </footer>
      </article>
    </div>
  );
}
