import type { Difficulty } from "@drumrumrum/contracts";
import type { Context } from "hono";
import { type Env, fail } from "../../common/http";
import { currentArrangement } from "./arrangements.service";
export async function show(
  c: Context<Env>,
  id: string,
  grade: Difficulty,
  revision: number,
) {
  const result = await currentArrangement(
    c.var.repos.arrangements,
    id,
    grade,
    revision,
  );
  return result.status === 200 ? c.json(result.data) : fail(c, result.status);
}
