import { Hono } from "hono";
import { type Env, fail } from "./common/http";
import { repositories } from "./infrastructure/database/read";
import { arrangementRoutes } from "./modules/arrangements/arrangements.route";
import { songRoutes } from "./modules/songs/songs.route";

const app = new Hono<Env>();
app.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  if (!["GET", "HEAD"].includes(c.req.method)) {
    c.header("Allow", "GET, HEAD");
    return fail(c, 405);
  }
  c.set("repos", repositories(c.env.DB));
  await next();
});
app.route("/api/v1/songs", songRoutes);
app.route("/api/v1/songs", arrangementRoutes);
app.notFound((c) => fail(c, 404));
app.onError((_err, c) => fail(c, 500));
export default app;
