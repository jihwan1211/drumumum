import { drumCode } from "../_utils/drumCode";
import { positions } from "../constants";
import type { Hand } from "../types";
import HeadView from "./HeadView";

export default function BeatView({
  value,
  hands,
  start,
  width,
}: {
  value: string;
  hands?: Hand[];
  start: number;
  width: number;
}) {
  const hits = value.split(" ");
  const step = width / hits.length;
  const first = hits.findIndex(Boolean);
  const last = hits.reduce((prev, v, i) => (v ? i : prev), -1);
  return (
    <g transform={`translate(${start} 0)`}>
      {hits.map((hit, i) => {
        const offset = step * i;
        if (!hit)
          return (
            <g
              key={offset}
              className="rest"
              transform={`translate(${step * i} 0)`}
              fill="currentColor"
            >
              {hits.length === 1 ? (
                <path d="M-3 48L4 56L0 62L5 68Q-4 65 0 75Q-10 65 0 64L-5 59L0 54Z" />
              ) : (
                <>
                  <circle cx="-2" cy="56" r="2.3" />
                  <path
                    d="M-3 56Q1 60 5 54L-1 72"
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="1.5"
                  />
                  {hits.length === 4 && (
                    <>
                      <circle cx="-4" cy="63" r="2.3" />
                      <path
                        d="M-5 63Q-2 67 2 63"
                        stroke="currentColor"
                        fill="none"
                        strokeWidth="1.5"
                      />
                    </>
                  )}
                </>
              )}
            </g>
          );
        const bottom = Math.max(
          ...Array.from(hit, (c) => positions[drumCode(c)]),
        );
        return (
          <g key={offset} transform={`translate(${step * i} 0)`}>
            <path
              d={`M4 15V${bottom}`}
              stroke="currentColor"
              strokeWidth="1.45"
            />
            {hands?.[i] && (
              <text
                className="hand"
                y="95"
                fontSize="13"
                fontWeight="750"
                textAnchor="middle"
                fill="#603acc"
              >
                {hands[i]}
              </text>
            )}
            {Array.from(hit, (c) => (
              <HeadView key={c} code={drumCode(c)} x={0} />
            ))}
          </g>
        );
      })}
      {first >= 0 && hits.length > 1 && (
        <rect
          x={3.3 + step * first}
          y="14"
          width={Math.max(6, step * (last - first) + 1.4)}
          height="4.5"
        />
      )}
      {hits.length === 3 && (
        <text x={step + 4} y="12" fontSize="12" textAnchor="middle">
          3
        </text>
      )}
      {first >= 0 && hits.length === 4 && (
        <rect
          x={3.3 + step * first}
          y="21"
          width={Math.max(6, step * (last - first) + 1.4)}
          height="4.5"
        />
      )}
    </g>
  );
}
