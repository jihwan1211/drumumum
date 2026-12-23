import { expect, it } from "vitest";
import { convertV3 } from "./index";

function fixture() {
  return ["고급", "초급", "중급"].map((difficulty) => ({
    title: "Sample",
    artist: "A",
    difficulty,
    arrangementType: "1인 드럼 세트",
    model: "internal",
    bpm: 120,
    timeSignature: [4, 4],
    parts: ["A"],
    barStartSec: [0.5],
    durationSec: 2.5,
    audioOffsetSec: 0.5,
    levels: [
      { bars: [[" K  ", "", "", ""]] },
      { bars: [[" HK  ", "", "", ""]] },
    ],
    events: [
      {
        bar: 1,
        step: 1,
        code: "K",
        articulation: "K",
        note: 36,
        velocity: 80,
        limb: "RF",
        timeSec: 0.625,
        gridSec: 0.625,
      },
      {
        bar: 1,
        step: 1,
        code: "H",
        articulation: "H",
        note: 42,
        velocity: 75,
        limb: "R",
        timeSec: 0.625,
        gridSec: 0.625,
      },
    ],
  }));
}
it("난이도를 정렬하고 쉼표와 동시 타격을 보존하며 내부 정보는 제외한다", () => {
  const result = convertV3("sample", 1, fixture());
  expect(result.arrangements.map((a) => a.difficulty)).toEqual([
    "beginner",
    "middle",
    "advanced",
  ]);
  expect(result.arrangements[0].events).toEqual([
    { bar: 1, step: 1, code: "K", articulation: "K", note: 36, velocity: 80 },
    { bar: 1, step: 1, code: "H", articulation: "H", note: 42, velocity: 75 },
  ]);
  expect(result).not.toHaveProperty("model");
  expect(result).not.toHaveProperty("audioOffsetSec");
});
const invalid: [string, (files: ReturnType<typeof fixture>) => void][] = [
  ["난이도 누락", (f) => f.pop()],
  [
    "난이도 중복",
    (f) => {
      f[0].difficulty = "초급";
    },
  ],
  [
    "잘못된 킥 배정",
    (f) => {
      f[1].events[0].limb = "R";
    },
  ],
  [
    "오른손 충돌",
    (f) =>
      f[0].events.push({
        ...f[0].events[1],
        code: "S",
        articulation: "S",
        note: 38,
      }),
  ],
  ["오른발 중복", (f) => f[0].events.push(f[0].events[0])],
  [
    "곡 혼입",
    (f) => {
      f[2].title = "other";
    },
  ],
  [
    "시간축 불일치",
    (f) => {
      f[1].barStartSec[0] = 1;
    },
  ],
  [
    "단일 타격 시간 불일치",
    (f) => {
      f[1].events[0].timeSec = 1;
    },
  ],
  [
    "잘못된 칸",
    (f) => {
      f[1].events[0].step = 16;
    },
  ],
  [
    "같은 개수의 타격 위치 변조",
    (f) => {
      f[1].levels[1].bars[0][0] = "HK   ";
    },
  ],
  [
    "킥 보기 누락",
    (f) => {
      f[1].levels[0].bars[0][0] = "";
    },
  ],
  [
    "박자 불일치",
    (f) => {
      f[2].timeSignature = [3, 4];
    },
  ],
];
it.each(invalid)("%s 거부", (_, modify) => {
  const files = fixture();
  modify(files);
  expect(() => convertV3("sample", 1, files)).toThrow();
});
