import { useEffect } from "react";
import { BARS_PER_ROW } from "../constants";

const PLAYER_CLEARANCE_PX = 110;
const LOOP_BANNER_CLEARANCE_PX = 48;

export function usePlaybackAutoScroll(
  playbackPosition: number,
  looping: boolean,
) {
  const line = Math.floor(playbackPosition / BARS_PER_ROW);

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
