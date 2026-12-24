import type { Difficulty } from "@drumrumrum/contracts";
import { useSuspenseInfiniteQuery } from "@tanstack/react-query";
import { use } from "react";
import { browser } from "react-dom";
import { catalogPages } from "@/_domain/landing/hooks/api/catalogQueries";
export function useCatalog(query: string, level: Difficulty | "") {
  use(browser("The songs API is only reachable from the browser."));
  const {
    data,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    ...rest
  } = useSuspenseInfiniteQuery(catalogPages(query, level));
  return {
    songs: data,
    hasMore: hasNextPage,
    loadingMore: isFetchingNextPage,
    loadMoreFailed: isFetchNextPageError,
    loadMore: () => void rest.fetchNextPage(),
  };
}
