import { z } from "zod";

export const difficulty = z.enum(["beginner", "middle", "advanced"]);
export const gmNotes = {
  K: 36,
  R: 37,
  S: 38,
  F: 41,
  H: 42,
  O: 46,
  T: 48,
  C: 49,
} as const;
export const hit = z
  .strictObject({
    bar: z.int().positive(),
    step: z.int().min(0).max(15),
    code: z.enum(["K", "S", "F", "H", "O", "T", "C"]),
    articulation: z.enum(["K", "R", "S", "F", "H", "O", "T", "C"]),
    note: z.int(),
    velocity: z.int().min(1).max(127),
  })
  .refine(
    (e) =>
      e.note === gmNotes[e.articulation] &&
      e.code === (e.articulation === "R" ? "S" : e.articulation),
    "악기와 MIDI 정보 불일치",
  );

export const arrangement = z.strictObject({
  arrangementType: z.literal("solo-kit"),
  difficulty,
  events: z.array(hit).min(1),
});
export const score = z
  .strictObject({
    schemaVersion: z.literal(1),
    songId: z.string().trim().min(1),
    revision: z.int().positive(),
    title: z.string().trim().min(1),
    artist: z.string().trim().min(1),
    bpm: z.number().positive(),
    timeSignature: z.tuple([z.literal(4), z.literal(4)]),
    barCount: z.int().positive(),
    parts: z.array(z.string().trim().min(1)),
    arrangements: z.array(arrangement).length(3),
  })
  .refine(
    (s) => s.parts.length === Math.ceil(s.barCount / 4),
    "악보 행 수 불일치",
  )
  .refine(
    (s) => new Set(s.arrangements.map((a) => a.difficulty)).size === 3,
    "난이도 누락 또는 중복",
  )
  .refine(
    (s) =>
      s.arrangements.every((a) => a.events.every((e) => e.bar <= s.barCount)),
    "마디 범위 초과",
  );

export type Hit = z.infer<typeof hit>;
export type Score = z.infer<typeof score>;
export type Difficulty = z.infer<typeof difficulty>;
