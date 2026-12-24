import { useEffect, useState } from "react";

const KEY = "drumly:bookmarks:v2";
function read(key: string): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(data)
      ? data.filter((s): s is string => typeof s === "string")
      : [];
  } catch {
    return [];
  }
}
export function useBookmarks(
  completeCatalog?: { title: string; songId: string }[],
) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    setIds(read(KEY));
  }, []);
  useEffect(() => {
    if (!completeCatalog) return;
    try {
      if (localStorage.getItem(KEY) !== null) return;
      const titles = read("drumly");
      if (!titles.length) return;
      const matches = titles.flatMap((title) => {
        const songs = completeCatalog.filter((s) => s.title === title);
        return songs.length === 1 ? [songs[0].songId] : [];
      });
      if (matches.length) {
        localStorage.setItem(KEY, JSON.stringify(matches));
        setIds(matches);
      }
    } catch {
      /* Local storage is optional. */
    }
  }, [completeCatalog]);
  const toggle = (id: string) => {
    const next = ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id];
    setIds(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* Keep in-memory bookmarks. */
    }
  };
  return { ids, toggle };
}
