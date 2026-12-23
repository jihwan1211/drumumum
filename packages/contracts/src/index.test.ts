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
it.each([
  { bar: 0 },
  { step: -1 },
  { step: 16 },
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
