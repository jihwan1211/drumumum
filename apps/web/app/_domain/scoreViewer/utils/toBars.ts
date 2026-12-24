import type { Hit } from "@drumrumrum/contracts";
import type { Bars } from "../../../types";

// Empty tokens are timed rests. Keep subdivisions as sparse as possible.
export function toBars(count: number, events: Hit[]): Bars {
  const cells = Array<string>(count * 32).fill("");
  for (const { bar, step, code } of events) {
    if (!Number.isInteger(bar) || bar < 1 || bar > count)
      throw Error("악보 마디 범위 초과");
    if (!Number.isInteger(step * 2) || step < 0 || step >= 16)
      throw Error("잘못된 32분음표 위치");
    cells[(bar - 1) * 32 + step * 2] += code;
  }
  return Array.from({ length: count }, (_, bar) =>
    Array.from({ length: 4 }, (_, beat) => {
      const first = bar * 32 + beat * 8;
      const notes = cells.slice(first, first + 8);
      if (notes.some((v, i) => i % 2 && v)) return notes.join(" ");
      const [a, , b, , c, , d] = notes;
      if (b || d) return [a, b, c, d].join(" ");
      return c ? [a, c].join(" ") : a;
    }),
  );
}
