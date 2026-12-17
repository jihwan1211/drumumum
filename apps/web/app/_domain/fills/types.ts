import type { Bars } from "../../types";
export interface Exercise {
  rhythm: string;
  title: string;
  length: number;
}
export interface Practice {
  title: string;
  artist: string;
  bpm: number;
  levels: Array<{ name: string; bars: Bars; exercises: Exercise[] }>;
}
