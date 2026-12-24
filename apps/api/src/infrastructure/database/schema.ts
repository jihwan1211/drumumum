import type { ShortBar } from "@drumrumrum/contracts";
import { sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

export const songs = sqliteTable(
  "songs",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    artist: text("artist").notNull(),
    searchKey: text("search_key").notNull(),
    publishedRevisionId: text("published_revision_id"),
    publishedAt: integer("published_at"),
  },
  (t) => [
    index("songs_public").on(t.publishedAt, t.id),
    index("songs_search").on(t.searchKey),
    check(
      "publication_pair",
      sql`(${t.publishedAt} is null) = (${t.publishedRevisionId} is null)`,
    ),
    foreignKey({
      columns: [t.id, t.publishedRevisionId],
      foreignColumns: [revisions.songId, revisions.id],
    }),
  ],
);

export const revisions = sqliteTable(
  "song_revisions",
  {
    id: text("id").primaryKey(),
    songId: text("song_id")
      .notNull()
      .references((): AnySQLiteColumn => songs.id),
    revision: integer("revision").notNull(),
    schemaVersion: integer("schema_version").notNull(),
    bpm: real("bpm").notNull(),
    timeSignature: text("time_signature").notNull(),
    barCount: integer("bar_count").notNull(),
    parts: text("parts", { mode: "json" }).$type<string[]>().notNull(),
    shortBars: text("short_bars", { mode: "json" }).$type<ShortBar[]>(),
    engineVersion: text("engine_version").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    unique().on(t.songId, t.revision),
    unique().on(t.songId, t.id),
    check(
      "valid_revision",
      sql`${t.revision}>0 and ${t.schemaVersion}>0 and ${t.bpm}>0 and ${t.barCount}>0 and ${t.timeSignature}='4/4'`,
    ),
    check(
      "parts_per_row",
      sql`json_type(${t.parts})='array' and json_array_length(${t.parts})=(${t.barCount}+3)/4`,
    ),
  ],
);

export const arrangements = sqliteTable(
  "arrangements",
  {
    id: text("id").primaryKey(),
    revisionId: text("revision_id")
      .notNull()
      .references(() => revisions.id),
    arrangementType: text("arrangement_type").notNull(),
    difficulty: text("difficulty", {
      enum: ["beginner", "middle", "advanced"],
    }).notNull(),
    events: text("events_json", { mode: "json" }).notNull(),
    checksum: text("checksum").notNull(),
  },
  (t) => [
    unique().on(t.revisionId, t.arrangementType, t.difficulty),
    check("solo", sql`${t.arrangementType}='solo-kit'`),
    check(
      "difficulty",
      sql`${t.difficulty} in ('beginner','middle','advanced')`,
    ),
    check(
      "events_array",
      sql`json_type(${t.events})='array' and json_array_length(${t.events})>0`,
    ),
  ],
);

export const publicationLog = sqliteTable(
  "publication_log",
  {
    id: integer("id").primaryKey(),
    songId: text("song_id")
      .notNull()
      .references(() => songs.id),
    previousRevisionId: text("previous_revision_id"),
    nextRevisionId: text("next_revision_id"),
    action: text("action").notNull(),
    createdAt: integer("created_at").notNull(),
    reason: text("reason").notNull(),
  },
  (t) => [
    index("publication_history").on(t.songId, t.createdAt),
    check(
      "publication_action",
      sql`${t.action} in ('publish','withdraw','restore')`,
    ),
  ],
);
