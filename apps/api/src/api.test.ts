import { readdirSync, readFileSync } from "node:fs";
import { difficulty, type Score } from "@drumrumrum/contracts";
import {
  apiError,
  catalog,
  detail,
  gradeResponse,
} from "@drumrumrum/contracts/api";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Bindings } from "./common/http";
import app from "./index";
import { currentArrangement } from "./modules/arrangements/arrangements.service";
import { publish, register } from "./tools/library";
import { openApi } from "./tools/spec";

const connect = () =>
  getPlatformProxy<Bindings>({
    configPath: "wrangler.local.json",
    persist: false,
    remoteBindings: false,
  });
let proxy: Awaited<ReturnType<typeof connect>>;
beforeAll(async () => {
  proxy = await connect();
  const db = proxy.env.DB;
  for (const file of readdirSync("migrations")
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    const statements = readFileSync(`migrations/${file}`, "utf8")
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    await db.batch(statements.map((sql) => db.prepare(sql)));
  }
}, 60000);
afterAll(async () => {
  await proxy?.dispose();
});
const fixture = (songId: string, revision = 1): Score => ({
  songId,
  revision,
  schemaVersion: 1,
  title: "테스트 곡",
  artist: "Drumly",
  timeSignature: [4, 4],
  bpm: 96,
  parts: ["A"],
  barCount: 1,
  arrangements: difficulty.options.map((difficulty) => ({
    difficulty,
    arrangementType: "solo-kit",
    events: [
      {
        bar: 1,
        step: 0,
        code: "K",
        note: 36,
        articulation: "K",
        velocity: 80 + revision,
      },
    ],
  })),
});
async function request(path: string, status = 200, method = "GET") {
  const res = await app.request(`/api/v1/songs${path}`, { method }, proxy.env);
  const body = await res.json();
  expect(res.status, JSON.stringify(body)).toBe(status);
  expect(res.headers.get("cache-control")).toBe("no-store");
  if (status !== 200) apiError.parse(body);
  return body;
}
it("OpenAPI와 실제 조회 경로가 일치한다", () => {
  const spec = openApi();
  expect(JSON.parse(readFileSync("openapi.json", "utf8"))).toEqual(spec);
  expect(
    app.routes
      .filter((r) => r.method === "GET")
      .map((r) => r.path.replace(/:(\w+)/g, "{$1}"))
      .sort(),
  ).toEqual(Object.keys(spec.paths).sort());
});
it("누락 또는 버전 충돌 시 이벤트를 반환하지 않는다", async () => {
  expect(
    await currentArrangement(
      { current: async () => undefined },
      "a",
      "middle",
      1,
    ),
  ).toEqual({ status: 404 });
  expect(
    await currentArrangement(
      {
        current: async () => ({
          ...fixture("a").arrangements[0],
          songId: "a",
          revision: 2,
        }),
      },
      "a",
      "beginner",
      1,
    ),
  ).toEqual({ status: 409 });
});
it("등록, 발행, 교체, 회수, 복구와 원자적 감사 이력을 검증한다", async () => {
  const db = proxy.env.DB;
  const grade = "/a/arrangements/beginner?revision=";
  await register(db, fixture("a"));
  await expect(register(db, fixture("a"))).rejects.toThrow();
  await request("/a", 404);
  await request(grade + 1, 404);
  expect(catalog.parse(await request("")).items).toHaveLength(0);
  await publish(db, "a", "publish", 1, null, "first");
  expect(detail.parse(await request("/a")).difficulties).toEqual(
    difficulty.options,
  );
  expect(gradeResponse.parse(await request(grade + 1)).events[0].velocity).toBe(
    81,
  );
  await register(db, fixture("a", 2));
  await expect(publish(db, "a", "restore", 2, 1, "bad")).rejects.toThrow();
  await expect(publish(db, "a", "publish", 2, null, "stale")).rejects.toThrow();
  await publish(db, "a", "publish", 2, 1, "next");
  await request(grade + 1, 409);
  expect(gradeResponse.parse(await request(grade + 2)).events[0].velocity).toBe(
    82,
  );
  await publish(db, "a", "withdraw", null, 2, "hide");
  await request("/a", 404);
  await request(grade + 2, 404);
  await publish(db, "a", "restore", 1, null, "recover");
  expect(detail.parse(await request("/a")).revision).toBe(1);
  expect(
    await db
      .prepare("SELECT count(*) AS n FROM publication_log WHERE song_id='a'")
      .first("n"),
  ).toBe(4);
}, 30000);
it("검색, 필터, 페이지 이동과 잘못된 요청을 처리한다", async () => {
  const db = proxy.env.DB;
  for (const id of ["search1", "search2"]) {
    const data = fixture(id);
    data.title = "별 헤는 밤";
    await register(db, data);
    await publish(db, id, "publish", 1, null, "publish");
  }
  const path = "?q=별헤는&difficulty=middle&limit=1";
  const page = catalog.parse(await request(path));
  expect(page.nextCursor).toBe("search1");
  expect(
    catalog.parse(await request(`${path}&cursor=search1`)).items[0].songId,
  ).toBe("search2");
  expect(
    catalog.parse(await request("?q=DRUMLY")).items.length,
  ).toBeGreaterThanOrEqual(2);
  expect(catalog.parse(await request("?q=%25")).items.length).toBe(0);
  for (const url of [
    "?limit=51",
    "?difficulty=intro",
    "/search1/arrangements/intro?revision=1",
    "/search1/arrangements/middle",
    "/search1/arrangements/middle?revision=0",
  ])
    await request(url, 400);
  for (const method of ["POST", "PUT", "PATCH", "DELETE"])
    await request("/search1", 405, method);
}, 30000);
it("등록된 악보가 변경되면 발행을 거부한다", async () => {
  const db = proxy.env.DB;
  await register(db, fixture("broken"));
  await db
    .prepare(
      "UPDATE arrangements SET checksum='bad' WHERE revision_id IN (SELECT id FROM song_revisions WHERE song_id='broken')",
    )
    .run();
  await expect(
    publish(db, "broken", "publish", 1, null, "bad"),
  ).rejects.toThrow(/체크섬/);
  await request("/broken", 404);
}, 15000);
