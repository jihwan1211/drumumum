import { positions } from "../constants";
import { drumCode } from "../utils/drumCode";
import HeadView from "./HeadView";

export default function BeatView({
  value,
  start,
  width,
}: {
  value: string;
  start: number;
  width: number;
}) {
  const hits = value.split(" ");
  const step = width / hits.length;
  return (
    <g transform={`translate(${start} 0)`}>
      {hits.map((hit, i) => {
        const bottom = Math.max(
          ...Array.from(hit, (c) => positions[drumCode(c)]),
        );
        return (
          <g key={i} transform={`translate(${step * i} 0)`}>
            <path
              d={`M4 15V${bottom}`}
              stroke="currentColor"
              strokeWidth="1.45"
            />
            {Array.from(hit, (c) => (
              <HeadView key={c} code={drumCode(c)} x={0} />
            ))}
          </g>
        );
      })}
      {hits.length > 1 && (
        <rect
          x="3.3"
          y="14"
          width={step * (hits.length - 1) + 1.4}
          height="4.5"
        />
      )}
      {hits.length === 4 && (
        <rect x="3.3" y="21" width={step * 3 + 1.4} height="4.5" />
      )}
    </g>
  );
}
