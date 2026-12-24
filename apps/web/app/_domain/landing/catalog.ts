import { tracks } from "@/_domain/landing/constants";
export const coverPosition = (index: number) =>
  `${(index % 3) * 49.5 + 0.5}% ${Math.floor(index / 3) * 49.5 + 0.5}%`;
const normalize = (value: string) => value.toLowerCase().replace(/\s/g, "");
export function searchTracks(
  query: string,
  level: string,
  bookmarks?: string[],
) {
  return tracks.filter(
    ({ title, artist, level: rating }) =>
      (!bookmarks || bookmarks.includes(title)) &&
      (level === "전체" || rating === level) &&
      normalize(title + artist).includes(normalize(query)),
  );
}
