import { deepStrictEqual, equal } from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { difficulty, type Hit } from "@drumrumrum/contracts";
import { convertV3, convertV4 } from "./index";

const v4 = process.argv[2] === "--v4";
const root = process.argv[v4 ? 3 : 2];
if (!root) throw Error("채보 폴더 절대 경로를 지정하세요.");
// V4 checks total hits, 32nd-note offsets, accents, ghost notes and hairpins.
// V3 keeps its original total and sixteenth-note counts.
const baseline = v4
  ? {
      horizon: [
        [887, 0, 0, 0, 1],
        [974, 0, 1, 23, 1],
        [1003, 2, 1, 29, 1],
      ],
      "486": [
        [920, 0, 1, 0, 0],
        [1024, 0, 6, 7, 0],
        [1034, 0, 6, 13, 1],
      ],
      oort: [
        [1226, 0, 20, 0, 0],
        [1306, 0, 27, 9, 0],
        [1338, 5, 29, 15, 1],
      ],
    }
  : {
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
  const convert = v4 ? convertV4 : convertV3;
  const result = convert(id, 1, files);
  equal(result.schemaVersion, v4 ? 2 : 1);
  for (const [i, a] of result.arrangements.entries()) {
    equal(a.difficulty, difficulty.options[i]);
    deepStrictEqual(
      v4
        ? [
            a.events.length,
            a.events.filter((e) => !Number.isInteger(e.step)).length,
            a.events.filter((e) => e.accent).length,
            a.events.filter((e) => e.ghost).length,
            a.events.filter((e) => e.dynamic).length,
          ]
        : [a.events.length, a.events.filter((e) => e.step % 2).length],
      counts[i],
    );
    const original: Hit[] = files[i].events.map(
      ({
        bar,
        step,
        code,
        articulation,
        note,
        velocity,
        accent,
        ghost,
      }: Hit) => ({
        bar,
        step,
        code,
        articulation,
        note,
        velocity,
        ...(accent && { accent }),
        ...(ghost && { ghost }),
      }),
    );
    if (v4) {
      for (const { bar, start, end, kind } of files[i].dynamics) {
        const anchor = original.find((e) => e.bar === bar && e.step === start);
        if (!anchor) throw Error("강약선 시작 타격 누락");
        anchor.dynamic = { end, kind };
      }
    }
    deepStrictEqual(a.events, original);
    console.log(id, a.difficulty, a.events.length, "hits OK");
  }
}
