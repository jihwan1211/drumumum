import type { positions } from "./constants";
export type Bars = string[][];
export type Hand = "R" | "L" | null;
export type DrumCode = keyof typeof positions;

/** Zero-based start and exclusive end, in bars. */
export interface BarRange {
  start: number;
  end: number;
}
export type LoopSelection =
  | { mode: "off" }
  | { mode: "all" }
  // anchor: 먼저 누른 마디. 구간의 시작일 수도 끝일 수도 있다.
  | { mode: "selecting"; anchor: number | null }
  | { mode: "active"; range: BarRange };
