import { Pause, Play, Repeat, SkipBack, Timer } from "lucide-react";
import type { LoopSelection } from "../types";
import { formatTime } from "../_utils/formatTime";
import LoopBannerView from "./LoopBannerView";
import TempoView from "./TempoView";

interface Props {
  position: number;
  total: number;
  secondsPerBar: number;
  running: boolean;
  bpm: number;
  originalBpm: number;
  selection: LoopSelection;
  metronome: boolean;
  onSeek: (position: number) => void;
  onTogglePlayback: () => void;
  onChangeBpm: (bpm: number) => void;
  onBeginLoop: () => void;
  onClearLoop: () => void;
  onToggleMetronome: () => void;
}
export default function PlaybackControlsView({
  position,
  total,
  secondsPerBar,
  running,
  bpm,
  originalBpm,
  selection,
  metronome,
  onSeek,
  onTogglePlayback,
  onChangeBpm,
  onBeginLoop,
  onClearLoop,
  onToggleMetronome,
}: Props) {
  const enabled = selection.mode !== "off";
  const range = selection.mode === "active" ? selection.range : null;
  return (
    <aside>
      {selection.mode !== "off" && (
        <LoopBannerView selection={selection} onClearLoop={onClearLoop} />
      )}
      <button
        title={range ? "반복 구간 처음으로" : "처음으로"}
        onClick={() => onSeek(range?.start ?? 0)}
      >
        <SkipBack size={17} fill="currentColor" />
      </button>
      <button
        className="play"
        title={running ? "일시정지" : "재생"}
        onClick={onTogglePlayback}
      >
        {running ? <Pause fill="white" /> : <Play fill="white" />}
      </button>
      <span className="elapsed">{formatTime(position * secondsPerBar)}</span>
      <input
        aria-label="재생 위치"
        type="range"
        min="0"
        max={total - 0.001}
        step=".001"
        value={position}
        onChange={(e) => onSeek(+e.target.value)}
        style={{ ["--progress" as string]: (position / total) * 100 + "%" }}
      />
      <span className="total">{formatTime(total * secondsPerBar)}</span>
      <TempoView
        bpm={bpm}
        originalBpm={originalBpm}
        onChangeBpm={onChangeBpm}
      />
      <button
        title="메트로놈"
        aria-pressed={metronome}
        onClick={onToggleMetronome}
      >
        <Timer />
      </button>
      <button
        aria-label="구간 반복"
        title={enabled ? "구간 반복 해제" : "구간 반복"}
        aria-pressed={enabled}
        onClick={enabled ? onClearLoop : onBeginLoop}
      >
        <Repeat />
      </button>
    </aside>
  );
}
