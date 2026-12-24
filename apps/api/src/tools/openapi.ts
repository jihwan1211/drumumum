import { writeFileSync } from "node:fs";
import { openApi } from "./spec";

writeFileSync("openapi.json", `${JSON.stringify(openApi(), null, 2)}\n`);
