import assert from "node:assert/strict";
import test from "node:test";
import { practice } from "./practice";
import type { Exercise } from "./types";
import { shuffleFills } from "./utils/shuffleFills";
import { exerciseLoops } from "./utils/exerciseLoops";
import { fillHands } from "./utils/fillHands";

test("필인 길이에 따라 마지막 한두 마디와 한 줄 반복을 구분한다", () => {
  for (const [length, fillStart] of [
    [0.5, 7],
    [1, 7],
    [2, 6],
  ]) {
    const range = { start: fillStart, end: 8 };
    assert.deepEqual(exerciseLoops(1, length, range), {
      start: 4,
      fillStart,
      end: 8,
      rowActive: false,
      fillActive: true,
    });
    const whole = exerciseLoops(1, length, { start: 4, end: 8 });
    assert.equal(whole.rowActive, true);
    assert.equal(whole.fillActive, false);
    assert.equal(exerciseLoops(0, length, range).fillActive, false);
  }
});

test("필인 단계마다 2박, 한 마디, 두 마디 연습을 각각 세 줄 제공한다", () => {
  assert.deepEqual(
    practice.levels.map((l) => l.name),
    ["Lv.1", "Lv.2", "Lv.3", "Lv.4"],
  );
  for (const [i, { bars, exercises }] of practice.levels.entries()) {
    assert.deepEqual(
      exercises.map((item) => item.length),
      [0.5, 0.5, 0.5, 1, 1, 1, 2, 2, 2],
    );
    assert.equal(bars.length, 36);
    const grooves = bars
      .filter((_, index) => index % 4 === 0)
      .map((bar) => bar.join("|"));
    assert.ok(new Set(grooves).size >= 4);
    for (const [row, exercise] of exercises.entries()) {
      const start = row * 4;
      for (let offset = 1; offset < 4 - Math.ceil(exercise.length); offset++) {
        assert.deepEqual(bars[start + offset], bars[start]);
      }
    }
    for (const n of [3, 7, 11]) {
      assert.deepEqual(bars[n].slice(0, 2), bars[n - 1].slice(0, 2));
      assert.ok(bars[n].slice(2).every((beat) => !/[HO]/.test(beat)));
    }
    for (const bar of bars) {
      assert.equal(bar.length, 4);
      for (const beat of bar) {
        assert.match(beat, /^[HOSGTFK]+( [HOSGTFK]+){0,3}$/);
        for (const hit of beat.split(" ")) {
          assert.equal(new Set(hit).size, hit.length);
          assert.ok(hit.replace("K", "").length <= 2);
          assert.doesNotMatch(hit, /H.*O|O.*H|S.*G|G.*S/);
        }
        if (i === 0) assert.ok(beat.split(" ").length <= 2);
      }
    }
  }
  assert.ok(
    practice.levels[1].bars.some((bar) =>
      bar.every((beat) => beat.split(" ").length === 4),
    ),
  );
});

test("랜덤 회차마다 전 줄의 필인만 같은 길이의 다른 패턴으로 교체한다", () => {
  for (const level of practice.levels.keys()) {
    let song = practice;
    for (const seed of [0, 0.99, 0.35]) {
      const next = shuffleFills(song, level, () => seed);
      const before = song.levels[level];
      const after = next.levels[level];
      for (const [row, item] of before.exercises.entries()) {
        const updated: Exercise = after.exercises[row];
        assert.equal(updated.rhythm, item.rhythm);
        assert.equal(updated.length, item.length);
        assert.notEqual(updated.title, item.title);
        const beats = (bars: string[][]) =>
          bars.slice(row * 4, row * 4 + 4).flat();
        const cut = 16 - item.length * 4;
        assert.deepEqual(
          beats(before.bars).slice(0, cut),
          beats(after.bars).slice(0, cut),
        );
        assert.notDeepEqual(
          beats(before.bars).slice(cut),
          beats(after.bars).slice(cut),
        );
      }
      song = next;
    }
  }
});

test("일반 박은 R로 시작하고 연속 셋잇단음표만 마디를 넘어 교대한다", () => {
  const groove = ["HK H", "HS H", "HK H", "HS H"];
  const hands = fillHands(
    [
      groove,
      groove,
      groove,
      ["HK H", "HS H", "S", "S S"],
      groove,
      groove,
      ["S", "S S T T", "F", "S T F"],
      ["T G S", "S K T K", "K T F K", "S S"],
    ],
    [
      { rhythm: "기본", title: "반 마디", length: 0.5 },
      { rhythm: "기본", title: "두 마디", length: 2 },
    ],
  );
  assert.deepEqual(hands.slice(0, 3).flat(2), []);
  assert.deepEqual(hands[3], [[], [], ["R"], ["R", "L"]]);
  assert.deepEqual(
    hands[6].map((beat) => beat.join("")),
    ["R", "RLRL", "R", "RLR"],
  );
  assert.deepEqual(hands[7], [
    ["L", "R", "L"],
    ["R", null, "L", null],
    [null, "R", "L", null],
    ["R", "L"],
  ]);
});
