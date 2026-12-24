"use client";
import { BookOpen, X } from "lucide-react";
import { useRef } from "react";
import { drumCode } from "../_utils/drumCode";
import { STAFF_LINE_YS } from "../constants";
import type { DrumCode } from "../types";
import HeadView from "./HeadView";

const names: Record<DrumCode, string> = {
  H: "닫힌 하이햇",
  O: "열린 하이햇",
  C: "크래시",
  D: "라이드",
  S: "스네어",
  G: "고스트 노트",
  T: "하이 탐",
  F: "플로어 탐",
  K: "킥",
};

export default function HelpView() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="guide"
        onClick={() => dialog.current?.showModal()}
      >
        <BookOpen />
        악보 읽는 법
      </button>

      <dialog aria-labelledby="help-title" ref={dialog}>
        <h2 id="help-title">
          악보 읽는 법
          <button
            type="button"
            aria-label="닫기"
            title="닫기"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </h2>
        <p>
          왼쪽부터 한 마디에 네 박씩 읽어요. 중간에 2/4 같은 박자표가 나오면 그
          마디부터 위 숫자만큼 박을 세요. 세로로 겹친 음은 동시에 연주해요.
          마디를 누르면 재생 위치가 이동해요.
        </p>
        <div className="legend">
          {Object.entries(names).map(([code, title]) => (
            <div key={code}>
              <svg viewBox="0 0 46 90" aria-hidden="true">
                {STAFF_LINE_YS.map((y) => (
                  <path key={y} d={`M0 ${y}H46`} stroke="currentColor" />
                ))}
                <HeadView code={drumCode(code)} x={23} />
              </svg>
              {title}
            </div>
          ))}
        </div>
        <p>
          마름모는 림, 괄호는 여리게 치는 고스트 노트예요. 짧은 &gt;는
          악센트예요. 오선 아래 긴 쐐기가 벌어지면 점점 세게, 좁아지면 점점
          여리게 연주해요.
        </p>
      </dialog>
    </>
  );
}
