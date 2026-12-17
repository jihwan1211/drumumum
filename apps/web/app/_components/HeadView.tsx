import { positions } from "../constants";
import type { DrumCode } from "../types";

export default function HeadView({
  code,
  x = 12,
  y = positions[code],
}: {
  code: DrumCode;
  x?: number;
  y?: number;
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {"CHO".includes(code) ? (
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
        <>
          <ellipse rx="5.1" ry="3.7" transform="rotate(-18)" />
          {code === "G" && (
            <path
              d="M-6 -5Q-10 0 -6 5M6 -5Q10 0 6 5"
              fill="none"
              stroke="currentColor"
            />
          )}
        </>
      )}
    </g>
  );
}
