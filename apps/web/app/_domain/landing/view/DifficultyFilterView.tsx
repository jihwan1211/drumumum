import { type Difficulty, difficulty } from "@drumrumrum/contracts";
import { gradeLabel } from "@/_utils/catalogApi";
export default function DifficultyFilterView({
  level,
  onSelectLevel,
}: {
  level: Difficulty | "";
  onSelectLevel: (level: Difficulty | "") => void;
}) {
  return (
    <section id="filters" aria-label="난이도">
      {(["", ...difficulty.options] as const).map((name) => (
        <button
          type="button"
          key={name}
          aria-pressed={level === name}
          onClick={() => onSelectLevel(name)}
        >
          {name ? gradeLabel[name] : "전체"}
        </button>
      ))}
    </section>
  );
}
