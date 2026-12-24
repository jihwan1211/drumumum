import type { ListQuery } from "@drumrumrum/contracts/api";
import type { Context } from "hono";
import { type Env, fail } from "../../common/http";
import { songsService } from "./songs.service";
export async function list(c: Context<Env>, query: ListQuery) {
  return c.json(await songsService(c.var.repos.songs).list(query));
}
export async function detail(c: Context<Env>, id: string) {
  const song = await songsService(c.var.repos.songs).current(id);
  return song ? c.json(song) : fail(c, 404);
}
