import { BARS_PER_ROW, BEATS_PER_BAR, STAFF_LINE_YS } from "../constants";
import type { Bars, Hand, LoopSelection } from "../types";
import BeatView from "./BeatView";

export default function StaffView({
  row,
  barsPerRow = BARS_PER_ROW,
  hands,
  bars,
  selection,
  playbackPosition,
  onSelectBar,
  last,
  compact = false,
  offset = 0,
}: {
  row: number;
  barsPerRow?: number;
  hands?: Hand[][][];
  bars: Bars;
  selection: LoopSelection;
  playbackPosition: number;
  onSelectBar: (target: number) => void;
  last: boolean;
  compact?: boolean;
  offset?: number;
}) {
  const margin = row === 0 && !offset ? 54 : 32;
  const width = compact ? 510 : 960;
  const w = (width - margin) / bars.length;
  return (
    <svg
      viewBox={`0 0 ${width} 98`}
      className={compact ? "staff compact" : "staff wide"}
    >
      {STAFF_LINE_YS.map((y) => (
        <path
          key={y}
          d={`M0 ${y}H${width}`}
          stroke="currentColor"
          strokeWidth=".95"
        />
      ))}
      <path
        d="M.7 44V81M13 53V72M20 53V72"
        stroke="currentColor"
        strokeWidth="3"
      />
      {!row && !offset && (
        <text
          x="31"
          y="62"
          fontFamily="Georgia"
          fontSize="23"
          fontWeight="bold"
        >
          4
          <tspan x="31" dy="18">
            4
          </tspan>
        </text>
      )}
      {bars.map((bar, i) => {
        const n = row * barsPerRow + i + offset;
        const selecting =
          selection.mode === "selecting" || selection.mode === "active";
        const highlighted =
          selection.mode === "active"
            ? n + 1 > selection.range.start && n < selection.range.end
            : selecting && selection.anchor === n;
        const shadeStart =
          highlighted &&
          selection.mode === "active" &&
          selection.range.start > n
            ? 11 + (selection.range.start - n) * (w - 12)
            : 0;
        const selected = playbackPosition >= n && playbackPosition < n + 1;
        return (
          <g
            key={n}
            transform={`translate(${margin + w * i} 0)`}
            className="measure"
            pointerEvents="all"
            data-loop={highlighted || undefined}
            onClick={() => onSelectBar(n)}
            role="button"
            aria-label={selecting ? `${n + 1}마디 선택` : `${n + 1}마디로 이동`}
            aria-pressed={selecting ? highlighted : undefined}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (e.repeat) return;
                onSelectBar(n);
              }
            }}
          >
            <rect
              className="shade"
              x={shadeStart}
              width={w - shadeStart}
              height="90"
              rx="4"
              fill={selected ? "#7854ff18" : "transparent"}
            />
            <text x="0" y="20" textAnchor="middle" fill="#757580" fontSize="11">
              {n + 1}
            </text>
            {bar.every((beat) => beat === "") ? (
              <rect
                className="rest whole-rest"
                x={w / 2 - 7}
                y={STAFF_LINE_YS[1]}
                width={14}
                height={5}
                fill="currentColor"
              />
            ) : (
              bar.map((beat, j) => (
                <BeatView
                  key={j}
                  value={beat}
                  hands={hands?.[n][j]}
                  start={17 + (j * (w - 12)) / BEATS_PER_BAR}
                  width={(w - 12) / BEATS_PER_BAR}
                />
              ))
            )}
            <path
              d={`M${w - 0.8} 44V81`}
              stroke="currentColor"
              strokeWidth={last && i === bars.length - 1 ? 5 : 1.4}
            />
            {last && i === bars.length - 1 && (
              <path d={`M${w - 7} 44V81`} stroke="currentColor" />
            )}
            {selected && (
              <rect
                className="cursor"
                x={11 + (playbackPosition - n) * (w - 12)}
                y="5"
                width="2"
                height="84"
                fill="#7352ef"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
