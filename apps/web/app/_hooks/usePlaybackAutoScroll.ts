import { useEffect } from "react";

const PLAYER_CLEARANCE_PX = 110;
const LOOP_BANNER_CLEARANCE_PX = 48;

export function usePlaybackAutoScroll(
  playbackPosition: number,
  looping: boolean,
  barsPerRow: number,
) {
  const line = Math.floor(playbackPosition / barsPerRow);

  useEffect(() => {
    const row = document.getElementById("line" + line);
    if (!row) return;
    const rect = row.getBoundingClientRect();
    const clearance =
      PLAYER_CLEARANCE_PX + (looping ? LOOP_BANNER_CLEARANCE_PX : 0);
    if (rect.bottom > window.innerHeight - clearance || rect.top < 0)
      row.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [line, looping]);
}
