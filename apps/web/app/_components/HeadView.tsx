import { positions } from "../constants";
import type { DrumCode } from "../types";

export default function HeadView({
  code,
  x = 12,
  y = positions[code],
  rim = false,
  ghost = code === "G",
  scaleX = 1,
}: {
  code: DrumCode;
  x?: number;
  y?: number;
  rim?: boolean;
  ghost?: boolean;
  scaleX?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scaleX} 1)`}>
      {rim ? (
        <path
          className="rim"
          d="M-5 0L0 -4L5 0L0 4Z"
          fill="white"
          stroke="currentColor"
          strokeWidth="1.55"
        />
      ) : "CDHO".includes(code) ? (
        <>
          <path
            d="M-4 -4L4 4M4 -4L-4 4"
            stroke="currentColor"
            strokeWidth="1.9"
          />
          {code === "O" && (
            <circle cy="-10" r="3" fill="none" stroke="currentColor" />
          )}
          {code === "C" && <path d="M-8 4.5H8" stroke="currentColor" />}
        </>
      ) : (
        <ellipse rx="5.1" ry="3.7" transform="rotate(-18)" />
      )}
      {ghost && (
        <path
          className="ghost"
          d="M-6 -5Q-10 0 -6 5M6 -5Q10 0 6 5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
      )}
    </g>
  );
}
