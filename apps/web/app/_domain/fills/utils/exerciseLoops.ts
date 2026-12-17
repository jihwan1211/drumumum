import { BARS_PER_ROW } from "../../../constants";
import type { BarRange } from "../../../types";

export function exerciseLoops(
  row: number,
  length: number,
  range: BarRange | null,
) {
  const start = row * BARS_PER_ROW;
  const end = start + BARS_PER_ROW;
  // 두 박짜리 필인은 앞의 리듬 두 박과 함께 마지막 마디 전체를 반복한다.
  const fillStart = end - Math.max(1, length);
  const active = (from: number) => range?.start === from && range.end === end;
  return {
    start,
    fillStart,
    end,
    rowActive: active(start),
    fillActive: active(fillStart),
  };
}
