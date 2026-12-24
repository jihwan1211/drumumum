import { useTransition } from "react";
import ScorePlayerController from "@/_domain/scoreViewer/controller/ScorePlayerController";
import { usePublishedScore } from "@/_domain/scoreViewer/hooks/api/usePublishedScore";
import { gradeLabel } from "@/_utils/catalogApi";
export default function PublishedScoreController({
  id,
  grade,
}: {
  id: string;
  grade: string | null;
}) {
  const { song, bars, events, level } = usePublishedScore(id, grade);
  const [changing, startTransition] = useTransition();
  const select = (index: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("difficulty", song.difficulties[index]);
    // The transition keeps the current score playing while the next one loads.
    startTransition(() => window.history.replaceState(null, "", url));
  };
  return (
    <>
      {changing && (
        <div className="score-loading" role="status">
          난이도 변경 중…
        </div>
      )}
      <ScorePlayerController
        key={`${id}-${song.revision}`}
        song={song}
        level={level}
        levels={song.difficulties.map((d) => ({ name: gradeLabel[d] }))}
        bars={bars}
        events={events}
        onSelectLevel={select}
      />
    </>
  );
}
