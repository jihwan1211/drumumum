import type { Difficulty } from "@drumrumrum/contracts";
import { catalog } from "@drumrumrum/contracts/api";
import { useEffect, useState } from "react";
import { readCatalog } from "../../../../_utils/catalogApi";

type Page = ReturnType<typeof catalog.parse>;
export function useCatalog(
  query: string,
  grade: Difficulty | "",
  saved: boolean,
) {
  const [page, setPage] = useState<Page>({ items: [], nextCursor: null });
  const [cursor, setCursor] = useState("");
  const [status, setStatus] = useState<"loading" | "error" | "ready">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: A retry must repeat the same request.
  useEffect(() => {
    const abort = new AbortController();
    setStatus("loading");
    const fetchPage = async () => {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (grade) params.set("difficulty", grade);
      let next: string | null = cursor;
      const items: Page["items"] = [];
      do {
        if (next) params.set("cursor", next);
        const result = await readCatalog(`?${params}`, catalog, abort.signal);
        items.push(...result.items);
        next = result.nextCursor;
      } while (saved && next);
      if (abort.signal.aborted) return;
      if (!cursor && !grade && !query && !saved)
        setTags(items.slice(0, 4).map((t) => t.title));
      setPage((prev) => ({
        items: cursor ? [...prev.items, ...items] : items,
        nextCursor: next,
      }));
      setStatus("ready");
    };
    void fetchPage().catch(() => {
      if (!abort.signal.aborted) setStatus("error");
    });
    return () => abort.abort();
  }, [query, grade, saved, cursor, attempt]);
  return {
    page,
    tags,
    status,
    loadMore: () => setCursor(page.nextCursor ?? ""),
    resetPage: () => setCursor(""),
    retry: () => setAttempt((n) => n + 1),
    appending: Boolean(cursor),
  };
}
