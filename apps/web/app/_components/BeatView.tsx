import type { Hit } from "@drumrumrum/contracts";
import HeadView from "@/_components/HeadView";
import { drumCode } from "@/_utils/drumCode";
import { positions } from "@/constants";
import type { Hand } from "@/types";

type SymbolSlot = { index: number; depth: number };
const beamLevels = [0, 1, 2] as const;

// Compress unoccupied halves of a densely subdivided beat. This keeps, for
// instance, an eighth followed by two 32nds and a 16th readable at phone width.
function groupNotes(hits: string[]): SymbolSlot[] {
  if (hits.length !== 8) {
    const depth = hits.length === 4 ? 2 : Number(hits.length > 1);
    return hits.map((_, index) => ({ index, depth }));
  }
  const result: SymbolSlot[] = [];
  const divide = (index: number, size: number, depth: number) => {
    if (size === 1 || !hits.slice(index + 1, index + size).some(Boolean)) {
      result.push({ index, depth });
      return;
    }
    divide(index, size / 2, depth + 1);
    divide(index + size / 2, size / 2, depth + 1);
  };
  divide(0, 8, 0);
  return result;
}

export default function BeatView({
  value,
  hands,
  events,
  beatStart = 0,
  start,
  width,
}: {
  value: string;
  hands?: Hand[];
  events?: readonly Hit[];
  beatStart?: number;
  start: number;
  width: number;
}) {
  const hits = value.split(" ");
  const step = width / hits.length;
  const slots = groupNotes(hits);
  const dense = hits.length === 8;
  const top = dense ? 8 : 14;
  const scale = Math.min(1, step / 11);
  return (
    <g
      transform={`translate(${start} 0)`}
      className={dense ? "subdivision-32" : undefined}
    >
      {slots.map(({ index, depth }, slot) => {
        const hit = hits[index];
        const transform = `translate(${step * index} 0)`;
        if (!hit)
          return (
            <g
              key={index}
              className="rest"
              transform={`${transform} scale(${scale} 1)`}
              fill="currentColor"
            >
              {depth === 0 ? (
                <path d="M-3 48L4 56L0 62L5 68Q-4 65 0 75Q-10 65 0 64L-5 59L0 54Z" />
              ) : (
                <>
                  <path
                    d={`M5 ${55 - (depth - 1) * 3}l${-5 - 2 * depth} ${14 + 5 * depth}`}
                    stroke="currentColor"
                    fill="none"
                    strokeWidth="1.5"
                  />
                  {beamLevels.slice(0, depth).map((k) => (
                    <g
                      key={k}
                      transform={`translate(${-2 * k} ${7 * k - (depth - 1) * 3})`}
                    >
                      <circle cx="-2" cy="56" r="2.3" />
                      <path
                        d="M-3 56Q1 60 5 55"
                        stroke="currentColor"
                        fill="none"
                        strokeWidth="1.5"
                      />
                    </g>
                  ))}
                </>
              )}
            </g>
          );
        const chord = events?.filter(
          (event) => event.step === beatStart + (4 * index) / hits.length,
        );
        const bottom = Math.max(
          ...Array.from(hit, (c) => positions[drumCode(c)]),
        );
        const stem = 4 * scale;
        const previous = slots[slot - 1];
        const next = slots[slot + 1];
        const left = previous && hits[previous.index] ? previous : undefined;
        const right = next && hits[next.index] ? next : undefined;
        return (
          <g key={index} transform={transform}>
            <path
              d={`M${stem} ${top}V${bottom}`}
              stroke="currentColor"
              strokeWidth="1.45"
            />
            {beamLevels.slice(0, depth).map((beam) => {
              const y = top + beam * 6;
              if (!left && !right)
                return (
                  <path
                    key={beam}
                    d={`M${stem} ${y}q${8 * scale} 7 ${4 * scale} 15q${scale} -7 ${-4 * scale} -9Z`}
                  />
                );
              const full = right && right.depth > beam;
              if (!full && left && left.depth > beam) return null;
              const forwards = full || (right && (!left || slot % 2 === 0));
              const span =
                full && right
                  ? step * (right.index - index)
                  : Math.min(6, step / 2);
              return (
                <rect
                  key={beam}
                  x={stem - (forwards ? 0 : span) - 0.7}
                  y={y}
                  width={span + 1.4}
                  height="4.5"
                />
              );
            })}
            {hands?.[index] && (
              <text
                className="hand"
                y="95"
                fontSize="13"
                fontWeight="750"
                textAnchor="middle"
                fill="#603acc"
              >
                {hands[index]}
              </text>
            )}
            {chord?.some((e) => e.accent) && (
              <path
                className="accent"
                d="M-4 84L5 87L-4 90"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            )}
            {Array.from(hit, (c) => {
              const event = chord?.find((e) => e.code === c);
              return (
                <HeadView
                  key={c}
                  code={drumCode(c)}
                  x={0}
                  rim={event?.articulation === "R"}
                  ghost={event?.ghost}
                  scaleX={event?.ghost ? Math.min(1, step / 17) : scale}
                />
              );
            })}
          </g>
        );
      })}
      {hits.length === 3 && (
        <text x={step + 4} y="12" fontSize="12" textAnchor="middle">
          3
        </text>
      )}
    </g>
  );
}
