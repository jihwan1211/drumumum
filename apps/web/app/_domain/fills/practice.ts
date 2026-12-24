import { fillPatterns } from "@/_domain/fills/patterns";
import type { Practice } from "@/_domain/fills/types";
import { buildLevel } from "@/_domain/fills/utils/buildLevel";
export const practice: Practice = {
  title: "필인 연습",
  artist: "한 마디는 기본 리듬, 다음 마디는 2박 또는 4박 필인을 연주해요.",
  bpm: 70,
  levels: fillPatterns.map(buildLevel),
};
