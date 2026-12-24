import { createHash, randomUUID } from "node:crypto";
import type { D1Database } from "@cloudflare/workers-types";
import { type Score, score } from "@drumrumrum/contracts";
import { id, normalizeSearch } from "@drumrumrum/contracts/api";

const digest = (s: string) => createHash("sha256").update(s).digest("hex");
function checksum(song: Score, a: Score["arrangements"][number]) {
  const {
    songId,
    revision,
    title,
    artist,
    bpm,
    parts,
    barCount,
    shortBars,
    timeSignature,
    schemaVersion,
  } = song;
  return digest(
    JSON.stringify({
      songId,
      revision,
      title,
      artist,
      bpm,
      parts,
      barCount,
      shortBars,
      timeSignature,
      schemaVersion,
      a,
    }),
  );
}
export async function register(db: D1Database, input: Score) {
  const song = score.parse(input);
  id.parse(song.songId);
  const {
    songId,
    title,
    artist,
    revision,
    bpm,
    parts,
    barCount,
    shortBars,
    schemaVersion,
  } = song;
  const key = randomUUID();
  const existing = await db
    .prepare("SELECT title,artist FROM songs WHERE id=?")
    .bind(songId)
    .first();
  if (existing && (existing.title !== title || existing.artist !== artist))
    throw Error("기존 곡 정보와 다릅니다");
  const statements = [
    db
      .prepare(
        "INSERT INTO songs(id,title,artist,search_key) VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING",
      )
      .bind(songId, title, artist, normalizeSearch(`${title} ${artist}`)),
    db
      .prepare(
        "INSERT INTO song_revisions(id,song_id,revision,schema_version,bpm,time_signature,bar_count,parts,short_bars,engine_version,created_at) VALUES(?,?,?,?,?,'4/4',?,?,?,?,?)",
      )
      .bind(
        key,
        songId,
        revision,
        schemaVersion,
        bpm,
        barCount,
        JSON.stringify(parts),
        shortBars ? JSON.stringify(shortBars) : null,
        schemaVersion === 2 ? "v4" : "v3",
        Date.now(),
      ),
    ...song.arrangements.map((a) =>
      db
        .prepare(
          "INSERT INTO arrangements(id,revision_id,arrangement_type,difficulty,events_json,checksum) VALUES(?,?,?,?,?,?)",
        )
        .bind(
          randomUUID(),
          key,
          a.arrangementType,
          a.difficulty,
          JSON.stringify(a.events),
          checksum(song, a),
        ),
    ),
  ];
  await db.batch(statements);
  await verify(db, songId, revision);
}
async function verify(db: D1Database, songId: string, revision: number) {
  const row = await db
    .prepare(
      `SELECT s.title,s.artist,r.id,r.bpm,r.schema_version,r.bar_count,r.parts,r.short_bars FROM song_revisions r JOIN songs s ON s.id=r.song_id WHERE s.id=? AND r.revision=?`,
    )
    .bind(songId, revision)
    .first();
  if (!row) throw Error("등록된 버전이 없습니다");
  const { results } = await db
    .prepare(
      "SELECT arrangement_type,difficulty,events_json,checksum FROM arrangements WHERE revision_id=?",
    )
    .bind(row.id)
    .all();
  const song = score.parse({
    songId,
    revision,
    title: row.title,
    artist: row.artist,
    bpm: row.bpm,
    schemaVersion: row.schema_version,
    timeSignature: [4, 4],
    barCount: row.bar_count,
    parts: JSON.parse(String(row.parts)),
    ...(row.short_bars !== null && {
      shortBars: JSON.parse(String(row.short_bars)),
    }),
    arrangements: results.map((a) => ({
      difficulty: a.difficulty,
      arrangementType: a.arrangement_type,
      events: JSON.parse(String(a.events_json)),
    })),
  });
  if (
    song.arrangements.some((a, i) => checksum(song, a) !== results[i].checksum)
  )
    throw Error("저장된 악보 체크섬 불일치");
  return String(row.id);
}
export async function publish(
  db: D1Database,
  songId: string,
  action: "publish" | "withdraw" | "restore",
  target: number | null,
  expected: number | null,
  reason: string,
) {
  id.parse(songId);
  if (
    !reason.trim() ||
    target === expected ||
    (action === "withdraw") !== (target === null)
  )
    throw Error("잘못된 발행 요청");
  const next = target === null ? null : await verify(db, songId, target);
  if (
    action === "restore" &&
    !(await db
      .prepare(
        "SELECT 1 FROM publication_log WHERE song_id=? AND next_revision_id=?",
      )
      .bind(songId, next)
      .first())
  )
    throw Error("발행 이력이 없습니다");
  const current = await db
    .prepare(
      "SELECT s.published_revision_id AS pointer,r.revision FROM songs s LEFT JOIN song_revisions r ON s.published_revision_id=r.id WHERE s.id=?",
    )
    .bind(songId)
    .first();
  if (!current || current.revision !== expected)
    throw Error("현재 공개 버전 불일치");
  const now = Date.now();
  // Both statements see the same expected pointer inside one D1 transaction.
  const [, updated] = await db.batch([
    db
      .prepare(`INSERT INTO publication_log(song_id,previous_revision_id,next_revision_id,action,created_at,reason)
 SELECT id,published_revision_id,?,?,?,? FROM songs WHERE id=? AND published_revision_id IS ?`)
      .bind(next, action, now, reason, songId, current.pointer),
    db
      .prepare(
        "UPDATE songs SET published_revision_id=?,published_at=? WHERE id=? AND published_revision_id IS ?",
      )
      .bind(next, next ? now : null, songId, current.pointer),
  ]);
  if (updated.meta.changes !== 1) throw Error("동시 발행 충돌");
}
