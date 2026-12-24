import { useDeferredValue, useEffect, useState } from "react";

const DELAY_MS = 200;
export function useSearch() {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const next = text.trim();
    const timer = setTimeout(() => setQuery(next), next ? DELAY_MS : 0);
    return () => clearTimeout(timer);
  }, [text]);
  // Deferred so the current list stays on screen while the next one loads.
  return { text, setText, query: useDeferredValue(query) };
}
