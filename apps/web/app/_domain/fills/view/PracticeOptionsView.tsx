import { Shuffle } from "lucide-react";
interface Props {
  showHands: boolean;
  random: boolean;
  onToggleHands: () => void;
  onToggleRandom: () => void;
}
export default function PracticeOptionsView({
  showHands,
  random,
  onToggleHands,
  onToggleRandom,
}: Props) {
  return (
    <>
      <button
        type="button"
        className="practice-option"
        aria-pressed={showHands}
        title="필인 손 순서 표시 · R 오른손, L 왼손"
        onClick={onToggleHands}
      >
        <span aria-hidden="true">RL</span>손 순서
      </button>

      <button
        type="button"
        className="practice-option"
        aria-pressed={random}
        title="마지막 마디가 끝나면 필인을 바꿔 처음부터 재생합니다"
        onClick={onToggleRandom}
      >
        <Shuffle aria-hidden="true" />
        랜덤 필인
      </button>
    </>
  );
}
