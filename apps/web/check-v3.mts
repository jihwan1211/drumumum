import assert from "node:assert/strict";
import {
  detail,
  type GradeResponse,
  gradeResponse,
  type SongDetail,
} from "@drumrumrum/contracts/api";
import { chromium } from "playwright-core";
import { BEATS_PER_BAR, positions } from "./app/constants";

const base = "http://127.0.0.1:3147";
const checkV4 = process.argv.includes("--v4");
const grades = { 초급: "beginner", 중급: "middle", 고급: "advanced" } as const;

/** Marks that the published data calls for, by selector. */
function expectedMarks(song: SongDetail, { events }: GradeResponse) {
  const distinct = (positions: number[]) => new Set(positions).size;
  const short = new Map(song.shortBars?.map((s) => [s.bar, s.beats]));
  const beats = Array.from(
    { length: song.barCount },
    (_, i) => short.get(i + 1) ?? BEATS_PER_BAR,
  );
  return {
    ".crescendo": events.filter((e) => e.dynamic?.kind === "crescendo").length,
    ".diminuendo": events.filter((e) => e.dynamic?.kind === "diminuendo")
      .length,
    ".rim": events.filter((e) => e.articulation === "R").length,
    ".ghost": events.filter((e) => e.ghost).length,
    ".accent": distinct(
      events.filter((e) => e.accent).map((e) => e.bar * 16 + e.step),
    ),
    ".subdivision-32": distinct(
      events
        .filter((e) => !Number.isInteger(e.step))
        .map((e) => e.bar * 4 + Math.floor(e.step / 4)),
    ),
    [`g[transform^="translate(0 ${positions.D})"]`]: events.filter(
      (e) => e.code === "D",
    ).length,
    ".meter": 1 + beats.filter((n, i) => i > 0 && n !== beats[i - 1]).length,
    ".whole-rest": song.barCount - distinct(events.map((e) => e.bar)),
  };
}
const seen = new Map<string, number>();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(15000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /NaN|Infinity|hydration/i.test(msg.text()))
      errors.push(msg.text());
  });
  const read = async (path: string) =>
    (await page.request.get(`${base}/api/v1/songs/${path}`)).json();
  for (const [id, title] of [
    ["horizon", "사건의 지평선"],
    ["486", "비밀번호 486"],
    ["oort", "오르트구름"],
  ] as const) {
    await page.goto(base);
    const song = detail.parse(await read(id));
    const bars = song.barCount;
    if (checkV4) assert.equal(song.schemaVersion, 2);
    await page.locator(`.song[href*="id=${id}&"]`).waitFor();
    if (id === "horizon") await page.screenshot({ path: ".next/landing3.png" });
    await page.getByRole("searchbox").fill(title.replaceAll(" ", ""));
    await page.getByRole("searchbox").press("Enter");
    await page.locator("#filters").getByText("초급").click();
    const link = page.locator(
      `.song[href="/score?id=${id}&difficulty=beginner"]`,
    );
    await link.click();
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    for (const name of ["초급", "중급", "고급"] as const) {
      await page.locator(".levels button").filter({ hasText: name }).click();
      await page.locator(".heading small").filter({ hasText: name }).waitFor();
      assert.equal(await page.locator(".wide .measure").count(), bars);
      assert.equal(await page.locator(".hand").count(), 0);
      assert.equal(await page.locator(".staff:not(:has(.measure))").count(), 0);
      assert.equal(await page.locator(".staff [d*='Infinity']").count(), 0);
      const score = gradeResponse.parse(
        await read(
          `${id}/arrangements/${grades[name]}?revision=${song.revision}`,
        ),
      );
      for (const [mark, count] of Object.entries(expectedMarks(song, score))) {
        assert.equal(
          await page.locator(`.wide ${mark}`).count(),
          count,
          `${title} ${name} ${mark}`,
        );
        seen.set(mark, (seen.get(mark) ?? 0) + count);
      }
      if (id === "horizon" && name === "초급") {
        assert.equal(
          await page.locator(".wide .measure").first().locator(".rest").count(),
          1,
        );
        await page.screenshot({ path: ".next/score3.png" });
      }
      const pdf = await page.pdf({ preferCSSPageSize: true });
      const pages =
        pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length ?? 0;
      assert.ok(pages > 1);
      await page.setViewportSize({ width: 375, height: 820 });
      assert.equal(
        await page.locator(".compact .measure:visible").count(),
        bars,
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const last = page.locator(".compact .measure").last();
      assert.equal(await last.getAttribute("aria-label"), `${bars}마디로 이동`);
      assert.equal(await last.locator('path[stroke-width="5"]').count(), 1);
      await last.click();
      assert.equal(
        Number(await page.getByLabel("재생 위치").inputValue()),
        bars - 1,
      );
      if (name === "고급" && id === "oort")
        await page.screenshot({ path: ".next/mobile3.png" });
      console.log(title, name, bars, pages, "pages OK");
      await page.setViewportSize({ width: 1280, height: 900 });
    }
    await page.reload();
    await page.locator(".heading small").filter({ hasText: "고급" }).waitFor();
  }
  await page.goto(`${base}/score?id=unknown`);
  await page.getByRole("alert").filter({ hasText: "공개된 악보" }).waitFor();
  assert.deepEqual(errors, []);
  if (checkV4)
    for (const mark of [
      ".crescendo",
      ".rim",
      ".ghost",
      ".accent",
      ".subdivision-32",
    ])
      assert.ok(seen.get(mark), `${mark} 표기가 있는 곡이 없습니다`);
  console.log(checkV4 ? "V4 PASS" : "V3 PASS");
} finally {
  await browser.close();
}
