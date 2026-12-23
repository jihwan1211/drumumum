import { deepStrictEqual, equal } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { difficulty, type Hit } from "@drumrumrum/contracts";
import { convertV3 } from "./index";

const root = process.argv[2];
if (!root) throw Error("levels-v3 절대 경로를 지정하세요.");
const baseline = {
  horizon: [
    [1117, 65],
    [1101, 129],
    [923, 156],
  ],
  "486": [
    [1445, 33],
    [1359, 70],
    [1034, 86],
  ],
  oort: [
    [1302, 18],
    [1361, 84],
    [1221, 148],
  ],
};
for (const [id, counts] of Object.entries(baseline)) {
  const files = difficulty.options.map((grade) =>
    JSON.parse(readFileSync(join(root, id, grade, "song.json"), "utf8")),
  );
  const result = convertV3(id, 1, files);
  for (const [i, a] of result.arrangements.entries()) {
    equal(a.difficulty, difficulty.options[i]);
    deepStrictEqual(
      [a.events.length, a.events.filter((e) => e.step % 2).length],
      counts[i],
    );
    const original = files[i].events.map(
      ({ bar, step, code, articulation, note, velocity }: Hit) => ({
        bar,
        step,
        code,
        articulation,
        note,
        velocity,
      }),
    );
    deepStrictEqual(a.events, original);
    console.log(id, a.difficulty, a.events.length, "hits OK");
  }
}
