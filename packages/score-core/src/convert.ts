import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { difficulty } from "@drumrumrum/contracts";
import { convertV3 } from "./index";

const [dir, id, revision, output] = process.argv.slice(2);
if (!dir || !id || !revision || !output)
  throw Error("사용법: convert:v3 <곡 폴더> <곡 ID> <버전 번호> <출력 JSON>");
const files = difficulty.options.map((grade) =>
  JSON.parse(readFileSync(join(dir, grade, "song.json"), "utf8")),
);
const data = convertV3(id, Number(revision), files);
writeFileSync(output, JSON.stringify(data), { flag: "wx" });
console.log(
  data.songId,
  data.revision,
  data.arrangements.map((a) => a.events.length),
);
