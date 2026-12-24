import type { Difficulty } from "@drumrumrum/contracts";
import { useAllSongs } from "@/_domain/landing/hooks/api/useAllSongs";
import { useBookmarks } from "@/_domain/landing/hooks/useBookmarks";
import type { Track } from "@/_domain/landing/types";
import TrackListView from "@/_domain/landing/view/TrackListView";
export default function SavedListController({
  level,
  onOpenMetronome,
}: {
  level: Difficulty | "";
  onOpenMetronome: (track: Track) => void;
}) {
  const songs = useAllSongs();
  const { ids, toggle } = useBookmarks(songs);
  return (
    <TrackListView
      songs={songs.filter(
        (song) =>
          ids.includes(song.songId) &&
          (!level || song.difficulties.includes(level)),
      )}
      level={level}
      bookmarkIds={ids}
      emptyMessage={
        level && ids.length
          ? "이 난이도로 저장한 악보가 없어요."
          : "저장한 악보가 없어요."
      }
      onToggleBookmark={toggle}
      onOpenMetronome={onOpenMetronome}
    />
  );
}
