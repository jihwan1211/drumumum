import { BARS_PER_EXERCISE } from "@/_domain/fills/constants";
import type { BarRange } from "@/types";

export function exerciseLoops(row: number, range: BarRange | null) {
  const start = row * BARS_PER_EXERCISE;
  const end = start + BARS_PER_EXERCISE;
  // 두 박짜리 필인은 앞의 리듬 두 박과 함께 마지막 마디 전체를 반복한다.
  const fillStart = end - 1;
  const active = (from: number) => range?.start === from && range.end === end;
  return {
    start,
    fillStart,
    end,
    rowActive: active(start),
    fillActive: active(fillStart),
  };
}
