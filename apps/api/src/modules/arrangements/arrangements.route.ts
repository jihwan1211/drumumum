import { gradeParams, gradeQuery } from "@drumrumrum/contracts/api";
import { Hono } from "hono";
import { type Env, fail } from "../../common/http";
import { show } from "./arrangements.controller";
export const arrangementRoutes = new Hono<Env>().get(
  "/:id/arrangements/:difficulty",
  (c) => {
    const p = gradeParams.safeParse(c.req.param());
    const q = gradeQuery.safeParse(c.req.query());
    if (!p.success || !q.success) return fail(c, 400);
    return show(c, p.data.id, p.data.difficulty, q.data.revision);
  },
);
