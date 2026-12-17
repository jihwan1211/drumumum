import { Minus, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";

const MIN_BPM = 30;
const MAX_BPM = 300;

interface Props {
  bpm: number;
  originalBpm: number;
  onChangeBpm: (bpm: number) => void;
}

export default function TempoView({ bpm, originalBpm, onChangeBpm }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (value: number) => {
    setDraft(null);
    if (Number.isInteger(value) && value >= MIN_BPM && value <= MAX_BPM)
      onChangeBpm(value);
  };
  return (
    <div className="tempo" role="group" aria-label="연습 템포">
      <button
        title="1 BPM 낮추기"
        disabled={bpm <= MIN_BPM}
        onClick={() => onChangeBpm(bpm - 1)}
      >
        <Minus />
      </button>
      <label>
        <input
          type="number"
          aria-label="연습 BPM"
          title={`${MIN_BPM}~${MAX_BPM} BPM`}
          inputMode="numeric"
          min={MIN_BPM}
          max={MAX_BPM}
          step={1}
          value={draft ?? bpm}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.currentTarget.valueAsNumber)}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              e.currentTarget.value = String(bpm);
              e.currentTarget.blur();
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const value = e.currentTarget.valueAsNumber;
              commit(
                (Number.isFinite(value) ? value : bpm) +
                  (e.key === "ArrowUp" ? 1 : -1),
              );
            }
          }}
        />
        BPM
      </label>
      <button
        title="1 BPM 높이기"
        disabled={bpm >= MAX_BPM}
        onClick={() => onChangeBpm(bpm + 1)}
      >
        <Plus />
      </button>
      <button
        title={`원곡 템포로 복원 (${originalBpm} BPM)`}
        disabled={bpm === originalBpm}
        onClick={() => onChangeBpm(originalBpm)}
      >
        <RotateCcw />
      </button>
    </div>
  );
}
