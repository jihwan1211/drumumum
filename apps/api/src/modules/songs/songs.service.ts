import type { ListQuery } from "@drumrumrum/contracts/api";
import type { SongsRepository } from "./songs.repository";
export function songsService(repo: SongsRepository) {
  return {
    async list(query: ListQuery) {
      const rows = await repo.list(query);
      const items = rows.slice(0, query.limit);
      return {
        items,
        nextCursor:
          rows.length > query.limit ? items[items.length - 1].songId : null,
      };
    },
    current: (id: string) => repo.current(id),
  };
}
