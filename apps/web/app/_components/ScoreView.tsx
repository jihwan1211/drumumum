import type { Hit } from "@drumrumrum/contracts";
import { Music2 } from "lucide-react";
import { type ReactNode, useMemo } from "react";
import ScoreRowView from "@/_components/ScoreRowView";
import { roundBpm } from "@/_utils/roundBpm";
import type { Bars, Hand, LoopSelection } from "@/types";

interface Props {
  title: string;
  artist: string;
  bpm: number;
  subtitle: ReactNode;
  bars: Bars;
  events?: readonly Hit[];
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
  events,
  barsPerRow,
  rows,
  hands,
  selection,
  playbackPosition,
  onSelectBar,
}: Props) {
  const currentRow = Math.floor(playbackPosition / barsPerRow);
  const eventsByBar = useMemo(() => {
    if (!events) return undefined;
    const groups: Hit[][] = Array.from({ length: bars.length }, () => []);
    for (const hit of events) groups[hit.bar - 1].push(hit);
    return groups;
  }, [bars.length, events]);
  return (
    <div className="scroll">
      <article>
        <div className="heading">
          <h1>{title}</h1>
          <p>{artist}</p>
          <strong>
            <Music2 fill="currentColor" size={20} /> = {roundBpm(bpm)}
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
            eventsByBar={eventsByBar}
            playbackPosition={currentRow === i ? playbackPosition : -1}
            last={i === rows.length - 1}
            selection={selection}
            onSelectBar={onSelectBar}
          />
        ))}
        <footer>
          Drumly <span>{bars.length} 마디</span>
        </footer>
      </article>
    </div>
  );
}
