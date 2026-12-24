import { useEffect, useRef, useState } from "react";
import { coverPosition } from "@/_domain/landing/catalog";
import type { Track } from "@/_domain/landing/types";
import { useAudioPlayback } from "@/_hooks/useAudioPlayback";
import { roundBpm } from "@/_utils/roundBpm";
import { BEATS_PER_BAR } from "@/constants";

const emptyBar = [Array<string>(BEATS_PER_BAR).fill("")];
export default function MetronomeView({
  track,
  onClose,
}: {
  track: Track | null;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [running, setRunning] = useState(false);
  const [bpm, setBpm] = useState<number>(track?.bpm ?? 100);
  const [beat, setBeat] = useState(-1);
  const resume = useAudioPlayback({
    bars: emptyBar,
    running,
    secondsPerBeat: 60 / bpm,
    metronome: true,
    position: running ? Math.max(beat, 0) / BEATS_PER_BAR : 0,
    seekVersion: 0,
    selection: { mode: "all" },
    onPosition: (position) => setBeat(Math.floor(position * BEATS_PER_BAR)),
    onEnd: () => setRunning(false),
  });
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const toggle = () => {
    if (!running) resume();
    else setBeat(-1);
    setRunning(!running);
  };
  return (
    <dialog ref={dialog} aria-labelledby="name" onClose={onClose}>
      <button
        type="button"
        className="close"
        aria-label="닫기"
        onClick={() => dialog.current?.close()}
      >
        ×
      </button>
      {track && (
        <div
          id="art"
          className="cover"
          style={{ backgroundPosition: coverPosition(track.cover) }}
        />
      )}
      <h2 id="name">{track?.title ?? "메트로놈"}</h2>
      <p>
        {track
          ? `${track.artist} · ${track.level}`
          : "원하는 속도로 박자를 맞춰 보세요."}
      </p>
      <div className="beats" aria-hidden="true">
        {[0, 1, 2, 3].map((n) => (
          <i key={n} className={beat === n ? "on" : ""} />
        ))}
      </div>
      <div className="tempo">
        <button
          type="button"
          disabled={bpm <= 40}
          aria-label="1 BPM 낮추기"
          onClick={() => setBpm(Math.max(40, bpm - 1))}
        >
          −
        </button>
        <strong id="value">{roundBpm(bpm)} BPM</strong>
        <button
          type="button"
          disabled={bpm >= 240}
          aria-label="1 BPM 높이기"
          onClick={() => setBpm(Math.min(240, bpm + 1))}
        >
          +
        </button>
      </div>
      <input
        id="speed"
        type="range"
        min="40"
        max="240"
        aria-label="BPM"
        value={bpm}
        onChange={(event) => setBpm(event.target.valueAsNumber)}
      />
      <button type="button" id="play" onClick={toggle}>
        {running ? "정지" : "메트로놈 시작"}
      </button>
    </dialog>
  );
}
