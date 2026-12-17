import { BARS_PER_ROW } from "../../constants";
import type { Practice } from "./types";

const grooves = {
  basic: ["8비트", "HK H", "HS H", "HK H", "HS H"],
  quarter: ["4비트", "HK", "HS", "HK", "HS"],
  doubleOne: ["1박 더블 킥", "HK HK", "HS H", "HK H", "HS H"],
  doubleThree: ["3박 더블 킥", "HK H", "HS H", "HK HK", "HS H"],
  pickup: ["2박 뒤 킥", "HK H", "HS HK", "HK H", "HS H"],
  fourFloor: ["포 온 더 플로어", "HK H", "HSK H", "HK H", "HSK H"],
  openHat: ["오픈 하이햇", "HK H", "HS O", "HK HK", "HS H"],
  sync: ["16분 엇박 킥", "HK H H K", "HS H", "H HK", "HS H"],
  triplet: ["셋잇단 리듬", "HK H H", "HS H H", "HK H HK", "HS H H"],
  offkick: ["엇박 킥", "HK H", "HS HK", "H HK", "HS O"],
  sixteenth: ["16비트", "HK H H H", "HS H H H", "HK H HK H", "HS H H H"],
  ghost: ["고스트 노트", "HK G H G", "HS H", "HK G HK G", "HS H"],
  tripletGhost: ["셋잇단 고스트", "HK G H", "HS H K", "H G HK", "HS G H"],
  funk: ["펑크", "HK G H K", "HS G O K", "H K HK G", "HS H"],
} as const;
// Each group is one beat. Each letter in a group is a separate hit.
function exercise(
  rhythm: keyof typeof grooves,
  title: string,
  ...patterns: [string] | [string, string]
) {
  const [label, ...groove] = grooves[rhythm];
  const fill = patterns.map((bar) =>
    bar.split(" ").map((beat) => Array.from(beat).join(" ")),
  );
  const halfBar = fill.length === 1 && fill[0].length === 2;
  if (halfBar) fill[0] = [...groove.slice(0, 2), ...fill[0]];
  return {
    rhythm: label,
    title,
    length: halfBar ? 0.5 : fill.length,
    bars: [
      ...Array<string[]>(BARS_PER_ROW - fill.length).fill(groove),
      ...fill,
    ],
  };
}
function level(name: string, exercises: ReturnType<typeof exercise>[]) {
  return {
    name,
    bars: exercises.flatMap((item) => item.bars),
    exercises: exercises.map(({ rhythm, title, length }) => ({
      rhythm,
      title,
      length,
    })),
  };
}
export const practice: Practice = {
  title: "필인 연습",
  artist: "첫 세 줄은 마지막 마디의 3·4박에만 필인을 넣어요.",
  bpm: 70,
  levels: [
    level("Lv.1", [
      exercise("basic", "스네어로 마무리", "S SS"),
      exercise("quarter", "8분음표로 이동", "SS TT"),
      exercise("doubleOne", "탐 내려가기", "TT FF"),
      exercise("doubleThree", "스네어로 박자 잡기", "S SS S SS"),
      exercise("basic", "탐 내려가기", "S TT S FF"),
      exercise("quarter", "8분음표 이동", "SS SS TT FF"),
      exercise("doubleOne", "두 박씩 이동", "S SS T TT", "S SS F FF"),
      exercise("doubleThree", "스네어와 탐 교대", "SS T SS F", "SS TT SS FF"),
      exercise("basic", "8분음표 이어 치기", "SS TT SS TT", "SS SS TT FF"),
    ]),
    level("Lv.2", [
      exercise("doubleOne", "스네어 속도 전환", "SS SSSS"),
      exercise("pickup", "두 음씩 내려가기", "SSTT SSFF"),
      exercise("fourFloor", "16분음표 탐 이동", "TTTT FFFF"),
      exercise("basic", "스네어 속도 전환", "SS SSSS SS SSSS"),
      exercise("openHat", "두 음씩 이동", "SS SSTT SS TTFF"),
      exercise("doubleThree", "16분음표 이어 치기", "SSSS SSSS TTTT FFFF"),
      exercise(
        "pickup",
        "스네어와 탐 대화",
        "SS SSSS TT TTTT",
        "SS SSSS FF FFFF",
      ),
      exercise(
        "fourFloor",
        "네 음씩 이동",
        "SSSS TT SSSS FF",
        "SS TTTT SS FFFF",
      ),
      exercise(
        "openHat",
        "16분음표 왕복",
        "SSSS TTTT SSSS FFFF",
        "SSSS SSTT TTFF FFFF",
      ),
    ]),
    level("Lv.3", [
      exercise("sync", "손과 킥 교대", "SSKK TTFK"),
      exercise("triplet", "셋잇단 탐 이동", "SSS TTF"),
      exercise("offkick", "킥으로 연결", "STKS TFKK"),
      exercise("sixteenth", "손과 킥 교대", "SSKK TTKK SSKK FFKK"),
      exercise("triplet", "셋잇단 탐 이동", "SSS TTT SSS FFF"),
      exercise("sync", "킥 위치 바꾸기", "SSKT KSSK TTKS KFFF"),
      exercise(
        "triplet",
        "셋잇단 손발 연결",
        "SSK TTK SSK FFK",
        "STK SFK TFK FFK",
      ),
      exercise(
        "openHat",
        "두 개에서 세 개로",
        "SS TT SS FF",
        "SSS TTT SSS FFK",
      ),
      exercise(
        "offkick",
        "킥으로 이어 주기",
        "SSKT TSKK SSKT TFKK",
        "SSKK TTKK SSFT FFKK",
      ),
    ]),
    level("Lv.4", [
      exercise("ghost", "고스트 노트 강약", "SGGT GGSF"),
      exercise("tripletGhost", "셋잇단 손발 교대", "SGK TGF"),
      exercise("funk", "킥 더블과 탐 이동", "STKK FGSK"),
      exercise("sync", "고스트 노트 강약", "SGGS TGGS FGGS TGGF"),
      exercise("funk", "세 음씩 묶기", "STKS TKST KSTK STKF"),
      exercise("sixteenth", "킥 더블과 탐 이동", "STKK SFTK KSTK FFKK"),
      exercise(
        "ghost",
        "강세 위치 이동",
        "SGGT GGSG GTGG SGGT",
        "TGGS GGFG GSGG TGGS",
      ),
      exercise(
        "tripletGhost",
        "셋잇단 강약 전환",
        "SGK GTK SGK GFK",
        "GSK TGK GSK FGK",
      ),
      exercise(
        "funk",
        "고스트 노트와 더블 킥",
        "SGTK KSGT FGKK SGGF",
        "TGTK KFGS SGKK TTFF",
      ),
    ]),
  ],
};
