import type { LoopSelection } from "../types";

interface Props {
  selection: Exclude<LoopSelection, { mode: "off" }>;
}
export default function LoopBannerView({ selection }: Props) {
  let message: string;
  if (selection.mode === "active") {
    const { start, end } = selection.range;
    message =
      start + 1 === end ? `${end}마디 반복` : `${start + 1}–${end}마디 반복`;
  } else if (selection.anchor === null) {
    message = "악보에서 시작 마디를 선택하세요";
  } else {
    message = `${selection.anchor + 1}마디 선택 · 끝 마디를 선택하세요`;
  }
  return (
    <div className="loop-banner" role="status">
      {message}
    </div>
  );
}
