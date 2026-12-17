import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("../../samples", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 900 },
    deviceScaleFactor: 0.8,
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto("http://127.0.0.1:3147", { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({ path: ".next/check.png" });
  for (const name of ["초급", "중급", "고급"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.locator("small").filter({ hasText: name }).waitFor();
    const pdf = await page.pdf({
      preferCSSPageSize: true,
      path: "../../samples/" + name + ".pdf",
    });
    assert.equal(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length, 1);
  }
  const position = page.getByLabel("재생 위치");
  assert.equal(await page.locator(".tools button").count(), 2);
  for (const [key, bar] of [
    ["Enter", 2],
    ["Space", 3],
  ] as const) {
    await page
      .locator(".wide")
      .getByLabel(bar + "마디로 이동", { exact: true })
      .press(key);
    assert.equal(Number(await position.inputValue()), bar - 1);
  }
  const tempo = page.getByRole("spinbutton", { name: "연습 BPM" });
  assert.equal(await tempo.inputValue(), "104");
  await tempo.fill("80");
  await tempo.press("Enter");
  assert.equal(await page.locator(".total").innerText(), "01:12");
  await tempo.fill("0");
  await tempo.press("Tab");
  assert.equal(await tempo.inputValue(), "80");
  for (const title of ["메트로놈"]) {
    const toggle = page.getByTitle(title);
    await toggle.click();
    assert.equal(await toggle.getAttribute("aria-pressed"), "true");
  }
  await page
    .locator(".wide")
    .getByLabel("5마디로 이동", { exact: true })
    .click();
  await page.getByTitle("재생", { exact: true }).click();
  await page.waitForFunction(
    () =>
      Number(
        document.querySelector<HTMLInputElement>('input[type="range"]')?.value,
      ) > 4.1,
  );
  await page.getByTitle("1 BPM 높이기").click();
  assert.equal(await tempo.inputValue(), "81");
  await page.getByRole("button", { name: "초급", exact: true }).click();
  await page.locator("small").filter({ hasText: "초급" }).waitFor();
  assert.equal(await page.locator(".wide .cursor").count(), 1);
  await page.getByTitle("일시정지").click();
  assert.ok(Number(await position.inputValue()) > 4.1);
  await page.getByTitle("처음으로").click();
  assert.equal(await position.inputValue(), "0");
  const repeat = page.getByRole("button", { name: "구간 반복", exact: true });
  const measure = (bar: number) =>
    page.getByRole("button", { name: bar + "마디 선택", exact: true });
  await repeat.click();
  await measure(5).press("Enter");
  await measure(4).press("Space");
  assert.equal(await position.inputValue(), "3");
  assert.equal(await page.locator(".wide [data-loop]").count(), 2);
  assert.equal(await page.getByText("다시 선택").count(), 0);
  await measure(3).click();
  await page.getByText("3마디 선택 · 끝 마디를 선택하세요").waitFor();
  await measure(3).click();
  assert.equal(await page.locator(".wide [data-loop]").count(), 1);
  await tempo.fill("300");
  await tempo.press("Enter");
  await page.getByTitle("재생", { exact: true }).click();
  const waitForBar = (low: number, high: number) =>
    page.waitForFunction(
      ([lo, hi]) => {
        const value = Number(
          document.querySelector<HTMLInputElement>("input[type=range]")?.value,
        );
        return value >= lo && value < hi;
      },
      [low, high],
    );
  await waitForBar(2.5, 3);
  await waitForBar(2, 2.45);
  await page.getByTitle("일시정지").click();
  await repeat.click();
  assert.equal(await page.locator("[data-loop]").count(), 0);
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.equal(await page.getByText("채보 기준", { exact: true }).count(), 0);
  await page.getByText("악보 읽는 법", { exact: true }).first().click();
  await page.locator("dialog .legend").waitFor();
  await page.getByTitle("닫기").click();
  await page.getByRole("button", { name: "악보 읽는 법" }).click();
  await page.keyboard.press("Escape");
  await page
    .locator(".compact")
    .getByLabel("4마디로 이동", { exact: true })
    .click();
  assert.equal(await position.inputValue(), "3");
  await page.getByTitle("원곡 템포로 복원", { exact: false }).click();
  assert.equal(await tempo.inputValue(), "104");
  assert.ok(
    await page
      .locator("aside")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await repeat.click();
  await measure(2).click();
  await measure(5).click();
  assert.equal(await page.locator(".compact [data-loop]").count(), 4);
  await measure(2).click();
  await measure(3).click();
  assert.equal(await page.locator(".compact [data-loop]").count(), 2);
  await page.screenshot({ path: ".next/mobile-loop.png" });
  assert.equal(await page.locator(".loop-banner button").count(), 0);
  await repeat.click();
  assert.equal(await repeat.getAttribute("aria-pressed"), "false");
  await repeat.click();
  await measure(2).click();
  await repeat.click();
  assert.equal(await page.locator(".loop-banner").count(), 0);
  assert.equal(await page.locator("[data-loop]").count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
