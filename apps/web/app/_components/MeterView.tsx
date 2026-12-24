import { BEATS_PER_BAR } from "../constants";

export default function MeterView({ x, beats }: { x: number; beats: number }) {
  return (
    <text
      className="meter"
      x={x}
      y="62"
      fontFamily="Georgia"
      fontSize="23"
      fontWeight="bold"
    >
      {beats}
      <tspan x={x} dy="18">
        {BEATS_PER_BAR}
      </tspan>
    </text>
  );
}
