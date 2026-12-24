import type { Difficulty } from "@drumrumrum/contracts";
import type { ReactNode } from "react";
import type { CatalogSong, Track } from "@/_domain/landing/types";
import TrackCardView from "@/_domain/landing/view/TrackCardView";
export default function TrackListView({
  songs,
  level,
  bookmarkIds,
  emptyMessage,
  children,
  onToggleBookmark,
  onOpenMetronome,
}: {
  songs: CatalogSong[];
  level: Difficulty | "";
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
          level={level}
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
