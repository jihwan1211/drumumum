import assert from "node:assert/strict";
import test from "node:test";
import type { Hit } from "@drumrumrum/contracts";
import { JSDOM } from "jsdom";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import BeatView from "@/_components/BeatView";
import HelpView from "@/_components/HelpView";
import ScoreView from "@/_components/ScoreView";

test("V4 표현과 32분음표를 같은 마디의 인쇄 및 모바일 오선에만 표시한다", () => {
  const base: Hit = {
    bar: 4,
    step: 12,
    code: "S",
    note: 38,
    velocity: 71,
    articulation: "S",
  };
  const events: Hit[] = [
    { ...base, dynamic: { kind: "crescendo", end: 15 } },
    { ...base, step: 14, articulation: "R", note: 37 },
    { ...base, step: 14.5, ghost: true, velocity: 35 },
    { ...base, step: 15, accent: true, velocity: 121 },
    { ...base, bar: 5, step: 0, dynamic: { kind: "diminuendo", end: 3 } },
    ...[1, 2, 3].map((step) => ({ ...base, bar: 5, step })),
  ];
  const empty = ["", "", "", ""];
  const dense = ["S", "", "", "", "S", "S", "S", ""].join(" ");
  const html = renderToStaticMarkup(
    createElement(ScoreView, {
      events,
      title: "테스트",
      artist: "테스트",
      bpm: 118,
      subtitle: null,
      bars: [empty, empty, empty, ["", "", "", dense], ["S S S S", "", "", ""]],
      barsPerRow: 4,
      rows: [{ part: "첫 줄" }, { part: "둘째 줄" }],
      selection: { mode: "off" },
      playbackPosition: 3.9,
      onSelectBar() {},
    }),
  );
  const doc = new JSDOM(html).window.document;
  for (const mode of [".wide", ".compact"]) {
    const bars = doc.querySelectorAll(mode + " .measure");
    assert.equal(bars.length, 5);
    for (const mark of [
      "crescendo",
      "ghost",
      "rim",
      "accent",
      "subdivision-32",
    ]) {
      assert.equal(doc.querySelectorAll(mode + " ." + mark).length, 1);
      assert.ok(bars[3].querySelector("." + mark));
    }
    assert.ok(bars[3].querySelector(".subdivision-32 rect[y='20']"));
    assert.ok(bars[4].querySelector(".diminuendo"));
    assert.equal(doc.querySelectorAll(mode + " .hand").length, 0);
  }
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("라이드는 맨 윗줄에 덧줄 없는 ×로 그리고 도움말에서 설명한다", () => {
  const cymbal = (value: string) => {
    const html = renderToStaticMarkup(
      createElement(BeatView, { width: 83, start: 17, value }),
    );
    const head = new JSDOM(
      "<svg>" + html + "</svg>",
    ).window.document.querySelector("path[d^='M-4 -4']")?.parentElement;
    return {
      y: head?.getAttribute("transform")?.match(/ ([\d.]+)\)/)?.[1],
      strokes: head?.querySelectorAll("path").length,
    };
  };
  assert.deepEqual(cymbal("D"), { y: "44.5", strokes: 1 });
  assert.deepEqual(cymbal("C"), { y: "31", strokes: 2 });
  assert.match(renderToStaticMarkup(createElement(HelpView)), /라이드/);
});

test("32분음표 뒤 빈칸은 묶어 쓰고 박 앞의 32분쉼표는 세 갈래로 그린다", () => {
  const html = renderToStaticMarkup(
    createElement(BeatView, {
      width: 83,
      start: 17,
      value: ["", "S", "", "", "S", "", "", ""].join(" "),
    }),
  );
  const rests = new JSDOM(
    "<svg>" + html + "</svg>",
  ).window.document.querySelectorAll(".rest");
  assert.deepEqual(
    Array.from(rests, (r) => r.querySelectorAll("circle").length),
    [3, 2],
  );
});
