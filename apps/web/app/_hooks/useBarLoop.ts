import { useCallback, useState } from "react";
import type { LoopSelection } from "../types";

const off = { mode: "off" } as const;

export function useBarLoop(moveTo: (position: number) => void) {
  const [selection, setSelection] = useState<LoopSelection>(off);
  const range = selection.mode === "active" ? selection.range : null;
  const begin = () => setSelection({ mode: "selecting", anchor: null });
  const clear = useCallback(() => setSelection(off), []);
  const seek = useCallback(
    (position: number) => {
      if (range && (position < range.start || position >= range.end))
        setSelection(off);
      moveTo(position);
    },
    [range, moveTo],
  );
  const activate = useCallback(
    (start: number, end: number) => {
      setSelection({ mode: "active", range: { start, end } });
      moveTo(start);
    },
    [moveTo],
  );
  const toggle = useCallback(
    (start: number, end: number) => {
      if (range?.start === start && range.end === end) clear();
      else activate(start, end);
    },
    [range, clear, activate],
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
      activate(start, Math.max(anchor, bar) + 1);
    },
    [selection, seek, activate],
  );
  return { selection, range, toggle, begin, clear, seek, selectBar };
}
