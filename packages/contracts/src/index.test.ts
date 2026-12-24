import { expect, it } from "vitest";
import { hit, score } from "./index";

const sideStick = {
  code: "S",
  articulation: "R",
  note: 37,
  step: 15,
  bar: 1,
  velocity: 127,
};
it("사이드스틱의 스네어 표기와 MIDI 번호를 구분한다", () => {
  expect(hit.parse(sideStick)).toEqual(sideStick);
  expect(hit.safeParse({ ...sideStick, note: 38 }).success).toBe(false);
});
it("라이드는 V4 악보에만 쓰고 크래시와 다른 MIDI 번호를 가진다", () => {
  const ride = { ...sideStick, code: "D", articulation: "D", note: 51 };
  expect(hit.parse(ride)).toEqual(ride);
  expect(hit.safeParse({ ...ride, note: 49 }).success).toBe(false);
  expect(hit.safeParse({ ...ride, code: "C" }).success).toBe(false);
  const data = {
    schemaVersion: 2,
    songId: "test",
    revision: 1,
    title: "Test",
    artist: "A",
    timeSignature: [4, 4],
    bpm: 120,
    barCount: 1,
    parts: ["A"],
    arrangements: ["beginner", "middle", "advanced"].map((difficulty) => ({
      arrangementType: "solo-kit",
      difficulty,
      events: [ride],
    })),
  };
  expect(score.safeParse(data).success).toBe(true);
  expect(score.safeParse({ ...data, schemaVersion: 1 }).success).toBe(false);
});
it("4/4 곡의 짧은 마디는 순서대로 적고 그 길이를 넘는 타격을 거부한다", () => {
  const kick = { bar: 2, step: 7.5, code: "K", articulation: "K", note: 36 };
  const data = (shortBars: unknown, event = {}, schemaVersion = 2) => ({
    schemaVersion,
    songId: "test",
    revision: 1,
    title: "Test",
    artist: "A",
    timeSignature: [4, 4],
    bpm: 120,
    barCount: 3,
    parts: ["A"],
    shortBars,
    arrangements: ["beginner", "middle", "advanced"].map((difficulty) => ({
      arrangementType: "solo-kit",
      difficulty,
      events: [{ ...kick, velocity: 80, ...event }],
    })),
  });
  const half = { bar: 2, beats: 2 };
  const valid = (...args: Parameters<typeof data>) =>
    score.safeParse(data(...args)).success;
  expect(valid([half])).toBe(true);
  expect(valid(undefined)).toBe(true);
  expect(valid([half], { step: 8 })).toBe(false);
  expect(valid([half], { bar: 3, step: 8 })).toBe(true);
  expect(valid([half, { bar: 1, beats: 1 }])).toBe(false);
  expect(valid([half, half])).toBe(false);
  expect(valid([{ bar: 4, beats: 2 }])).toBe(false);
  expect(valid([{ bar: 2, beats: 4 }])).toBe(false);
  expect(valid([])).toBe(false);
  expect(valid([half], { step: 4 }, 1)).toBe(false);
});
it.each([
  { bar: 0 },
  { step: -1 },
  { step: 0.25 },
  { step: 15.75 },
  { step: 16 },
  { accent: true, ghost: true },
  { dynamic: { kind: "crescendo", end: 15 } },
  { dynamic: { kind: "crescendo", end: 16 } },
  { dynamic: { kind: "diminuendo", end: 15.5, limb: "L" } },
  { velocity: 0 },
  { velocity: 128 },
  { limb: "R" },
  { timeSec: 0 },
])("잘못된 공개 타격은 거부한다 %j", (bad) => {
  expect(hit.safeParse({ ...sideStick, ...bad }).success).toBe(false);
});
it("내부 필드, 등급 중복 및 곡 범위 밖 이벤트를 거부한다", () => {
  const data = {
    schemaVersion: 1,
    songId: "test",
    revision: 1,
    title: "Test",
    artist: "A",
    timeSignature: [4, 4],
    bpm: 120,
    barCount: 1,
    parts: ["A"],
    arrangements: ["beginner", "middle", "advanced"].map((difficulty) => ({
      arrangementType: "solo-kit",
      difficulty,
      events: [sideStick],
    })),
  };
  expect(score.parse(data)).toEqual(data);
  const expressive = {
    ...data,
    arrangements: data.arrangements.map((a) => ({
      ...a,
      events: [
        { ...sideStick, dynamic: { kind: "diminuendo", end: 15.5 } },
        { ...sideStick, step: 15.5, velocity: 39, ghost: true },
      ],
    })),
  };
  expect(score.safeParse(expressive).success).toBe(false);
  expect(score.safeParse({ ...expressive, schemaVersion: 2 }).success).toBe(
    true,
  );
  expect(score.safeParse({ ...data, schemaVersion: 3 }).success).toBe(false);
  expect(score.safeParse({ ...data, audioOffsetSec: 0 }).success).toBe(false);
  expect(
    score.safeParse({
      ...data,
      arrangements: Array(3).fill(data.arrangements[0]),
    }).success,
  ).toBe(false);
  expect(
    score.safeParse({
      ...data,
      arrangements: data.arrangements.map((a) => ({
        ...a,
        events: [{ ...sideStick, bar: 2 }],
      })),
    }).success,
  ).toBe(false);
});
