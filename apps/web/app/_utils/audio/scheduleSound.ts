import type { DrumCode } from "../../types";

type Sound = DrumCode | "R" | "M";
const MAX_VELOCITY = 127;
const VELOCITY_EXPONENT = 1.35;
const lengths: Partial<Record<Sound, number>> = {
  R: 0.065,
  H: 0.055,
  O: 0.24,
  C: 0.65,
  D: 0.4,
  K: 0.23,
  T: 0.19,
  F: 0.28,
  M: 0.045,
};
const levels: Partial<Record<Sound, number>> = {
  K: 0.78,
  G: 0.07,
  H: 0.14,
  D: 0.25,
  T: 0.48,
  F: 0.48,
  M: 0.2,
};

export function scheduleSound(
  ctx: AudioContext,
  out: GainNode,
  c: Sound,
  t: number,
  velocity = MAX_VELOCITY,
) {
  const length = lengths[c] || 0.13;
  const gain = ctx.createGain();
  // The arranger already encodes accents, ghost notes and hairpins in velocity.
  const scale = (velocity / MAX_VELOCITY) ** VELOCITY_EXPONENT;
  gain.gain.setValueAtTime((levels[c] ?? 0.32) * scale, t);
  gain.gain.exponentialRampToValueAtTime(0.0001 * scale, t + length);
  gain.connect(out);
  if (c === "K" || c === "T" || c === "F" || c === "M") {
    const osc = ctx.createOscillator();
    const hz = { K: 48, T: 160, F: 96, M: 1100 }[c];
    osc.frequency.setValueAtTime(hz * (c === "M" ? 1 : 2.5), t);
    osc.frequency.exponentialRampToValueAtTime(hz, t + 0.045);
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + length);
  } else {
    const src = ctx.createBufferSource();
    src.buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * length),
      ctx.sampleRate,
    );
    const data = src.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const filter = ctx.createBiquadFilter();
    if (c === "R") {
      filter.type = "bandpass";
      filter.frequency.value = 1800;
    } else {
      filter.type = "highpass";
      filter.frequency.value = "SG".includes(c) ? 800 : 6200;
    }
    src.connect(filter).connect(gain);
    src.start(t);
    if (c === "D") {
      // Two clashing tones make the stick ping that the other cymbals lack.
      const ping = ctx.createGain();
      ping.gain.value = 0.1;
      ping.connect(gain);
      for (const hz of [2960, 4370]) {
        const osc = ctx.createOscillator();
        osc.type = "square";
        osc.frequency.setValueAtTime(hz, t);
        osc.connect(ping);
        osc.start(t);
        osc.stop(t + length);
      }
    }
  }
}
