import type { Hit } from "@drumrumrum/contracts";
import BeatView from "@/_components/BeatView";
import MeterView from "@/_components/MeterView";
import { BARS_PER_ROW, BEATS_PER_BAR, STAFF_LINE_YS } from "@/constants";
import type { Bars, Hand, LoopSelection } from "@/types";

const STEPS_PER_BEAT = 4;
const METER_WIDTH = 16;

// Let a beat with eight subdivisions borrow space from its neighbours.
// Notes, hairpins, the partial loop shade and the playhead use one time map.
function measureLayout(bar: string[], width: number, inset: number) {
  const counts = bar.map((v) => v.split(" ").length);
  const weights = counts.map((n) => (n === 8 ? 2 : 1));
  const unit =
    (width - inset - (counts.includes(8) ? 22 : 12)) /
    weights.reduce((sum, n) => sum + n, 0);
  let left = 11 + inset;
  const beats = weights.map((weight, i) => {
    const width = unit * weight;
    const start = left + Math.min(6, width / counts[i] / 2);
    const beat = { start, left, width };
    left += width;
    return beat;
  });
  const position = (step: number, anchor: "left" | "start") => {
    const beat = beats[Math.floor(step / STEPS_PER_BEAT)];
    return (
      beat[anchor] + ((step % STEPS_PER_BEAT) * beat.width) / STEPS_PER_BEAT
    );
  };
  return { beats, position };
}

export default function StaffView({
  row,
  barsPerRow = BARS_PER_ROW,
  hands,
  bars,
  eventsByBar,
  selection,
  playbackPosition,
  onSelectBar,
  last,
  compact = false,
  offset = 0,
  previousBeats = BEATS_PER_BAR,
}: {
  row: number;
  barsPerRow?: number;
  hands?: Hand[][][];
  bars: Bars;
  eventsByBar?: readonly Hit[][];
  selection: LoopSelection;
  playbackPosition: number;
  onSelectBar: (target: number) => void;
  last: boolean;
  compact?: boolean;
  offset?: number;
  previousBeats?: number;
}) {
  const margin = row === 0 && !offset ? 54 : 32;
  const width = compact ? 510 : 960;
  const w = (width - margin) / bars.length;
  const firstBar = row * barsPerRow + offset;
  const hasDynamics = bars.some((_, i) =>
    eventsByBar?.[firstBar + i].some((event) => event.dynamic),
  );
  return (
    <svg
      viewBox={`0 0 ${width} ${hasDynamics ? 106 : 98}`}
      className={compact ? "staff compact" : "staff wide"}
    >
      <title>
        {firstBar + 1}–{firstBar + bars.length}마디
      </title>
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
      {!row && !offset && <MeterView x={31} beats={bars[0].length} />}
      {bars.map((bar, i) => {
        const n = firstBar + i;
        const events = eventsByBar?.[n];
        const beatsBefore = i ? bars[i - 1].length : previousBeats;
        const newMeter = n > 0 && bar.length !== beatsBefore;
        const layout = measureLayout(bar, w, newMeter ? METER_WIDTH : 0);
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
            ? layout.position(
                (selection.range.start - n) * bar.length * STEPS_PER_BEAT,
                "left",
              )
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
            {newMeter && <MeterView x={5} beats={bar.length} />}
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
                  key={layout.beats[j].start}
                  value={beat}
                  beatStart={j * STEPS_PER_BEAT}
                  events={events}
                  hands={hands?.[n][j]}
                  start={layout.beats[j].start}
                  width={layout.beats[j].width}
                />
              ))
            )}
            {events?.map(({ step, dynamic }) => {
              if (!dynamic) return null;
              const from = layout.position(step, "start") - 4;
              const to = Math.min(
                layout.position(dynamic.end, "start") + 4,
                w - 2,
              );
              const [tip, mouth] =
                dynamic.kind === "crescendo" ? [from, to] : [to, from];
              return (
                <path
                  key={step}
                  className={dynamic.kind}
                  d={`M${mouth} 93L${tip} 98L${mouth} 103`}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  fill="none"
                />
              );
            })}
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
                x={layout.position(
                  (playbackPosition - n) * bar.length * STEPS_PER_BEAT,
                  "left",
                )}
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
