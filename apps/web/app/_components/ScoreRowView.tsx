import type { Hit } from "@drumrumrum/contracts";
import { memo, type ReactNode } from "react";
import StaffView from "@/_components/StaffView";
import { BARS_PER_ROW } from "@/constants";
import type { Bars, Hand, LoopSelection } from "@/types";

const MOBILE_BARS = BARS_PER_ROW / 2;

interface Props {
  part: string;
  hands?: Hand[][][];
  heading?: ReactNode;
  i: number;
  barsPerRow: number;
  bars: Bars;
  eventsByBar?: readonly Hit[][];
  selection: LoopSelection;
  playbackPosition: number;
  last: boolean;
  onSelectBar: (index: number) => void;
}

export default memo(function ScoreRowView({
  part,
  hands,
  heading,
  i,
  barsPerRow,
  bars,
  eventsByBar,
  selection,
  playbackPosition,
  last,
  onSelectBar,
}: Props) {
  const start = i * barsPerRow;
  const rowLength = Math.min(barsPerRow, bars.length - start);
  return (
    <section id={"line" + i} aria-label={part}>
      {heading ?? <span className="part">{part}</span>}
      <StaffView
        bars={bars.slice(start, start + barsPerRow)}
        previousBeats={bars[start - 1]?.length}
        eventsByBar={eventsByBar}
        row={i}
        barsPerRow={barsPerRow}
        hands={hands}
        playbackPosition={playbackPosition}
        last={last}
        selection={selection}
        onSelectBar={onSelectBar}
      />
      {Array.from(
        { length: Math.ceil(rowLength / MOBILE_BARS) },
        (_, index) => index * MOBILE_BARS,
      ).map((offset) => (
        <StaffView
          key={offset}
          compact
          offset={offset}
          bars={bars.slice(start + offset, start + offset + MOBILE_BARS)}
          previousBeats={bars[start + offset - 1]?.length}
          eventsByBar={eventsByBar}
          row={i}
          barsPerRow={barsPerRow}
          hands={hands}
          playbackPosition={playbackPosition}
          last={last && offset + MOBILE_BARS >= rowLength}
          selection={selection}
          onSelectBar={onSelectBar}
        />
      ))}
    </section>
  );
});
