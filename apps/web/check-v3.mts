import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const base = "http://127.0.0.1:3147";
const checkV4 = process.argv.includes("--v4");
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
  for (const [id, title, bars] of [
    ["horizon", "사건의 지평선", 123],
    ["486", "비밀번호 486", 131],
    ["oort", "오르트구름", 110],
  ] as const) {
    await page.goto(base);
    if (checkV4) {
      const detail = await page.request.get(`${base}/api/v1/songs/${id}`);
      assert.equal((await detail.json()).schemaVersion, 2);
    }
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
    for (const name of ["초급", "중급", "고급"]) {
      await page.locator(".levels button").filter({ hasText: name }).click();
      await page.locator(".heading small").filter({ hasText: name }).waitFor();
      assert.equal(await page.locator(".wide .measure").count(), bars);
      assert.equal(await page.locator(".hand").count(), 0);
      assert.equal(await page.locator(".staff:not(:has(.measure))").count(), 0);
      assert.equal(await page.locator(".staff [d*='Infinity']").count(), 0);
      if (checkV4) {
        if (id === "horizon")
          await page
            .locator(".wide .crescendo")
            .first()
            .waitFor({ state: "attached" });
        if (id === "486" && name !== "초급")
          await page
            .locator(".wide .diminuendo")
            .first()
            .waitFor({ state: "attached" });
        if (name === "고급" && id !== "486") {
          await page
            .locator(".wide .subdivision-32")
            .first()
            .waitFor({ state: "attached" });
          await page
            .locator(".wide .rim")
            .first()
            .waitFor({ state: "attached" });
        }
        if (name === "고급")
          await page
            .locator(".wide .ghost")
            .first()
            .waitFor({ state: "attached" });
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
  console.log(checkV4 ? "V4 PASS" : "V3 PASS");
} finally {
  await browser.close();
}
