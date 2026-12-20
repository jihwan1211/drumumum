import type { ReactNode } from "react";
import { Music2 } from "lucide-react";

import type { Bars, Hand, LoopSelection } from "../types";
import ScoreRowView from "./ScoreRowView";

interface Props {
  title: string;
  artist: string;
  bpm: number;
  subtitle: ReactNode;
  bars: Bars;
  barsPerRow: number;
  rows: Array<{ part: string; heading?: ReactNode }>;
  hands?: Hand[][][];
  selection: LoopSelection;
  playbackPosition: number;
  onSelectBar: (index: number) => void;
}
export default function ScoreView({
  title,
  artist,
  bpm,
  subtitle,
  bars,
  barsPerRow,
  rows,
  hands,
  selection,
  playbackPosition,
  onSelectBar,
}: Props) {
  const currentRow = Math.floor(playbackPosition / barsPerRow);
  return (
    <div className="scroll">
      <article>
        <div className="heading">
          <h1>{title}</h1>
          <p>{artist}</p>
          <strong>
            <Music2 fill="currentColor" size={20} /> = {bpm}
          </strong>
          <small>{subtitle}</small>
        </div>

        {rows.map(({ part, heading }, i) => (
          <ScoreRowView
            key={i}
            part={part}
            hands={hands}
            heading={heading}
            i={i}
            barsPerRow={barsPerRow}
            bars={bars}
            playbackPosition={currentRow === i ? playbackPosition : -1}
            last={i === rows.length - 1}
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
