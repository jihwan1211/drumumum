import { Minus, Plus, RotateCcw } from "lucide-react";
import { useState } from "react";
import { roundBpm } from "../_utils/roundBpm";

const MIN_BPM = 30;
const MAX_BPM = 300;

interface Props {
  bpm: number;
  originalBpm: number;
  onChangeBpm: (bpm: number) => void;
}

export default function TempoView({ bpm, originalBpm, onChangeBpm }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = roundBpm(bpm);
  const commit = (value: number) => {
    setDraft(null);
    // Leaving the field untouched must not replace the exact tempo.
    if (value !== shown && value >= MIN_BPM && value <= MAX_BPM)
      onChangeBpm(value);
  };
  return (
    <div className="tempo" role="group" aria-label="연습 템포">
      <button
        title="1 BPM 낮추기"
        disabled={bpm <= MIN_BPM}
        onClick={() => onChangeBpm(Math.max(MIN_BPM, bpm - 1))}
      >
        <Minus />
      </button>
      <label>
        <input
          type="number"
          aria-label="연습 BPM"
          title={`${MIN_BPM}~${MAX_BPM} BPM`}
          inputMode="decimal"
          min={MIN_BPM}
          max={MAX_BPM}
          step="any"
          value={draft ?? shown}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(roundBpm(e.currentTarget.valueAsNumber))}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              e.currentTarget.value = String(shown);
              e.currentTarget.blur();
            }
            if (e.key === "ArrowUp" || e.key === "ArrowDown") {
              e.preventDefault();
              const value = e.currentTarget.valueAsNumber;
              commit(
                (draft !== null && Number.isFinite(value) ? value : bpm) +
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
        onClick={() => onChangeBpm(Math.min(MAX_BPM, bpm + 1))}
      >
        <Plus />
      </button>
      <button
        title={`원곡 템포로 복원 (${roundBpm(originalBpm)} BPM)`}
        disabled={shown === roundBpm(originalBpm)}
        onClick={() => onChangeBpm(originalBpm)}
      >
        <RotateCcw />
      </button>
    </div>
  );
}
