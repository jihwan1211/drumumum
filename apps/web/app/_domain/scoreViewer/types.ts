import type song from "../../song.json";
import type { positions } from "./constants";
export type Bars = (typeof song.levels)[number]["bars"];
export type Song = typeof song;
export type DrumCode = keyof typeof positions;

/** Zero-based start and exclusive end, in bars. */
export interface BarRange {
  start: number;
  end: number;
}
export type LoopSelection =
  | { mode: "off" }
  // anchor: 먼저 누른 마디. 구간의 시작일 수도 끝일 수도 있다.
  | { mode: "selecting"; anchor: number | null }
  | { mode: "active"; range: BarRange };
