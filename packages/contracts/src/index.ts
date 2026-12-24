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
  D: 51,
} as const;
// Stored positions count sixteenths. Schema 2 also accepts the halfway point.
export const step = z.number().min(0).max(15.5).multipleOf(0.5);
export const dynamic = z.strictObject({
  kind: z.enum(["crescendo", "diminuendo"]),
  end: step,
});
export const hit = z
  .strictObject({
    bar: z.int().positive(),
    step,
    code: z.enum(["K", "S", "F", "H", "O", "T", "C", "D"]),
    articulation: z.enum(["K", "R", "S", "F", "H", "O", "T", "C", "D"]),
    note: z.int(),
    velocity: z.int().min(1).max(127),
    accent: z.boolean().optional(),
    ghost: z.boolean().optional(),
    dynamic: dynamic.optional(),
  })
  .refine((e) => !(e.ghost && e.accent), "고스트 노트와 악센트가 겹칩니다")
  .refine((e) => !e.dynamic || e.step < e.dynamic.end, "강약선 길이 오류")
  .refine(
    (e) =>
      e.note === gmNotes[e.articulation] &&
      e.code === (e.articulation === "R" ? "S" : e.articulation),
    "악기와 MIDI 정보 불일치",
  );

// A 4/4 song may slip in a bar of one to three beats.
export const shortBar = z.strictObject({
  bar: z.int().positive(),
  beats: z.int().min(1).max(3),
});

function validPhrases(events: Hit[]) {
  const marked = events.filter((e) => e.dynamic);
  if (!marked.length) return true;
  const positions = new Set(events.map((e) => (e.bar - 1) * 16 + e.step));
  const ends = new Map<number, number>();
  marked.sort((a, b) => a.step - b.step);
  for (const { bar, step, dynamic } of marked) {
    if (!dynamic) continue;
    if (step < (ends.get(bar) ?? 0)) return false;
    if (!positions.has((bar - 1) * 16 + dynamic.end)) return false;
    ends.set(bar, dynamic.end);
  }
  return true;
}

export const arrangement = z.strictObject({
  arrangementType: z.literal("solo-kit"),
  difficulty,
  events: z
    .array(hit)
    .min(1)
    .refine(validPhrases, "강약선 중복 또는 끝 타격 누락"),
});
export const score = z
  .strictObject({
    schemaVersion: z.literal([1, 2]),
    songId: z.string().trim().min(1),
    revision: z.int().positive(),
    title: z.string().trim().min(1),
    artist: z.string().trim().min(1),
    bpm: z.number().positive(),
    timeSignature: z.tuple([z.literal(4), z.literal(4)]),
    barCount: z.int().positive(),
    parts: z.array(z.string().trim().min(1)),
    shortBars: z.array(shortBar).min(1).optional(),
    arrangements: z.array(arrangement).length(3),
  })
  .refine(
    (s) =>
      s.schemaVersion === 2 ||
      s.arrangements.every((a) =>
        a.events.every(
          (e) =>
            Number.isInteger(e.step) &&
            e.code !== "D" &&
            e.accent === undefined &&
            e.ghost === undefined &&
            e.dynamic === undefined,
        ),
      ),
    "V3 악보에는 32분음표, 표현 정보, 라이드를 사용할 수 없습니다",
  )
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
  )
  .refine(
    ({ shortBars = [], barCount, schemaVersion }) =>
      (schemaVersion === 2 || !shortBars.length) &&
      shortBars.every(
        ({ bar }, i) => bar <= barCount && bar > (shortBars[i - 1]?.bar ?? 0),
      ),
    "짧은 마디의 버전, 순서 또는 범위 오류",
  )
  .refine(({ shortBars = [], arrangements }) => {
    const steps = new Map(shortBars.map((s) => [s.bar, s.beats * 4]));
    return arrangements.every((a) =>
      a.events.every(
        (e) => (e.dynamic?.end ?? e.step) < (steps.get(e.bar) ?? 16),
      ),
    );
  }, "짧은 마디 길이를 넘는 타격");

export type Hit = z.infer<typeof hit>;
export type ShortBar = z.infer<typeof shortBar>;
export type Score = z.infer<typeof score>;
export type Difficulty = z.infer<typeof difficulty>;
