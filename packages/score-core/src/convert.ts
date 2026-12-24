import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { difficulty } from "@drumrumrum/contracts";
import { convertV3, convertV4 } from "./index";

const v4 = process.argv[2] === "--v4";
const [dir, id, revision, output] = process.argv.slice(v4 ? 3 : 2);
if (!dir || !id || !revision || !output)
  throw Error(
    `convert:${v4 ? "v4" : "v3"} <곡 폴더> <곡 ID> <버전 번호> <출력 JSON>`,
  );
const files = difficulty.options.map((grade) =>
  JSON.parse(readFileSync(join(dir, grade, "song.json"), "utf8")),
);
const convert = v4 ? convertV4 : convertV3;
const data = convert(id, Number(revision), files);
writeFileSync(output, JSON.stringify(data), { flag: "wx" });
console.log(
  data.songId,
  data.revision,
  data.arrangements.map((a) => a.events.length),
);
