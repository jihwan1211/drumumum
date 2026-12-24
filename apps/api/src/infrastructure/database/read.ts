import type { D1Database } from "@cloudflare/workers-types";
import { type Difficulty, difficulty, type Hit } from "@drumrumrum/contracts";
import { normalizeSearch } from "@drumrumrum/contracts/api";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import type { ArrangementsRepository } from "../../modules/arrangements/arrangements.repository";
import type { SongsRepository } from "../../modules/songs/songs.repository";
import { arrangements as a, revisions as r, songs as s } from "./schema";
export function repositories(binding: D1Database) {
  const db = drizzle(binding);
  const published = and(
    eq(s.publishedRevisionId, r.id),
    eq(s.id, r.songId),
    inArray(r.schemaVersion, [1, 2]),
  );
  const summary = {
    songId: s.id,
    title: s.title,
    artist: s.artist,
    bpm: r.bpm,
    difficulties:
      sql<string>`(select group_concat(difficulty) from arrangements where revision_id = ${r.id})`.mapWith(
        (v: string | null) =>
          difficulty.options.filter((d) => v?.split(",").includes(d)),
      ),
  };
  const songs: SongsRepository = {
    async list({ q, difficulty: grade, cursor, limit }) {
      return db
        .select(summary)
        .from(s)
        .innerJoin(r, published)
        .where(
          and(
            cursor ? gt(s.id, cursor) : undefined,
            q ? sql`instr(${s.searchKey},${normalizeSearch(q)})>0` : undefined,
            grade
              ? sql`exists(select 1 from arrangements where revision_id = ${r.id} and difficulty = ${grade})`
              : undefined,
          ),
        )
        .orderBy(s.id)
        .limit(limit + 1);
    },
    async current(id) {
      const row = await db
        .select({
          ...summary,
          revision: r.revision,
          barCount: r.barCount,
          schemaVersion: r.schemaVersion,
          parts: r.parts,
          shortBars: r.shortBars,
        })
        .from(s)
        .innerJoin(r, published)
        .where(eq(s.id, id))
        .get();
      if (!row) return undefined;
      const { schemaVersion, shortBars, ...song } = row;
      if (schemaVersion !== 1 && schemaVersion !== 2) return undefined;
      return {
        ...song,
        timeSignature: [4, 4],
        schemaVersion,
        ...(shortBars && { shortBars }),
      };
    },
  };
  const arrangements: ArrangementsRepository = {
    async current(id, grade: Difficulty) {
      const row = await db
        .select({
          songId: s.id,
          revision: r.revision,
          difficulty: a.difficulty,
          events: a.events,
        })
        .from(s)
        .innerJoin(r, published)
        .innerJoin(a, eq(a.revisionId, r.id))
        .where(and(eq(s.id, id), eq(a.difficulty, grade)))
        .get();
      return (
        row && {
          ...row,
          arrangementType: "solo-kit",
          events: row.events as Hit[],
        }
      );
    },
  };
  return { songs, arrangements };
}
