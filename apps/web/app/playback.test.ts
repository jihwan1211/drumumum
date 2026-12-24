import assert from "node:assert/strict";
import test from "node:test";
import type { Hit } from "@drumrumrum/contracts";
import { startPlayback } from "@/_utils/audio/startPlayback";

const hit = (step: number, velocity: number): Hit => ({
  bar: 1,
  step,
  code: "S",
  articulation: "S",
  note: 38,
  velocity,
});

// Inspect scheduled gains and attack times without requiring speakers.
function trace(
  options: Partial<Parameters<typeof startPlayback>[1]>,
  seconds: number,
) {
  const notes: { gain: number; time: number }[] = [];
  const filters: { type: string; frequency: { value: number } }[] = [];
  const connect = (destination: unknown) => destination;
  const source = () => ({ connect, start() {}, stop() {} });
  const ctx = {
    sampleRate: 8000,
    currentTime: 0,
    createGain: () => ({
      connect,
      disconnect() {},
      gain: {
        setValueAtTime: (gain: number, time: number) =>
          notes.push({ gain, time }),
        exponentialRampToValueAtTime() {},
      },
    }),
    createOscillator: () => ({
      ...source(),
      frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
    }),
    createBufferSource: source,
    createBuffer: () => ({ getChannelData: () => new Float32Array(0) }),
    createBiquadFilter: () => {
      const filter = { type: "", frequency: { value: 0 }, connect };
      filters.push(filter);
      return filter;
    },
  };
  const { requestAnimationFrame, cancelAnimationFrame } = globalThis;
  let tick: FrameRequestCallback | undefined;
  globalThis.requestAnimationFrame = (fn) => {
    tick = fn;
    return 1;
  };
  globalThis.cancelAnimationFrame = () => {
    tick = undefined;
  };
  try {
    const stop = startPlayback(ctx as unknown as AudioContext, {
      getBars: () => [["K", "", "", ""]],
      secondsPerBeat: 0.5,
      startBar: 0,
      loop: null,
      metronome: false,
      onPosition() {},
      onEnd() {},
      ...options,
    });
    while (ctx.currentTime < seconds && tick) {
      ctx.currentTime += 0.02;
      tick(ctx.currentTime * 1000);
    }
    stop();
  } finally {
    globalThis.requestAnimationFrame = requestAnimationFrame;
    globalThis.cancelAnimationFrame = cancelAnimationFrame;
  }
  const times = notes.map(({ time }) =>
    Math.round((time - notes[0].time) * 1_000_000),
  );
  return { gains: notes.map(({ gain }) => gain), times, filters };
}

test("공개 악보의 32분음표, 동시 타격, 림과 강약을 보존한다", () => {
  const events: Hit[] = [
    { ...hit(0, 40), ghost: true },
    { ...hit(0, 127), code: "K", note: 36, articulation: "K" },
    { ...hit(0.5, 80), note: 37, articulation: "R" },
    { ...hit(1, 127), accent: true },
  ];
  const { gains, times, filters } = trace({ events }, 2.1);
  assert.deepEqual(times, [0, 0, 62_500, 125_000]);
  assert.deepEqual(
    filters.map((filter) => filter.type),
    ["highpass", "bandpass", "highpass"],
  );
  assert.ok(gains[0] < gains[2] && gains[2] < gains[3]);
  assert.equal(gains[1], 0.78);
  assert.deepEqual(
    gains,
    trace(
      {
        events: events.map(({ accent, ghost, ...event }) => event),
      },
      2.1,
    ).gains,
  );
});

test("라이드는 하이햇과 크래시 사이의 음량으로 한 번만 울린다", () => {
  const cymbal = (code: "H" | "D" | "C", note: number): Hit => ({
    ...hit(0, 100),
    code,
    articulation: code,
    note,
  });
  const gain = (event: Hit) => {
    const { gains } = trace({ events: [event] }, 0.5);
    assert.equal(gains.length, 1);
    return gains[0];
  };
  const ride = gain(cymbal("D", 51));
  assert.ok(gain(cymbal("H", 42)) < ride && ride < gain(cymbal("C", 49)));
});

test("둘째 마디만 반복해도 마지막 32분음표와 첫 타의 간격을 유지한다", () => {
  const events = [
    hit(0, 64),
    ...[hit(0, 80), hit(15.5, 100)].map((e) => ({ ...e, bar: 2 })),
  ];
  const { times, gains } = trace(
    {
      events,
      getBars: () => [
        ["", "", "", ""],
        ["", "", "", ""],
      ],
      startBar: 1,
      loop: { start: 1, end: 2 },
    },
    2.1,
  );
  assert.deepEqual(times, [0, 1_937_500, 2_000_000]);
  assert.equal(gains[0], gains[2]);
  assert.ok(gains[1] > gains[0]);
});

test("짧은 마디 다음 마디는 바로 이어서 울리고 위치도 그 마디로 넘어간다", () => {
  const kick = {
    ...hit(0, 100),
    code: "K",
    articulation: "K",
    note: 36,
  } as const;
  const positions: number[] = [];
  const { times } = trace(
    {
      events: [1, 2, 3].map((bar) => ({ ...kick, bar })),
      getBars: () => [
        ["K", "", "", ""],
        ["K", ""],
        ["K", "", "", ""],
      ],
      onPosition: (position) => positions.push(position),
    },
    5.1,
  );
  assert.deepEqual(times, [0, 2_000_000, 3_000_000]);
  assert.ok(positions.some((p) => Math.abs(p - 1.5) < 0.02));
  assert.ok(positions.every((p, i) => !i || p >= positions[i - 1]));
  const { times: looped } = trace(
    {
      events: [{ ...kick, bar: 2 }],
      getBars: () => [
        ["", "", "", ""],
        ["K", ""],
        ["", "", "", ""],
      ],
      startBar: 1,
      loop: { start: 1, end: 2 },
    },
    2.5,
  );
  assert.deepEqual(looped, [0, 1_000_000, 2_000_000]);
});

test("속도 변경 시 박자와 메트로놈은 함께 늘어나고 메트로놈 세기는 일정하다", () => {
  const options = { events: [hit(0, 40), hit(0.5, 120)], metronome: true };
  const fast = trace(options, 2.1);
  const slow = trace({ ...options, secondsPerBeat: 1 }, 4.1);
  assert.deepEqual(fast.times, [0, 0, 62_500, 500_000, 1_000_000, 1_500_000]);
  assert.deepEqual(
    slow.times,
    fast.times.map((t) => 2 * t),
  );
  assert.deepEqual(slow.gains, fast.gains);
  assert.equal(fast.gains.filter((g) => g === 0.2).length, 4);
});

test("기존 연습용 마디의 셋잇단과 쉼표도 유지한다", () => {
  const { times } = trace(
    {
      getBars: () => [["K T F", "", "K  S ", ""]],
    },
    2.1,
  );
  assert.deepEqual(times, [0, 166_667, 333_333, 1_000_000, 1_250_000]);
});
