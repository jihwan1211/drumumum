import { Maximize, Minimize, Printer } from "lucide-react";
import { memo, type ReactNode } from "react";

interface Props {
  children?: ReactNode;
  levels: { name: string }[];
  level: number;
  full: boolean;
  onSelectLevel: (index: number) => void;
  onToggleFullscreen: () => void;
  onPrint?: () => void;
}
export default memo(function ToolbarView({
  levels,
  level,
  full,
  onSelectLevel,
  onToggleFullscreen,
  onPrint,
  children,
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
              {levels.map((item, k) => (
                <em
                  key={item.name}
                  style={{ height: 6 + 4 * k, opacity: k <= i ? 1 : 0.25 }}
                />
              ))}
            </i>
            {name}
          </button>
        ))}
      </div>
      <div className="tools">
        {children}
        <button
          className="full"
          title="전체 화면 전환"
          onClick={onToggleFullscreen}
        >
          {full ? <Minimize /> : <Maximize />}
        </button>
        {onPrint && (
          <button type="button" className="print" onClick={onPrint}>
            <Printer />
            인쇄
          </button>
        )}
      </div>
    </div>
  );
});
