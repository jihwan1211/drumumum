import { useInfiniteQuery } from "@tanstack/react-query";
import { catalogPages } from "@/_domain/landing/hooks/api/catalogQueries";

const TAG_COUNT = 4;
// Not a suspense query: the search box must stay usable while this loads or fails.
export function useCatalogPreview() {
  const { data, hasNextPage } = useInfiniteQuery(catalogPages("", ""));
  return {
    tags: data?.slice(0, TAG_COUNT).map((song) => song.title) ?? [],
    completeCatalog: hasNextPage ? undefined : data,
  };
}
