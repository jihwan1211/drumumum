import { useCallback, useState } from "react";
import type { LoopSelection } from "../types";

const off = { mode: "off" } as const;

export function useBarLoop(
  moveTo: (position: number) => void,
  resumeAll = false,
) {
  const [selection, setSelection] = useState<LoopSelection>(off);
  const range = selection.mode === "active" ? selection.range : null;
  const cycle = useCallback(
    () =>
      setSelection((current) => {
        switch (current.mode) {
          case "off":
            return { mode: "all" };
          case "all":
            return { mode: "selecting", anchor: null };
          default:
            return off;
        }
      }),
    [],
  );
  const clear = useCallback(
    () => setSelection(resumeAll ? { mode: "all" } : off),
    [resumeAll],
  );
  const seek = useCallback(
    (position: number) => {
      if (range && (position < range.start || position >= range.end)) clear();
      moveTo(position);
    },
    [range, moveTo, clear],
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
      if (selection.mode === "off" || selection.mode === "all") {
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
  return { selection, range, toggle, cycle, clear, seek, selectBar };
}
