import { expect, it } from "vitest";
import { convertV3, convertV4 } from "./index";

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

function expressiveFixture() {
  const slots = ["", "S", "K", "", "", "", "", "S"].join(" ");
  return fixture().map((base) => ({
    ...base,
    levels: [0, 1].map(() => ({ bars: [[slots, "", "", ""]] })),
    dynamics: [{ bar: 1, start: 0.5, end: 3.5, kind: "crescendo" }],
    events: [
      {
        ...base.events[1],
        code: "S",
        articulation: "S",
        note: 38,
        step: 0.5,
        timeSec: 0.5625,
        gridSec: 0.5625,
        velocity: 38,
        ghost: true,
        accent: false,
        sourceTimeSec: 0.55,
        reason: "internal",
      },
      base.events[0],
      {
        ...base.events[1],
        code: "S",
        articulation: "S",
        note: 38,
        step: 3.5,
        timeSec: 0.9375,
        gridSec: 0.9375,
        velocity: 116,
        accent: true,
      },
    ],
  }));
}

it("V4의 32분음표 및 구절 표현을 공개 타격으로 변환한다", () => {
  const result = convertV4("sample", 7, expressiveFixture());
  expect(result.schemaVersion).toBe(2);
  expect(result.arrangements[0].events).toEqual([
    {
      bar: 1,
      step: 0.5,
      code: "S",
      articulation: "S",
      note: 38,
      velocity: 38,
      ghost: true,
      dynamic: { kind: "crescendo", end: 3.5 },
    },
    { bar: 1, step: 1, code: "K", articulation: "K", note: 36, velocity: 80 },
    {
      bar: 1,
      step: 3.5,
      code: "S",
      articulation: "S",
      note: 38,
      velocity: 116,
      accent: true,
    },
  ]);
});

it("짧은 마디 다음 마디의 시작 시간을 앞당기고 그 길이를 공개 악보에 남긴다", () => {
  const files = expressiveFixture().map((file) => {
    const [ghost, kick, accent] = file.events;
    const empty = ["", "", "", ""];
    return {
      ...file,
      durationSec: 5,
      barStartSec: [0.5, 1.5, 3.5],
      shortBars: [{ bar: 1, beats: 2 }],
      levels: file.levels.map(({ bars }) => ({
        bars: [bars[0], [" K  ", "", "", ""], empty],
      })),
      events: [
        ghost,
        kick,
        accent,
        { ...kick, bar: 2, timeSec: 1.625, gridSec: 1.625 },
      ],
    };
  });
  const result = convertV4("sample", 1, files);
  expect(result.shortBars).toEqual([{ bar: 1, beats: 2 }]);
  expect(result.arrangements[0].events.at(-1)).toMatchObject({
    bar: 2,
    step: 1,
  });
  const steady = files.map(({ shortBars, ...file }) => file);
  expect(() => convertV4("sample", 1, steady)).toThrow("2마디 시작 시간");
});

it("세대가 섞인 세트 또는 다른 변환기로의 조용한 다운그레이드를 거부한다", () => {
  expect(() => convertV3("sample", 1, expressiveFixture())).toThrow();
  const mixed = [fixture()[0], ...expressiveFixture().slice(1)];
  expect(() => convertV4("sample", 2, mixed)).toThrow();
});

const badV4: [
  string,
  (file: ReturnType<typeof expressiveFixture>[number]) => void,
][] = [
  [
    "잘못된 32분음표 위치",
    (file) => {
      file.events[0].step = 0.25;
    },
  ],
  [
    "32분음표 시간축 오차",
    (file) => {
      file.events[0].timeSec = 0.625;
    },
  ],
  [
    "보기의 32분음표 누락",
    (file) => {
      file.levels[1].bars[0][0] = " K  ";
    },
  ],
  [
    "강약선 시작 타격 누락",
    (file) => {
      file.dynamics[0].start = 0;
    },
  ],
  [
    "강약선 종료 타격 누락",
    (file) => {
      file.dynamics[0].end = 3;
    },
  ],
  [
    "강약선 반전",
    (file) => {
      file.dynamics[0].start = 3.5;
      file.dynamics[0].end = 1;
    },
  ],
  [
    "강약선 시작점 중복",
    (file) => {
      file.dynamics.push(file.dynamics[0]);
    },
  ],
  [
    "강약선 중첩",
    (file) => {
      file.dynamics.push({ ...file.dynamics[0], start: 1 });
    },
  ],
];
it.each(badV4)("V4 %s 거부", (_, modify) => {
  const files = expressiveFixture();
  modify(files[0]);
  expect(() => convertV4("sample", 2, files)).toThrow();
});
