import { useSuspenseQuery } from "@tanstack/react-query";
import { use } from "react";
import { browser } from "react-dom";
import { allSongs } from "@/_domain/landing/hooks/api/catalogQueries";
export function useAllSongs() {
  use(browser("The songs API is only reachable from the browser."));
  return useSuspenseQuery(allSongs).data;
}
