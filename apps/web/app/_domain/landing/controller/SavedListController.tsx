import { useAllSongs } from "@/_domain/landing/hooks/api/useAllSongs";
import { useBookmarks } from "@/_domain/landing/hooks/useBookmarks";
import type { Track } from "@/_domain/landing/types";
import TrackListView from "@/_domain/landing/view/TrackListView";
export default function SavedListController({
  onOpenMetronome,
}: {
  onOpenMetronome: (track: Track) => void;
}) {
  const songs = useAllSongs();
  const { ids, toggle } = useBookmarks(songs);
  return (
    <TrackListView
      songs={songs.filter((song) => ids.includes(song.songId))}
      bookmarkIds={ids}
      emptyMessage="저장한 악보가 없어요."
      onToggleBookmark={toggle}
      onOpenMetronome={onOpenMetronome}
    />
  );
}
