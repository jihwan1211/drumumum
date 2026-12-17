import { useCallback, useState } from "react";
import type { LoopSelection } from "../types";

const off = { mode: "off" } as const;

export function useBarLoop(moveTo: (position: number) => void) {
  const [selection, setSelection] = useState<LoopSelection>(off);
  const range = selection.mode === "active" ? selection.range : null;
  const begin = () => setSelection({ mode: "selecting", anchor: null });
  const clear = () => setSelection(off);
  const seek = useCallback(
    (position: number) => {
      if (range && (position < range.start || position >= range.end))
        setSelection(off);
      moveTo(position);
    },
    [range, moveTo],
  );
  const selectBar = useCallback(
    (bar: number) => {
      if (selection.mode === "off") {
        seek(bar);
        return;
      }
      if (selection.mode === "active" || selection.anchor === null) {
        setSelection({ mode: "selecting", anchor: bar });
        return;
      }
      const { anchor } = selection;
      const start = Math.min(anchor, bar);
      setSelection({
        mode: "active",
        range: { start, end: Math.max(anchor, bar) + 1 },
      });
      moveTo(start);
    },
    [selection, seek, moveTo],
  );
  return { selection, range, begin, clear, seek, selectBar };
}
