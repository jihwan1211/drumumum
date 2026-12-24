import type { D1Database } from "@cloudflare/workers-types";
import type { Context } from "hono";
import type { repositories } from "../infrastructure/database/read";
export type Bindings = { DB: D1Database };
export type Env = {
  Bindings: Bindings;
  Variables: { repos: ReturnType<typeof repositories> };
};
const errors = {
  400: "INVALID_INPUT",
  404: "NOT_FOUND",
  405: "METHOD_NOT_ALLOWED",
  409: "REVISION_CHANGED",
  500: "INTERNAL_ERROR",
} as const;
export const fail = (c: Context<Env>, status: keyof typeof errors) =>
  c.json({ error: errors[status] }, status);
