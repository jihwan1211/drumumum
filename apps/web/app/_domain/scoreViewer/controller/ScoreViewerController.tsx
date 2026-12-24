"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import ScorePlayerController from "@/_domain/scoreViewer/controller/ScorePlayerController";
import { usePublishedScore } from "@/_domain/scoreViewer/hooks/api/usePublishedScore";
import type { Song } from "@/_domain/scoreViewer/types";
import { gradeLabel } from "@/_utils/catalogApi";

export default function ScoreViewerController({ song }: { song: Song }) {
  const params = useSearchParams();
  const id = params.get("id");
  const grade = params.get("difficulty");
  const [level, setLevel] = useState(1);
  const { loaded, error, retry } = usePublishedScore(id, grade);
  if (id === null)
    return (
      <ScorePlayerController
        song={song}
        level={level}
        levels={song.levels}
        bars={song.levels[level].bars}
        onSelectLevel={setLevel}
        genre="Pop Rock"
      />
    );
  if (error)
    return (
      <main className="score-message" role="alert">
        {error}
        <button type="button" onClick={retry}>
          다시 시도
        </button>
        <a href="/#library">악보 목록으로</a>
      </main>
    );
  if (!loaded)
    return (
      <main role="status" className="score-message">
        악보를 불러오는 중이에요.
      </main>
    );
  const { song: current, bars, level: active } = loaded;
  const select = (index: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("difficulty", current.difficulties[index]);
    window.history.replaceState(null, "", url);
  };
  return (
    <>
      {current.difficulties[active] !== (grade ?? "middle") && (
        <div className="score-loading" role="status">
          난이도 변경 중…
        </div>
      )}
      <ScorePlayerController
        key={`${id}-${current.revision}`}
        song={current}
        level={active}
        levels={current.difficulties.map((d) => ({ name: gradeLabel[d] }))}
        bars={bars}
        events={loaded.events}
        onSelectLevel={select}
      />
    </>
  );
}
