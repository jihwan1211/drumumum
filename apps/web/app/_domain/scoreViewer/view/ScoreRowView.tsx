import { memo } from "react";
import { BARS_PER_ROW } from "../constants";
import type { Bars, LoopSelection } from "../types";
import StaffView from "./StaffView";

const MOBILE_BARS = BARS_PER_ROW / 2;

interface Props {
  part: string;
  i: number;
  bars: Bars;
  selection: LoopSelection;
  playbackPosition: number;
  last: boolean;
  onSelectBar: (index: number) => void;
}

export default memo(function ScoreRowView({
  part,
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
      <span className="part">{part}</span>
      <StaffView
        bars={bars.slice(start, start + BARS_PER_ROW)}
        row={i}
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
          playbackPosition={playbackPosition}
          last={last && offset === MOBILE_BARS}
          selection={selection}
          onSelectBar={onSelectBar}
        />
      ))}
    </section>
  );
});
