import assert from "node:assert/strict";
import test from "node:test";
import { practice } from "@/_domain/fills/practice";
import type { Exercise } from "@/_domain/fills/types";
import { buildLevel } from "@/_domain/fills/utils/buildLevel";
import { exerciseLoops } from "@/_domain/fills/utils/exerciseLoops";
import { fillHands } from "@/_domain/fills/utils/fillHands";
import { shuffleFills } from "@/_domain/fills/utils/shuffleFills";

test("한 줄 반복은 두 마디, 필인 반복은 둘째 마디만 선택한다", () => {
  const range = { start: 3, end: 4 };
  assert.deepEqual(exerciseLoops(1, range), {
    start: 2,
    end: 4,
    fillStart: 3,
    rowActive: false,
    fillActive: true,
  });
  const whole = exerciseLoops(1, { start: 2, end: 4 });
  assert.equal(whole.rowActive, true);
  assert.equal(whole.fillActive, false);
  assert.equal(exerciseLoops(0, range).fillActive, false);
});
test("레벨마다 리듬 한 마디와 필인 한 마디로 구성된 12줄을 제공한다", () => {
  assert.deepEqual(
    practice.levels.map((l) => l.name),
    ["Lv.1", "Lv.2", "Lv.3", "Lv.4"],
  );
  for (const [i, { bars, exercises }] of practice.levels.entries()) {
    assert.deepEqual(
      exercises.map((item) => item.length),
      [0.5, 0.5, 0.5, ...Array(9).fill(1)],
    );
    assert.equal(bars.length, 24);
    const grooves = bars
      .filter((_, index) => index % 2 === 0)
      .map((bar) => bar.join("|"));
    assert.ok(new Set(grooves).size >= 4);
    for (const [row, exercise] of exercises.entries()) {
      const groove = bars[row * 2],
        fill = bars[row * 2 + 1];
      assert.ok(groove.some((beat) => beat.includes("H")));
      const start = exercise.length === 0.5 ? 2 : 0;
      assert.deepEqual(fill.slice(0, start), groove.slice(0, start));
      assert.ok(fill.slice(start).every((beat) => !/[HO]/.test(beat)));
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
      assert.deepEqual(
        after.exercises.map((item) => item.title).sort(),
        before.exercises.map((item) => item.title).sort(),
      );
      for (const [row, item] of before.exercises.entries()) {
        const updated: Exercise = after.exercises[row];
        assert.equal(updated.rhythm, item.rhythm);
        assert.equal(updated.length, item.length);
        assert.notEqual(updated.title, item.title);
        const beats = (bars: string[][]) =>
          bars.slice(row * 2, row * 2 + 2).flat();
        const cut = 8 - item.length * 4;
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

test("일반 박은 R로 시작하고 연속 셋잇단음표만 박을 넘어 교대한다", () => {
  const groove = ["HK H", "HS H", "HK H", "HS H"];
  const hands = fillHands(
    [
      groove,
      ["HK H", "HS H", "S", "S S"],
      groove,
      ["S T F", "T G S", "K T F K", "S S"],
    ],
    [
      { rhythm: "기본", title: "반 마디", length: 0.5 },
      { rhythm: "기본", title: "한 마디", length: 1 },
    ],
  );
  assert.deepEqual(hands.slice(0, 1).flat(2), []);
  assert.deepEqual(hands[1], [[], [], ["R"], ["R", "L"]]);
  assert.deepEqual(hands[3], [
    ["R", "L", "R"],
    ["L", "R", "L"],
    [null, "R", "L", null],
    ["R", "L"],
  ]);
});

test("필인 순서는 원래 순서의 순환 이동에 한정되지 않는다", () => {
  const previous = practice.levels[0].exercises
    .slice(3)
    .map((item) => item.title);
  const next = shuffleFills(practice, 0, () => 0.5)
    .levels[0].exercises.slice(3)
    .map((item) => item.title);
  for (let offset = 0; offset < previous.length; offset++) {
    assert.notDeepEqual(
      next,
      previous.slice(offset).concat(previous.slice(0, offset)),
    );
  }
});
test("두 박 또는 네 박이 아닌 필인 데이터는 악보 생성 단계에서 거부한다", () => {
  assert.throws(
    () => buildLevel({ name: "Lv.1", patterns: [["basic", "오류", "S T F"]] }),
    /필인 길이 오류/,
  );
});
