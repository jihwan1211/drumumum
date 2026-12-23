import type { Hit } from "@drumrumrum/contracts";
import type { Bars } from "../../../types";

// Empty tokens are timed rests. Keep subdivisions as sparse as possible.
export function toBars(count: number, events: Hit[]): Bars {
  const cells = Array<string>(count * 16).fill("");
  for (const { bar, step, code } of events) {
    if (bar > count) throw Error("악보 마디 범위 초과");
    cells[(bar - 1) * 16 + step] += code;
  }
  return Array.from({ length: count }, (_, bar) =>
    Array.from({ length: 4 }, (_, beat) => {
      const first = bar * 16 + beat * 4;
      const [a, b, c, d] = cells.slice(first, first + 4);
      if (b || d) return [a, b, c, d].join(" ");
      return c ? [a, c].join(" ") : a;
    }),
  );
}
