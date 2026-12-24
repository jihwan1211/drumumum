import { z } from "zod";
import { arrangement, difficulty, score } from "./index";
export const id = z.string().regex(/^[a-zA-Z0-9_-]{1,96}$/);
export const listQuery = z.strictObject({
  q: z.string().trim().max(100).optional(),
  difficulty: difficulty.optional(),
  cursor: id.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export const songParams = z.strictObject({ id });
export const gradeParams = songParams.extend({ difficulty });
export const gradeQuery = z.strictObject({
  revision: z.coerce.number().int().positive(),
});
const summary = z.strictObject({
  songId: id,
  title: z.string(),
  artist: z.string(),
  bpm: z.number().positive(),
  difficulties: z.array(difficulty),
});
export const catalog = z.strictObject({
  items: z.array(summary),
  nextCursor: id.nullable(),
});
export const detail = summary.extend({
  revision: score.shape.revision,
  barCount: score.shape.barCount,
  timeSignature: score.shape.timeSignature,
  parts: score.shape.parts,
  shortBars: score.shape.shortBars,
  schemaVersion: score.shape.schemaVersion,
});
export const gradeResponse = arrangement.extend({
  songId: id,
  revision: score.shape.revision,
});
export const apiError = z.strictObject({
  error: z.enum([
    "INVALID_INPUT",
    "NOT_FOUND",
    "METHOD_NOT_ALLOWED",
    "REVISION_CHANGED",
    "INTERNAL_ERROR",
  ]),
});
export type ListQuery = z.output<typeof listQuery>;
export type SongDetail = z.output<typeof detail>;
export type GradeResponse = z.output<typeof gradeResponse>;
export const normalizeSearch = (text: string) =>
  text.normalize("NFC").toLowerCase().replace(/\s+/gu, "");
