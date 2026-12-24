/** Detected tempos can be long fractions. Show one decimal, play the exact value. */
export function roundBpm(bpm: number) {
  return Math.round(bpm * 10) / 10;
}
