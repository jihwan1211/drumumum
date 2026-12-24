import { readFileSync } from "node:fs";
import { join } from "node:path";
import { difficulty } from "@drumrumrum/contracts";
import { convertV3, convertV4 } from "@drumrumrum/score-core";
import { getPlatformProxy } from "wrangler";
import { z } from "zod";
import type { Bindings } from "../common/http";
import { publish, register } from "./library";

const revision = z.coerce.number().int().positive();
const pointer = z.union([z.literal("none").transform(() => null), revision]);
const args = z.union([
  z.tuple([z.literal("register"), z.string(), revision, z.string()]),
  z.tuple([z.literal("register-v4"), z.string(), revision, z.string()]),
  z.tuple([
    z.enum(["publish", "restore"]),
    z.string(),
    revision,
    pointer,
    z.string().trim().min(1),
  ]),
  z.tuple([
    z.literal("withdraw"),
    z.string(),
    revision,
    z.string().trim().min(1),
  ]),
]);
async function main() {
  const parsed = args.safeParse(process.argv.slice(2));
  if (!parsed.success)
    throw Error(
      "register/register-v4 ID REV DIR | publish/restore ID REV EXPECTED REASON | withdraw ID EXPECTED REASON",
    );
  const [action, id, num, value, reason] = parsed.data;
  const proxy = await getPlatformProxy<Bindings>({
    configPath: "wrangler.local.json",
    remoteBindings: false,
  });
  try {
    const db = proxy.env.DB;
    if (action === "register" || action === "register-v4") {
      const files = difficulty.options.map((grade) =>
        JSON.parse(readFileSync(join(value, grade, "song.json"), "utf8")),
      );
      const convert = action === "register-v4" ? convertV4 : convertV3;
      await register(db, convert(id, num, files));
    } else if (action === "withdraw")
      await publish(db, id, action, null, num, value);
    else await publish(db, id, action, num, value, reason);
    console.log("local D1", action, id, num, "OK");
  } finally {
    await proxy.dispose();
  }
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "처리 실패");
  process.exitCode = 1;
});
