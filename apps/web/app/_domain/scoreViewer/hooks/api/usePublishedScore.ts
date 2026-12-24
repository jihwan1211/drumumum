import { difficulty, type Hit } from "@drumrumrum/contracts";
import {
  detail,
  gradeResponse,
  type SongDetail,
  id as songId,
} from "@drumrumrum/contracts/api";
import { useSuspenseQuery } from "@tanstack/react-query";
import { use } from "react";
import { browser } from "react-dom";
import { toBars } from "@/_domain/scoreViewer/utils/toBars";
import { CatalogError, readCatalog } from "@/_utils/catalogApi";
import type { Bars } from "@/types";

type Loaded = { song: SongDetail; level: number; bars: Bars; events: Hit[] };
export async function loadScore(
  id: string,
  requested: string,
  signal: AbortSignal,
): Promise<Loaded> {
  if (!songId.safeParse(id).success) throw new CatalogError(404);
  const path = `/${id}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const song = await readCatalog(path, detail, signal);
    if (song.songId !== id) throw new CatalogError(404);
    const selected = difficulty.safeParse(requested);
    if (!selected.success || !song.difficulties.includes(selected.data))
      throw Error("지원하지 않는 난이도예요.");
    const grade = selected.data;
    try {
      const data = await readCatalog(
        `${path}/arrangements/${grade}?revision=${song.revision}`,
        gradeResponse,
        signal,
      );
      if (
        data.songId !== id ||
        data.revision !== song.revision ||
        data.difficulty !== grade
      )
        throw new CatalogError(409);
      return {
        song,
        level: song.difficulties.indexOf(grade),
        bars: toBars(song.barCount, data.events, song.shortBars),
        events: data.events,
      };
    } catch (error) {
      if (attempt || !(error instanceof CatalogError) || error.status !== 409)
        throw error;
    }
  }
  throw new CatalogError(409);
}
export function usePublishedScore(id: string, requested: string | null) {
  use(browser("The songs API is only reachable from the browser."));
  const grade = requested ?? "middle";
  return useSuspenseQuery({
    queryKey: ["score", id, grade],
    queryFn: ({ signal }) => loadScore(id, grade, signal),
  }).data;
}
