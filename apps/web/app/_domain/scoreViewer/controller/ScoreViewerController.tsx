"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import QueryErrorBoundary from "@/_components/QueryErrorBoundary";
import PublishedScoreController from "@/_domain/scoreViewer/controller/PublishedScoreController";
import ScorePlayerController from "@/_domain/scoreViewer/controller/ScorePlayerController";
import type { Song } from "@/_domain/scoreViewer/types";
import ScoreErrorView from "@/_domain/scoreViewer/view/ScoreErrorView";

export default function ScoreViewerController({ song }: { song: Song }) {
  const params = useSearchParams();
  const id = params.get("id");
  const [level, setLevel] = useState(1);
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
  return (
    <QueryErrorBoundary
      key={id}
      renderError={(error, onRetry) => (
        <ScoreErrorView error={error} onRetry={onRetry} />
      )}
    >
      <PublishedScoreController id={id} grade={params.get("difficulty")} />
    </QueryErrorBoundary>
  );
}
