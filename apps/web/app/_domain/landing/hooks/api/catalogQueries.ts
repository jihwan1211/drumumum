import type { Difficulty } from "@drumrumrum/contracts";
import { catalog } from "@drumrumrum/contracts/api";
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { CatalogSong } from "@/_domain/landing/types";
import { readCatalog } from "@/_utils/catalogApi";

const readPage = (filters: Record<string, string>, signal: AbortSignal) => {
  const used = Object.entries(filters).filter(([, value]) => value);
  return readCatalog(`?${new URLSearchParams(used)}`, catalog, signal);
};

export const catalogPages = (query: string, level: Difficulty | "") =>
  infiniteQueryOptions({
    queryKey: ["songs", "pages", { query, level }],
    queryFn: ({ pageParam, signal }) => readPage({ q: query, difficulty: level, cursor: pageParam }, signal),
    initialPageParam: "",
    getNextPageParam: (page) => page.nextCursor,
    select: (data) => data.pages.flatMap((page) => page.items),
  });

export const allSongs = queryOptions({
  queryKey: ["songs", "all"],
  queryFn: async ({ signal }) => {
    const songs: CatalogSong[] = [];
    let cursor: string | null = "";
    do {
      const page: Awaited<ReturnType<typeof readPage>> = await readPage({ cursor }, signal);
      songs.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return songs;
  },
});
