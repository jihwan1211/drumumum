import type { Bars } from "../../types";
export interface Exercise {
  rhythm: string;
  title: string;
  length: 0.5 | 1;
}
export interface Practice {
  title: string;
  artist: string;
  bpm: number;
  levels: Array<{ name: string; bars: Bars; exercises: Exercise[] }>;
}
