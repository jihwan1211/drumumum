import { Bookmark, Timer } from "lucide-react";
import { coverPosition } from "@/_domain/landing/catalog";
import type { CatalogSong, Track } from "@/_domain/landing/types";
import { gradeLabel } from "@/_utils/catalogApi";
import { roundBpm } from "@/_utils/roundBpm";
export default function TrackCardView({
  song,
  bookmarked,
  onToggleBookmark,
  onOpenMetronome,
}: {
  song: CatalogSong;
  bookmarked: boolean;
  onToggleBookmark: (songId: string) => void;
  onOpenMetronome: (track: Track) => void;
}) {
  const cover = Array.from(song.songId).reduce(
    (n, c) => (31 * n + c.charCodeAt(0)) % 9,
    0,
  );
  return (
    <article>
      <a className="song" href={`/score?id=${song.songId}&difficulty=middle`}>
        <span
          className="cover"
          style={{ backgroundPosition: coverPosition(cover) }}
        />
        <strong>{song.title}</strong>
        <small>{song.artist}</small>
      </a>
      <span className="meta">
        {song.difficulties.map((d) => (
          <a
            key={d}
            aria-label={`${song.title} ${gradeLabel[d]} 악보`}
            href={`/score?id=${song.songId}&difficulty=${d}`}
          >
            {gradeLabel[d]}
          </a>
        ))}
      </span>
      <button
        className="song-tempo"
        type="button"
        aria-label={`${song.title} 메트로놈`}
        onClick={() => onOpenMetronome({ ...song, cover })}
      >
        <Timer size={16} />
        {roundBpm(song.bpm)} BPM
      </button>
      <button
        type="button"
        className="mark"
        aria-label={`${song.title} 저장`}
        aria-pressed={bookmarked}
        onClick={() => onToggleBookmark(song.songId)}
      >
        <Bookmark />
      </button>
    </article>
  );
}
