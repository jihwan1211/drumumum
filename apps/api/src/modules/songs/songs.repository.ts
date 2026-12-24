import type { ListQuery, SongDetail } from "@drumrumrum/contracts/api";
export interface SongsRepository {
  list(
    query: ListQuery,
  ): Promise<
    Omit<
      SongDetail,
      | "revision"
      | "barCount"
      | "parts"
      | "shortBars"
      | "timeSignature"
      | "schemaVersion"
    >[]
  >;
  current(id: string): Promise<SongDetail | undefined>;
}
