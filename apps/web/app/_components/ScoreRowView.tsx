import { memo, type ReactNode } from "react";
import { BARS_PER_ROW } from "../constants";
import type { Bars, Hand, LoopSelection } from "../types";
import StaffView from "./StaffView";

const MOBILE_BARS = BARS_PER_ROW / 2;

interface Props {
  part: string;
  hands?: Hand[][][];
  heading?: ReactNode;
  i: number;
  bars: Bars;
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
  bars,
  selection,
  playbackPosition,
  last,
  onSelectBar,
}: Props) {
  const start = i * BARS_PER_ROW;
  return (
    <section id={"line" + i} aria-label={part}>
      {heading ?? <span className="part">{part}</span>}
      <StaffView
        bars={bars.slice(start, start + BARS_PER_ROW)}
        row={i}
        hands={hands}
        playbackPosition={playbackPosition}
        last={last}
        selection={selection}
        onSelectBar={onSelectBar}
      />
      {[0, MOBILE_BARS].map((offset) => (
        <StaffView
          key={offset}
          compact
          offset={offset}
          bars={bars.slice(start + offset, start + offset + MOBILE_BARS)}
          row={i}
          hands={hands}
          playbackPosition={playbackPosition}
          last={last && offset === MOBILE_BARS}
          selection={selection}
          onSelectBar={onSelectBar}
        />
      ))}
    </section>
  );
});
