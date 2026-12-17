import { Maximize, Minimize, Printer } from "lucide-react";
import { memo } from "react";
import type { Song } from "../types";

interface Props {
  levels: Song["levels"];
  level: number;
  full: boolean;
  onSelectLevel: (index: number) => void;
  onToggleFullscreen: () => void;
  onPrint: () => void;
}
export default memo(function ToolbarView({
  levels,
  level,
  full,
  onSelectLevel,
  onToggleFullscreen,
  onPrint,
}: Props) {
  return (
    <div className="toolbar">
      <div className="levels">
        {levels.map(({ name }, i) => (
          <button
            key={name}
            aria-pressed={level === i}
            onClick={() => onSelectLevel(i)}
          >
            <i>
              {[0, 1, 2].map((k) => (
                <em
                  key={k}
                  style={{ height: 6 + 4 * k, opacity: k <= i ? 1 : 0.25 }}
                />
              ))}
            </i>
            {name}
          </button>
        ))}
      </div>
      <div className="tools">
        <button
          className="full"
          title="전체 화면 전환"
          onClick={onToggleFullscreen}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        <button className="print" onClick={onPrint}>
          <Printer />
          인쇄
        </button>
      </div>
    </div>
  );
});
