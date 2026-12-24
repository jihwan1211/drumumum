import type { Bars } from "../../types";
export interface Song {
  title: string;
  artist: string;
  bpm: number;
  parts: string[];
  levels: { name: string; bars: Bars }[];
}
