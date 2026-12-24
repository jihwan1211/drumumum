import type { grooves } from "@/_domain/fills/grooves";

type Pattern = readonly [
  rhythm: keyof typeof grooves,
  title: string,
  beats: string,
];
export interface LevelPatterns {
  name: string;
  patterns: readonly Pattern[];
}
export const fillPatterns: readonly LevelPatterns[] = [
  {
    name: "Lv.1",
    patterns: [
      ["basic", "스네어로 마무리", "S SS"],
      ["quarter", "8분음표로 이동", "SS TT"],
      ["doubleOne", "탐 내려가기", "TT FF"],
      ["doubleThree", "스네어로 박자 잡기", "S SS S SS"],
      ["basic", "탐 내려가기", "S TT S FF"],
      ["quarter", "8분음표 이동", "SS SS TT FF"],
      ["doubleOne", "두 박씩 이동 A", "S SS T TT"],
      ["doubleOne", "두 박씩 이동 B", "S SS F FF"],
      ["doubleThree", "스네어와 탐 교대 A", "SS T SS F"],
      ["doubleThree", "스네어와 탐 교대 B", "SS TT SS FF"],
      ["basic", "8분음표 이어 치기 A", "SS TT SS TT"],
      ["basic", "8분음표 이어 치기 B", "SS TT FF FF"],
    ],
  },
  {
    name: "Lv.2",
    patterns: [
      ["doubleOne", "스네어 속도 전환", "SS SSSS"],
      ["pickup", "두 음씩 내려가기", "SSTT SSFF"],
      ["fourFloor", "16분음표 탐 이동", "TTTT FFFF"],
      ["basic", "스네어 속도 전환", "SS SSSS SS SSSS"],
      ["openHat", "두 음씩 이동", "SS SSTT SS TTFF"],
      ["doubleThree", "16분음표 이어 치기", "SSSS SSSS TTTT FFFF"],
      ["pickup", "스네어와 탐 대화 A", "SS SSSS TT TTTT"],
      ["pickup", "스네어와 탐 대화 B", "SS SSSS FF FFFF"],
      ["fourFloor", "네 음씩 이동 A", "SSSS TT SSSS FF"],
      ["fourFloor", "네 음씩 이동 B", "SS TTTT SS FFFF"],
      ["openHat", "16분음표 왕복 A", "SSSS TTTT SSSS FFFF"],
      ["openHat", "16분음표 왕복 B", "SSSS SSTT TTFF FFFF"],
    ],
  },
  {
    name: "Lv.3",
    patterns: [
      ["sync", "손과 킥 교대", "SSKK TTFK"],
      ["triplet", "셋잇단 탐 이동", "SSS TTF"],
      ["offkick", "킥으로 연결", "STKS TFKK"],
      ["sixteenth", "손과 킥 교대", "SSKK TTKK SSKK FFKK"],
      ["triplet", "셋잇단 탐 이동", "SSS TTT SSS FFF"],
      ["sync", "킥 위치 바꾸기", "SSKT KSSK TTKS KFFF"],
      ["triplet", "셋잇단 손발 연결 A", "SSK TTK SSK FFK"],
      ["triplet", "셋잇단 손발 연결 B", "STK SFK TFK FFK"],
      ["openHat", "8분음표 탐 교대", "SS TT SS FF"],
      ["openHat", "셋잇단 킥 마무리", "SSS TTT SSS FFK"],
      ["offkick", "킥으로 이어 주기 A", "SSKT TSKK SSKT TFKK"],
      ["offkick", "킥으로 이어 주기 B", "SSKK TTKK SSFT FFKK"],
    ],
  },
  {
    name: "Lv.4",
    patterns: [
      ["ghost", "고스트 노트 강약", "SGGT GGSF"],
      ["tripletGhost", "셋잇단 손발 교대", "SGK TGF"],
      ["funk", "킥 더블과 탐 이동", "STKK FGSK"],
      ["sync", "고스트 노트 강약", "SGGS TGGS FGGS TGGF"],
      ["funk", "세 음씩 묶기", "STKS TKST KSTK STKF"],
      ["sixteenth", "킥 더블과 탐 이동", "STKK SFTK KSTK FFKK"],
      ["ghost", "강세 위치 이동 A", "SGGT GGSG GTGG SGGT"],
      ["ghost", "강세 위치 이동 B", "TGGS GGFG GSGG TGGS"],
      ["tripletGhost", "셋잇단 강약 전환 A", "SGK GTK SGK GFK"],
      ["tripletGhost", "셋잇단 강약 전환 B", "GSK TGK GSK FGK"],
      ["funk", "고스트 노트와 더블 킥 A", "SGTK KSGT FGKK SGGF"],
      ["funk", "고스트 노트와 더블 킥 B", "TGTK KFGS SGKK TTFF"],
    ],
  },
];
