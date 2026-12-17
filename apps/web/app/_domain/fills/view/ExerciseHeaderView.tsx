interface Props {
  part: string;
  fillLength: number;
  rowActive: boolean;
  fillActive: boolean;
  onLoopRow: () => void;
  onLoopFill: () => void;
}
export default function ExerciseHeaderView({
  part,
  fillLength,
  rowActive,
  fillActive,
  onLoopRow,
  onLoopFill,
}: Props) {
  return (
    <div className="exercise">
      <span className="part">
        {fillLength === 0.5 ? "리듬 2박 + 필인 2박" : `${fillLength}마디`} ·{" "}
        {part}
      </span>
      <button type="button" aria-pressed={rowActive} onClick={onLoopRow}>
        한 줄 반복
      </button>
      <button type="button" aria-pressed={fillActive} onClick={onLoopFill}>
        {fillLength === 0.5 ? "마지막 마디 반복" : "필인만 반복"}
      </button>
    </div>
  );
}
