import { listQuery, songParams } from "@drumrumrum/contracts/api";
import { Hono } from "hono";
import { type Env, fail } from "../../common/http";
import { detail, list } from "./songs.controller";
export const songRoutes = new Hono<Env>()
  .get("/", (c) => {
    const q = listQuery.safeParse(c.req.query());
    return q.success ? list(c, q.data) : fail(c, 400);
  })
  .get("/:id", (c) => {
    const p = songParams.safeParse(c.req.param());
    return p.success ? detail(c, p.data.id) : fail(c, 400);
  });
