import {
  type Difficulty,
  difficulty,
  type Hit,
  hit,
  type Score,
  score,
} from "@drumrumrum/contracts";
import { z } from "zod";

const grades = { 초급: "beginner", 중급: "middle", 고급: "advanced" } as const;
const view = z.object({ bars: z.array(z.array(z.string()).length(4)) });
const input = z.object({
  title: z.string(),
  artist: z.string(),
  bpm: z.number().positive(),
  timeSignature: score.shape.timeSignature,
  parts: z.array(z.string()),
  arrangementType: z.literal("1인 드럼 세트"),
  difficulty: z
    .enum(["초급", "중급", "고급"])
    .transform((name) => grades[name]),
  audioOffsetSec: z.number(),
  durationSec: z.number().positive(),
  barStartSec: z.array(z.number()).min(1),
  levels: z.tuple([view, view]),
  events: z
    .array(
      z.object({
        ...hit.shape,
        limb: z.enum(["R", "L", "RF"]),
        timeSec: z.number(),
        gridSec: z.number(),
      }),
    )
    .min(1),
});
type Source = z.infer<typeof input>;
// Input seconds are rounded to six decimal places in the Python exporter.
const close = (a: number, b: number) => Math.abs(a - b) <= 0.000002;

function validateGrid(song: Source) {
  const count = song.barStartSec.length;
  if (song.levels.some((v) => v.bars.length !== count))
    throw Error("보기별 마디 수 불일치");
  for (const [i, t] of song.barStartSec.entries()) {
    if (
      !close(t, song.audioOffsetSec + (i * 240) / song.bpm) ||
      t >= song.durationSec
    )
      throw Error(`${i + 1}마디 시작 시간 불일치`);
  }
  const occupied = new Set<string>();
  const grid = Array.from({ length: count * 16 }, () => new Set<string>());
  const events: Hit[] = [];
  for (const { limb, timeSec, gridSec, ...event } of song.events) {
    const { bar, step, code } = event;
    const pos = (bar - 1) * 16 + step;
    const slot = grid[pos];
    const where = `${bar}마디 ${step}칸`;
    if (!slot) throw Error(`${where} 마디 범위 초과`);
    const expected = song.audioOffsetSec + (pos * 15) / song.bpm;
    if (
      !close(timeSec, expected) ||
      !close(gridSec, expected) ||
      timeSec > song.durationSec
    )
      throw Error(`${where} 타격 시간 불일치`);
    const key = `${pos}/${limb}`;
    if ((code === "K") !== (limb === "RF") || occupied.has(key))
      throw Error(`${where} 손발 배정 충돌`);
    occupied.add(key);
    if (
      slot.has(code) ||
      (code === "H" && slot.has("O")) ||
      (code === "O" && slot.has("H"))
    )
      throw Error(`${where} 악기 중복`);
    slot.add(code);
    events.push(event);
  }
  // Preserve leading, trailing and consecutive empty tokens as rests.
  for (const [index, level] of song.levels.entries()) {
    for (const [bar, beats] of level.bars.entries()) {
      for (const [beat, value] of beats.entries()) {
        const tokens = value.split(" ");
        if (![1, 2, 4].includes(tokens.length))
          throw Error("지원하지 않는 박 분할");
        for (let i = 0; i < 4; i++) {
          const step = beat * 4 + i;
          const expected = [...grid[bar * 16 + step]]
            .filter((c) => index === 1 || c === "K" || c === "S")
            .sort()
            .join("");
          const actual = tokens[(i * tokens.length) / 4] ?? "";
          if ([...actual].sort().join("") !== expected)
            throw Error(`${bar + 1}마디 ${step}칸 보기 ${index} 타격 불일치`);
        }
      }
    }
  }
  return events;
}

export function convertV3(
  songId: string,
  revision: number,
  files: unknown[],
): Score {
  const sources = z.array(input).length(3).parse(files);
  const first = sources[0];
  const byGrade = new Map<Difficulty, Source>();
  for (const source of sources) {
    if (byGrade.has(source.difficulty)) throw Error("난이도 중복");
    if (
      source.title !== first.title ||
      source.artist !== first.artist ||
      JSON.stringify(source.parts) !== JSON.stringify(first.parts)
    )
      throw Error("곡 정보 불일치");
    if (
      source.bpm !== first.bpm ||
      !close(source.durationSec, first.durationSec) ||
      !close(source.audioOffsetSec, first.audioOffsetSec) ||
      source.barStartSec.length !== first.barStartSec.length ||
      source.barStartSec.some((t, i) => !close(t, first.barStartSec[i]))
    )
      throw Error("난이도별 시간축 불일치");
    byGrade.set(source.difficulty, source);
  }
  const { title, artist, bpm, timeSignature, parts } = first;
  return score.parse({
    schemaVersion: 1,
    songId,
    revision,
    title,
    artist,
    bpm,
    timeSignature,
    parts,
    barCount: first.barStartSec.length,
    arrangements: difficulty.options.map((grade) => {
      const source = byGrade.get(grade);
      if (!source) throw Error("난이도 누락");
      return {
        arrangementType: "solo-kit",
        difficulty: grade,
        events: validateGrid(source),
      };
    }),
  });
}
