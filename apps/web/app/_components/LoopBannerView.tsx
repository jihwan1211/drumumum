import { X } from "lucide-react";
import type { LoopSelection } from "../types";

interface Props {
  selection: Exclude<LoopSelection, { mode: "off" | "all" }>;
  onClearLoop: () => void;
}
export default function LoopBannerView({ selection, onClearLoop }: Props) {
  if (selection.mode === "active") {
    return (
      <button type="button" className="loop-banner" onClick={onClearLoop}>
        <X aria-hidden="true" /> 반복 종료
      </button>
    );
  }
  return (
    <div className="loop-banner" role="status">
      {selection.anchor === null
        ? "악보에서 시작 마디를 선택하세요"
        : `${selection.anchor + 1}마디 선택 · 끝 마디를 선택하세요`}
    </div>
  );
}
