import type { catalog } from "@drumrumrum/contracts/api";

export interface Track {
  title: string;
  artist: string;
  bpm: number;
  cover: number;
}
export type CatalogSong = ReturnType<typeof catalog.parse>["items"][number];
