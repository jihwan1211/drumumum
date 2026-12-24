import { type Difficulty, difficulty } from "@drumrumrum/contracts";
import type { CatalogSong, Track } from "@/_domain/landing/types";
import TrackCardView from "@/_domain/landing/view/TrackCardView";
import { gradeLabel } from "@/_utils/catalogApi";
export default function TrackListView({
  songs,
  status,
  appending = false,
  level,
  bookmarkIds,
  emptyMessage,
  onSelectLevel,
  onToggleBookmark,
  onOpenMetronome,
  onRetry,
  onLoadMore,
}: {
  songs: CatalogSong[];
  status: "loading" | "error" | "ready";
  appending?: boolean;
  level: Difficulty | "";
  bookmarkIds: string[];
  emptyMessage: string;
  onSelectLevel: (level: Difficulty | "") => void;
  onToggleBookmark: (songId: string) => void;
  onOpenMetronome: (track: Track) => void;
  onRetry: () => void;
  onLoadMore?: () => void;
}) {
  return (
    <>
      <section id="filters" aria-label="난이도">
        {(["", ...difficulty.options] as const).map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={level === name}
            onClick={() => {
              if (name !== level) onSelectLevel(name);
            }}
          >
            {name ? gradeLabel[name] : "전체"}
          </button>
        ))}
      </section>
      <div id="cards">
        {(status === "ready" || appending) &&
          songs.map((song) => (
            <TrackCardView
              key={song.songId}
              song={song}
              level={level}
              bookmarked={bookmarkIds.includes(song.songId)}
              onToggleBookmark={onToggleBookmark}
              onOpenMetronome={onOpenMetronome}
            />
          ))}
        {status === "loading" && <p role="status">악보를 불러오는 중이에요.</p>}
        {status === "error" && (
          <p role="alert">
            악보 목록을 불러오지 못했어요.{" "}
            <button type="button" onClick={onRetry}>
              다시 시도
            </button>
          </p>
        )}
        {status === "ready" && !songs.length && <p>{emptyMessage}</p>}
      </div>
      {status === "ready" && onLoadMore && (
        <button type="button" className="more" onClick={onLoadMore}>
          악보 더 보기
        </button>
      )}
    </>
  );
}
