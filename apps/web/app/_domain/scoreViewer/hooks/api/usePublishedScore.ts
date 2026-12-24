import { difficulty, type Hit } from "@drumrumrum/contracts";
import {
  detail,
  gradeResponse,
  type SongDetail,
  id as songId,
} from "@drumrumrum/contracts/api";
import { useEffect, useState } from "react";
import { CatalogError, readCatalog } from "../../../../_utils/catalogApi";
import type { Bars } from "../../../../types";
import { toBars } from "../../utils/toBars";

type Loaded = { song: SongDetail; level: number; bars: Bars; events: Hit[] };
export async function loadScore(
  id: string,
  requested: string | null,
  signal: AbortSignal,
): Promise<Loaded> {
  if (!songId.safeParse(id).success) throw new CatalogError(404);
  const path = `/${id}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const song = await readCatalog(path, detail, signal);
    if (song.songId !== id) throw new CatalogError(404);
    const selected = difficulty.safeParse(requested ?? "middle");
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
export function usePublishedScore(id: string | null, grade: string | null) {
  const [loaded, setLoaded] = useState<Loaded>();
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: A retry must repeat the same request.
  useEffect(() => {
    if (id === null) return;
    const abort = new AbortController();
    setError("");
    loadScore(id, grade, abort.signal)
      .then((value) => {
        if (!abort.signal.aborted) setLoaded(value);
      })
      .catch((err) => {
        if (!abort.signal.aborted)
          setError(
            err instanceof CatalogError
              ? err.message
              : "악보를 불러오지 못했어요.",
          );
      });
    return () => abort.abort();
  }, [id, grade, attempt]);
  return {
    loaded: loaded?.song.songId === id ? loaded : undefined,
    error,
    retry: () => setAttempt((n) => n + 1),
  };
}
