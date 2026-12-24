import { Pause, Play, Repeat, RepeatOff, SkipBack, Timer } from "lucide-react";
import LoopBannerView from "@/_components/LoopBannerView";
import TempoView from "@/_components/TempoView";
import { formatTime } from "@/_utils/formatTime";
import type { LoopSelection } from "@/types";

const repeatModes = {
  off: {
    label: "반복 안 함",
    next: "전체 반복",
    icon: <RepeatOff aria-hidden="true" />,
  },
  all: {
    label: "전체 반복",
    next: "구간 반복",
    icon: <Repeat aria-hidden="true" />,
  },
  section: {
    label: "구간 반복",
    next: "반복 안 함",
    icon: (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M3 7V4h18l-3-3M21 17v3H3l3 3M3 16l3-8h1l3 8M4 13.5h5M14 8v8h4a2 2 0 0 0 0-4h-4 3.5a2 2 0 0 0 0-4Z" />
      </svg>
    ),
  },
};
interface Props {
  position: number;
  total: number;
  elapsedSeconds: number;
  totalSeconds: number;
  running: boolean;
  bpm: number;
  originalBpm: number;
  selection: LoopSelection;
  metronome: boolean;
  onSeek: (position: number) => void;
  onTogglePlayback: () => void;
  onChangeBpm: (bpm: number) => void;
  onCycleRepeat: () => void;
  onClearLoop: () => void;
  onToggleMetronome: () => void;
}
export default function PlaybackControlsView({
  position,
  total,
  elapsedSeconds,
  totalSeconds,
  running,
  bpm,
  originalBpm,
  selection,
  metronome,
  onSeek,
  onTogglePlayback,
  onChangeBpm,
  onCycleRepeat,
  onClearLoop,
  onToggleMetronome,
}: Props) {
  const section = selection.mode === "active" || selection.mode === "selecting";
  const repeat = repeatModes[section ? "section" : selection.mode];
  const range = selection.mode === "active" ? selection.range : null;
  return (
    <aside>
      {section && (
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
      <span className="elapsed">{formatTime(elapsedSeconds)}</span>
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
      <span className="total">{formatTime(totalSeconds)}</span>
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
        type="button"
        className="repeat-mode"
        data-mode={selection.mode}
        aria-label={repeat.label}
        title={`${repeat.label} · 누르면 ${repeat.next}`}
        aria-pressed={selection.mode !== "off"}
        onClick={onCycleRepeat}
      >
        {repeat.icon}
      </button>
    </aside>
  );
}
