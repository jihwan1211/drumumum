import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import HelpView from "./_components/HelpView";
import StaffView from "./_components/StaffView";
import ToolbarView from "./_components/ToolbarView";
import { searchTracks } from "./_domain/landing/catalog";
import { useBarLoop } from "./_hooks/useBarLoop";
import { usePlayback } from "./_hooks/usePlayback";
import { formatTime } from "./_utils/formatTime";
import { notesAtStep } from "./_utils/rhythm";

const dom = new JSDOM('<div id="root"></div>');
const document = dom.window.document;
Object.assign(globalThis, {
  window: dom.window,
  document,
  IS_REACT_ACT_ENVIRONMENT: true,
});
const container = document.getElementById("root")!;
const bars = [["K", "K", "K", "K"]];

test("박자별 동시 타격, 빈 스텝과 반복 경계를 계산한다", () => {
  const pattern = [["HK H", "S T F K", "K", "O H"]];
  assert.deepEqual(notesAtStep(pattern, 0), ["H", "K"]);
  assert.deepEqual(notesAtStep(pattern, 1), []);
  assert.deepEqual(notesAtStep(pattern, 6), ["H"]);
  assert.deepEqual(notesAtStep(pattern, 18), ["F"]);
  assert.deepEqual(notesAtStep(pattern, 33), []);
  assert.deepEqual(notesAtStep(pattern, 48), ["H", "K"]);
  assert.equal(formatTime(65.9), "01:05");
});

test("모바일 두 번째 오선에서도 실제 마디 번호를 전달한다", () => {
  const root = createRoot(container);
  const selections: number[] = [];
  act(() =>
    root.render(
      createElement(StaffView, {
        bars,
        row: 1,
        compact: true,
        offset: 2,
        playbackPosition: 6,
        last: true,
        selection: { mode: "off" },
        onSelectBar: (bar) => selections.push(bar),
      }),
    ),
  );
  const button = container.querySelector('[role="button"]')!;
  assert.equal(button.getAttribute("aria-label"), "7마디로 이동");
  assert.ok(button.querySelector(".cursor"));
  for (const key of ["Escape", "Enter", " "])
    button.dispatchEvent(
      new dom.window.KeyboardEvent("keydown", { key, bubbles: true }),
    );
  assert.deepEqual(selections, [6, 6]);
  act(() => root.unmount());
});

test("재생 위치, 일시정지, 반복, 종료 및 오디오 정리", () => {
  let time = 0,
    connections = 0,
    closed = false;
  let frame: FrameRequestCallback | undefined;
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const frequencies: number[] = [];
  const pattern = [
    ...bars,
    ["T", "T", "T", "T"],
    ["F", "F", "F", "F"],
    ...bars,
  ];
  class AudioStub {
    destination = "speaker";
    get currentTime() {
      return time;
    }
    resume() {}
    close() {
      closed = true;
    }
    createGain() {
      return {
        gain: param,
        connect(target: unknown) {
          if (target === "speaker") connections++;
        },
        disconnect() {
          connections--;
        },
      };
    }
    createOscillator() {
      return {
        frequency: {
          ...param,
          exponentialRampToValueAtTime(hz: number) {
            frequencies.push(hz);
          },
        },
        start() {},
        stop() {},
        connect() {},
      };
    }
  }
  Object.assign(globalThis, {
    AudioContext: AudioStub,
    requestAnimationFrame: (callback: FrameRequestCallback) => {
      frame = callback;
      return 1;
    },
    cancelAnimationFrame: () => {
      frame = undefined;
    },
  });
  let rounds = 0;
  let playback!: ReturnType<typeof usePlayback>;
  function Probe() {
    playback = usePlayback(pattern, 120, {
      onRound: () => {
        rounds++;
      },
    });
    return null;
  }
  const root = createRoot(container);
  act(() => root.render(createElement(Probe)));
  assert.equal(playback.playbackPosition, -1);
  act(() => playback.seek(0.25));
  act(() => playback.togglePlayback());
  function advance(seconds: number) {
    time += seconds;
    const tick = frame;
    frame = undefined;
    assert.ok(tick);
    act(() => tick(time * 1000));
  }
  advance(0.54);
  assert.equal(playback.playbackPosition, 0.5);
  act(() => playback.changeBpm(60));
  assert.equal(playback.playbackPosition, 0.5);
  assert.equal(playback.secondsPerBeat, 1);
  advance(1.04);
  assert.ok(Math.abs(playback.playbackPosition - 0.75) < 0.001);
  act(() => playback.changeBpm(120));
  act(() => playback.seek(0.5));
  act(() => playback.togglePlayback());
  assert.equal(frame, undefined);
  assert.equal(connections, 0);
  act(() => playback.cycleRepeat());
  act(() => playback.cycleRepeat());
  act(() => playback.selectBar(0));
  act(() => playback.selectBar(0));
  act(() => playback.seek(0.5));
  act(() => playback.togglePlayback());
  advance(1.54);
  assert.ok(Math.abs(playback.playbackPosition - 0.25) < 0.001);
  act(() => playback.clearLoop());
  act(() => playback.cycleRepeat());
  act(() => playback.cycleRepeat());
  act(() => playback.selectBar(1));
  act(() => playback.selectBar(2));
  frequencies.length = 0;
  act(() => playback.seek(2.75));
  advance(0.5);
  // Last floor tom, then the high tom from the start of the loop, not the next kick.
  assert.deepEqual(frequencies, [96, 160]);
  advance(0.1);
  assert.ok(Math.abs(playback.playbackPosition - 1.03) < 0.001);
  act(() => playback.clearLoop());
  advance(6.1);
  assert.equal(playback.running, false);
  assert.equal(playback.playbackPosition, -1);
  assert.equal(frame, undefined);
  act(() => playback.togglePlayback());
  act(() => playback.toggleLoop(1, 3));
  act(() => playback.resetPlayback());
  assert.equal(playback.running, false);
  assert.equal(playback.playbackPosition, 0);
  assert.equal(playback.selection.mode, "off");
  assert.equal(frame, undefined);
  assert.equal(connections, 0);
  act(() => playback.togglePlayback());
  advance(0.54);
  assert.ok(Math.abs(playback.playbackPosition - 0.25) < 0.001);
  assert.equal(rounds, 0);
  act(() => playback.cycleRepeat());
  act(() => playback.seek(3.75));
  advance(0.64);
  assert.equal(rounds, 1);
  advance(0.2);
  assert.equal(rounds, 1);
  act(() => playback.seek(0));
  advance(0.1);
  assert.equal(rounds, 1);
  act(() => root.unmount());
  assert.equal(connections, 0);
  assert.equal(closed, true);
  assert.equal(frame, undefined);
});

test("도움말은 악보 읽는 법과 범례만 제공한다", () => {
  const root = createRoot(container);
  act(() => root.render(createElement(HelpView)));
  assert.equal(container.querySelector("button")?.textContent, "악보 읽는 법");
  assert.equal(container.querySelectorAll("dialog .legend svg").length, 9);
  assert.doesNotMatch(container.textContent ?? "", /채보 기준/);
  assert.match(container.textContent ?? "", /박자표가 나오면/);
  act(() => root.unmount());
});

test("도구 모음에는 전체 화면과 인쇄만 제공한다", () => {
  const root = createRoot(container);
  const actions: string[] = [];
  act(() =>
    root.render(
      createElement(ToolbarView, {
        levels: [],
        level: 0,
        full: false,
        onSelectLevel: () => {},
        onToggleFullscreen: () => actions.push("전체 화면"),
        onPrint: () => actions.push("인쇄"),
      }),
    ),
  );
  const buttons =
    container.querySelectorAll<HTMLButtonElement>(".tools button");
  buttons.forEach((button) => button.click());
  assert.equal(buttons.length, 2);
  assert.deepEqual(actions, ["전체 화면", "인쇄"]);
  act(() => root.unmount());
});

test("역순 마디 선택과 범위 밖 이동", () => {
  let loop!: ReturnType<typeof useBarLoop>;
  const positions: number[] = [];
  function Probe() {
    loop = useBarLoop((n) => positions.push(n));
    return null;
  }
  const root = createRoot(container);
  act(() => root.render(createElement(Probe)));
  act(() => loop.cycle());
  assert.deepEqual({ ...loop.selection }, { mode: "all" });
  act(() => loop.cycle());
  assert.deepEqual({ ...loop.selection }, { mode: "selecting", anchor: null });
  act(() => loop.cycle());
  assert.deepEqual({ ...loop.selection }, { mode: "off" });
  act(() => loop.cycle());
  act(() => loop.cycle());
  act(() => loop.selectBar(5));
  act(() => loop.selectBar(2));
  assert.deepEqual(loop.range, { start: 2, end: 6 });
  assert.deepEqual(positions, [2]);
  act(() => loop.selectBar(2));
  assert.deepEqual({ ...loop.selection }, { mode: "selecting", anchor: 2 });
  assert.equal(loop.range, null);
  act(() => loop.selectBar(4));
  assert.deepEqual(loop.range, { start: 2, end: 5 });
  act(() => loop.selectBar(7));
  assert.deepEqual({ ...loop.selection }, { mode: "selecting", anchor: 7 });
  act(() => loop.selectBar(5));
  assert.deepEqual(loop.range, { start: 5, end: 8 });
  act(() => loop.seek(5.9));
  assert.equal(loop.selection.mode, "active");
  act(() => loop.toggle(7.5, 8));
  assert.deepEqual(loop.range, { start: 7.5, end: 8 });
  act(() => loop.seek(7.8));
  const count = positions.length;
  act(() => loop.toggle(7.5, 8));
  assert.deepEqual({ ...loop.selection }, { mode: "off" });
  assert.equal(positions.length, count);
  act(() => loop.toggle(5, 8));
  act(() => loop.seek(8));
  assert.equal(loop.range, null);
  act(() => root.unmount());
});

test("셋잇단음표는 한 박을 균등하게 나눈다", () => {
  const pattern = [["S T F", "K", "K", "K"]];
  assert.deepEqual(
    Array.from({ length: 12 }, (_, i) => notesAtStep(pattern, i).join(""))
      .map((hit, i) => (hit ? [i, hit] : null))
      .filter(Boolean),
    [
      [0, "S"],
      [4, "T"],
      [8, "F"],
    ],
  );
});

test("전체 반복 복귀 설정은 구간 종료와 범위 밖 이동에 동일하게 적용된다", () => {
  let loop!: ReturnType<typeof useBarLoop>;
  const root = createRoot(container);
  const Probe = () => {
    loop = useBarLoop(() => {}, true);
    return null;
  };
  act(() => root.render(createElement(Probe)));
  act(() => loop.toggle(1, 2));
  act(() => loop.seek(3));
  assert.deepEqual({ ...loop.selection }, { mode: "all" });
  act(() => loop.toggle(1, 2));
  act(() => loop.toggle(1, 2));
  assert.deepEqual({ ...loop.selection }, { mode: "all" });
  act(() => loop.cycle());
  act(() => loop.cycle());
  assert.deepEqual({ ...loop.selection }, { mode: "off" });
  act(() => root.unmount());
});

test("악보 검색은 공백과 대소문자를 무시하고 난이도와 저장 목록을 적용해요", () => {
  const [song] = searchTracks("day 6", "중급");
  assert.equal(song.artist, "DAY6");
  assert.deepEqual(searchTracks("day6", "초급"), []);
  assert.deepEqual(searchTracks("한 페이지", "전체", [song.title]), [song]);
  assert.deepEqual(searchTracks("day6", "중급", []), []);
});

import ScoreRowView from "./_components/ScoreRowView";
import { loadScore } from "./_domain/scoreViewer/hooks/api/usePublishedScore";
import { toBars } from "./_domain/scoreViewer/utils/toBars";

test("V3의 빈 마디, 16분 엇박, 동시 타격을 재생 그리드에 맞춘다", () => {
  const kick = {
    bar: 2,
    step: 1,
    code: "K",
    articulation: "K",
    note: 36,
    velocity: 90,
  } as const;
  const result = toBars(2, [
    kick,
    { ...kick, code: "S", articulation: "R", note: 37 },
    { ...kick, step: 15 },
  ]);
  assert.deepEqual(result, [
    ["", "", "", ""],
    [" KS  ", "", "", "   K"],
  ]);
  assert.deepEqual(notesAtStep(result, 48), []);
  assert.deepEqual(notesAtStep(result, 51), ["K", "S"]);
  assert.deepEqual(notesAtStep(result, 93), ["K"]);
  assert.throws(() => toBars(1, [kick]));
});

test("짧은 마디는 박 수만큼 그리고 박자가 바뀌는 자리에만 박자표를 적는다", () => {
  const kick = {
    bar: 4,
    step: 4,
    code: "K",
    articulation: "K",
    note: 36,
    velocity: 90,
  } as const;
  const shortBars = [{ bar: 4, beats: 2 }];
  const bars = toBars(6, [kick], shortBars);
  assert.deepEqual(bars[3], ["", "K"]);
  assert.equal(bars[4].length, 4);
  assert.throws(() => toBars(6, [{ ...kick, step: 8 }], shortBars));
  const root = createRoot(container);
  const meters = (i: number) => {
    act(() =>
      root.render(
        createElement(ScoreRowView, {
          part: "A",
          i,
          barsPerRow: 4,
          bars,
          last: false,
          selection: { mode: "off" },
          playbackPosition: 3.75,
          onSelectBar: () => {},
        }),
      ),
    );
    assert.doesNotMatch(container.innerHTML, /NaN|Infinity/);
    return Array.from(
      container.querySelectorAll(".wide .meter"),
      (meter) => meter.textContent,
    );
  };
  assert.deepEqual(meters(0), ["44", "24"]);
  assert.deepEqual(meters(1), ["44"]);
  act(() => root.unmount());
});

test("마지막 2마디에 빈 모바일 오선과 무한 좌표가 없다", () => {
  const root = createRoot(container);
  act(() =>
    root.render(
      createElement(ScoreRowView, {
        part: "A",
        i: 0,
        barsPerRow: 4,
        bars: toBars(2, []),
        last: true,
        selection: { mode: "off" },
        playbackPosition: -1,
        onSelectBar: () => {},
      }),
    ),
  );
  assert.equal(container.querySelectorAll(".compact").length, 1);
  assert.equal(container.querySelectorAll(".wide .whole-rest").length, 2);
  assert.ok(container.querySelector('.compact path[stroke-width="5"]'));
  assert.doesNotMatch(container.innerHTML, /NaN|Infinity/);
  act(() => root.unmount());
});

test("V4는 32분음표가 있는 박만 세분하고 빈칸과 마지막 타격을 보존한다", () => {
  const s = {
    bar: 1,
    step: 14.5,
    code: "S",
    articulation: "S",
    note: 38,
    velocity: 75,
  } as const;
  const [bar] = toBars(1, [s, { ...s, step: 15.5 }, { ...s, step: 4 }]);
  assert.deepEqual(bar.slice(0, 3), ["", "S", ""]);
  assert.deepEqual(bar[3].split(" "), ["", "", "", "", "", "S", "", "S"]);
  assert.throws(() => toBars(1, [{ ...s, step: 1.25 }]));
  assert.throws(() => toBars(2, [{ ...s, step: 16 }]));
});

test("발행 버전 변경 시 상세를 갱신하고 선택한 등급만 재조회한다", async (t) => {
  const responses: Response[] = [];
  const calls: string[] = [];
  const data = {
    songId: "demo",
    title: "Demo",
    artist: "A",
    difficulties: ["beginner", "middle", "advanced"],
    barCount: 1,
    parts: ["A"],
    timeSignature: [4, 4],
    bpm: 98,
    schemaVersion: 1,
  };
  responses.push(
    Response.json({ ...data, revision: 1 }),
    new Response(null, { status: 409 }),
    Response.json({ ...data, revision: 2 }),
    Response.json({
      songId: "demo",
      revision: 2,
      difficulty: "advanced",
      arrangementType: "solo-kit",
      events: [
        {
          bar: 1,
          step: 0,
          code: "K",
          note: 36,
          articulation: "K",
          velocity: 91,
        },
      ],
    }),
  );
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return responses.shift();
  });
  const result = await loadScore(
    "demo",
    "advanced",
    new AbortController().signal,
  );
  assert.equal(result.song.revision, 2);
  assert.equal(result.level, 2);
  assert.deepEqual(calls, [
    "/api/v1/songs/demo",
    "/api/v1/songs/demo/arrangements/advanced?revision=1",
    "/api/v1/songs/demo",
    "/api/v1/songs/demo/arrangements/advanced?revision=2",
  ]);
});
