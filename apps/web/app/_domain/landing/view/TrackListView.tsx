import type { ReactNode } from "react";
import type { CatalogSong, Track } from "@/_domain/landing/types";
import TrackCardView from "@/_domain/landing/view/TrackCardView";
export default function TrackListView({
  songs,
  bookmarkIds,
  emptyMessage,
  children,
  onToggleBookmark,
  onOpenMetronome,
}: {
  songs: CatalogSong[];
  bookmarkIds: string[];
  emptyMessage: string;
  children?: ReactNode;
  onToggleBookmark: (songId: string) => void;
  onOpenMetronome: (track: Track) => void;
}) {
  return (
    <div id="cards">
      {songs.map((song) => (
        <TrackCardView
          key={song.songId}
          song={song}
          bookmarked={bookmarkIds.includes(song.songId)}
          onToggleBookmark={onToggleBookmark}
          onOpenMetronome={onOpenMetronome}
        />
      ))}
      {!songs.length && <p>{emptyMessage}</p>}
      {children}
    </div>
  );
}
