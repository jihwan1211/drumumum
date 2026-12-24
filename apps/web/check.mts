import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { positions } from "@/constants";

const samples = process.env.DRUMLY_SAMPLE_DIR ?? "../../samples";
mkdirSync(samples, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1320, height: 900 },
    deviceScaleFactor: 0.8,
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  // A deterministic catalog exercises the UI even on an empty local database.
  const demo = {
    songId: "demo",
    title: "한 페이지가 될 수 있게",
    artist: "DAY6",
    bpm: 125.0875,
    difficulties: ["beginner", "middle", "advanced"],
  };
  await page.route("**/api/v1/songs**", (route) => {
    const u = new URL(route.request().url());
    if (u.pathname.endsWith("/demo"))
      return route.fulfill({
        json: {
          ...demo,
          revision: 1,
          schemaVersion: 2,
          timeSignature: [4, 4],
          barCount: 5,
          parts: ["A", "B"],
          shortBars: [{ bar: 2, beats: 2 }],
        },
      });
    if (u.pathname.includes("/arrangements/"))
      return route.fulfill({
        json: {
          songId: "demo",
          revision: 1,
          arrangementType: "solo-kit",
          difficulty: u.pathname.split("/").pop(),
          events: [
            {
              bar: 2,
              step: 4,
              code: "D",
              articulation: "D",
              note: 51,
              velocity: 90,
            },
            {
              bar: 5,
              step: 3,
              code: "K",
              articulation: "K",
              note: 36,
              velocity: 90,
            },
          ],
        },
      });
    return route.fulfill({ json: { items: [demo], nextCursor: null } });
  });
  await page.goto("http://127.0.0.1:3147", { waitUntil: "networkidle" });
  const search = page.getByRole("searchbox");
  await search.pressSequentially("day6");
  await page.getByRole("heading", { name: "‘day6’ 검색 결과" }).waitFor();
  assert.ok(await search.evaluate((el) => el === document.activeElement));
  await search.clear();
  await page.getByRole("heading", { name: "전체 악보" }).waitFor();
  await page.locator('.meta a[href*="difficulty=beginner"]').waitFor();
  await page.locator(".mark").first().click();
  await page.getByRole("link", { name: "내 악보함" }).click();
  await page.waitForURL("**/saved");
  await page.getByRole("heading", { name: "내 악보함" }).waitFor();
  await page.locator(".song").waitFor();
  assert.equal(await page.locator(".song").count(), 1);
  assert.match(await page.locator(".song-tempo").innerText(), /125\.1 BPM/);
  await page.locator(".song-tempo").click();
  assert.equal(await page.locator("#value").innerText(), "125.1 BPM");
  await page.getByRole("button", { name: "메트로놈 시작" }).click();
  await page.locator(".beats .on").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Drumly 홈" }).click();
  await page.getByRole("heading", { name: "전체 악보" }).waitFor();
  await page.locator(".song").click();
  await page.getByRole("heading", { name: demo.title }).waitFor();
  await page.locator(".levels button").filter({ hasText: "고급" }).click();
  await page.locator(".heading small").filter({ hasText: "고급" }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get("difficulty"), "advanced");
  await page.reload();
  await page.locator(".heading small").filter({ hasText: "고급" }).waitFor();
  assert.equal(await page.locator(".wide .measure").count(), 5);
  assert.equal(await page.locator(".compact .measure").count(), 5);
  assert.equal(await page.locator(".staff:empty").count(), 0);
  // The opening 4/4, the short 2/4 bar and the return to 4/4.
  assert.deepEqual(await page.locator(".wide .meter").allTextContents(), [
    "44",
    "24",
    "44",
  ]);
  assert.equal(
    await page
      .locator(".wide .measure")
      .nth(1)
      .locator(`g[transform^="translate(0 ${positions.D})"]`)
      .count(),
    1,
  );
  const tempo = page.getByRole("spinbutton", { name: "연습 BPM" });
  assert.match(await page.locator(".heading strong").innerText(), /= 125\.1$/);
  assert.equal(await tempo.inputValue(), "125.1");
  assert.ok(
    await tempo.evaluate(
      (el: HTMLInputElement) =>
        el.validity.valid && el.scrollWidth <= el.clientWidth,
    ),
  );
  await tempo.press("ArrowUp");
  assert.equal(await tempo.inputValue(), "126.1");
  await page.getByTitle("원곡 템포로 복원 (125.1 BPM)").click();
  assert.equal(await tempo.inputValue(), "125.1");
  await page.unroute("**/api/v1/songs**");
  await page.getByRole("link", { name: "악보 뷰어" }).click();
  await page.getByRole("heading", { name: "Midnight Drive" }).waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.screenshot({ path: ".next/check.png" });
  for (const name of ["초급", "중급", "고급"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.locator("small").filter({ hasText: name }).waitFor();
    const pdf = await page.pdf({
      preferCSSPageSize: true,
      path: `${samples}/${name}.pdf`,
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
  const repeat = page.locator(".repeat-mode");
  const selectRange = async () => {
    assert.equal(await repeat.getAttribute("aria-label"), "반복 안 함");
    await repeat.click();
    assert.equal(await repeat.getAttribute("aria-label"), "전체 반복");
    await repeat.click();
    assert.equal(await repeat.getAttribute("aria-label"), "구간 반복");
  };
  const measure = (bar: number) =>
    page.getByRole("button", { name: bar + "마디 선택", exact: true });
  await selectRange();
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
  await selectRange();
  await measure(2).click();
  await measure(5).click();
  assert.equal(await page.locator(".compact [data-loop]").count(), 4);
  await measure(2).click();
  await measure(3).click();
  assert.equal(await page.locator(".compact [data-loop]").count(), 2);
  await page.screenshot({ path: ".next/mobile-loop.png" });
  const endLoop = page.getByRole("button", { name: "반복 종료", exact: true });
  await endLoop.click();
  assert.equal(await repeat.getAttribute("aria-pressed"), "false");
  await selectRange();
  await measure(2).click();
  await repeat.click();
  assert.equal(await page.locator(".loop-banner").count(), 0);
  assert.equal(await page.locator("[data-loop]").count(), 0);
  await page.getByRole("link", { name: "필인 연습" }).click();
  await page.getByRole("heading", { name: "필인 연습" }).waitFor();
  assert.equal(await page.locator(".tools .print").count(), 0);
  assert.equal(await tempo.inputValue(), "70");
  const hands = page.getByRole("button", { name: "손 순서", exact: true });
  assert.equal(await page.locator(".hand").count(), 0);
  await hands.click();
  assert.equal(
    (await page.locator("#line0 .compact .hand").allTextContents()).join(""),
    "RRL",
  );
  assert.equal(
    await page
      .locator("#line0 .compact .measure")
      .first()
      .locator(".hand")
      .count(),
    0,
  );
  await hands.click();
  assert.equal(await page.locator(".hand").count(), 0);
  await hands.click();
  assert.equal(
    await page.locator(".levels button[aria-pressed=true]").innerText(),
    "Lv.1",
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  for (const name of ["Lv.1", "Lv.2", "Lv.3", "Lv.4"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.locator("small").filter({ hasText: name }).waitFor();
    const firstHands = (
      await page.locator("#line0 .compact .hand").allTextContents()
    ).join("");
    if (name === "Lv.1") assert.equal(firstHands, "RRL");
    if (name === "Lv.3")
      assert.equal(
        (await page.locator("#line1 .compact .hand").allTextContents()).join(
          "",
        ),
        "RLRLRL",
      );
    const rows = page.locator(".exercise");
    assert.equal(await rows.count(), 12);
    assert.equal(await page.locator(".compact .measure").count(), 24);
    assert.equal(await page.locator(".wide .measure").count(), 24);
    assert.deepEqual(
      await rows.evaluateAll((items) =>
        items.map((row) =>
          Array.from(
            row.querySelectorAll("button"),
            (button) => button.textContent,
          ),
        ),
      ),
      Array.from({ length: 12 }, (_, i) => [
        "한 줄 반복",
        i < 3 ? "마지막 마디 반복" : "필인만 반복",
      ]),
    );
  }
  for (const name of ["한 줄 반복", "마지막 마디 반복", "필인만 반복"]) {
    const button = page.getByRole("button", { name, exact: true }).first();
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "false");
    assert.equal(await endLoop.count(), 0);
    assert.equal(await page.locator("[data-loop]").count(), 0);
  }
  await page.getByRole("button", { name: "마지막 마디 반복" }).first().click();
  assert.equal(await position.inputValue(), "1");
  assert.equal(await page.locator(".compact [data-loop]").count(), 1);
  await endLoop.waitFor();
  await page.getByTitle("재생", { exact: true }).click();
  await waitForBar(1.82, 2);
  await waitForBar(1, 1.3);
  await page.getByTitle("일시정지").click();
  await page
    .locator("#line3")
    .getByRole("button", { name: "필인만 반복" })
    .click();
  assert.equal(await position.inputValue(), "7");
  await page.setViewportSize({ width: 1320, height: 900 });
  await page
    .locator("#line6")
    .getByRole("button", { name: "필인만 반복" })
    .click();
  assert.equal(await position.inputValue(), "13");
  assert.equal(await page.locator(".wide [data-loop]").count(), 1);
  await page.getByRole("button", { name: "한 줄 반복" }).nth(6).click();
  assert.equal(await position.inputValue(), "12");
  assert.equal(await page.locator(".wide [data-loop]").count(), 2);
  await page.getByTitle("재생", { exact: true }).click();
  await waitForBar(12.1, 13);
  await endLoop.click();
  assert.equal(await repeat.getAttribute("aria-pressed"), "false");
  await waitForBar(12.25, 13);
  await tempo.fill("85");
  await tempo.press("Enter");
  const clickTrack = page.getByTitle("메트로놈");
  await clickTrack.click();
  await page.getByRole("button", { name: "한 줄 반복" }).nth(1).click();
  await waitForBar(2.1, 3);
  await page.getByRole("button", { name: "Lv.4" }).click();
  assert.equal(await repeat.getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Lv.2" }).click();
  await page.getByTitle("재생", { exact: true }).waitFor();
  assert.equal(await position.inputValue(), "0");
  assert.equal(await repeat.getAttribute("aria-pressed"), "false");
  assert.equal(await page.locator("[data-loop]").count(), 0);
  assert.equal(await tempo.inputValue(), "85");
  assert.equal(await clickTrack.getAttribute("aria-pressed"), "true");
  await page.getByTitle("재생", { exact: true }).click();
  await waitForBar(0.1, 1);
  const shuffle = page.getByRole("button", { name: "랜덤 필인", exact: true });
  const labels = () => page.locator(".exercise .part").allTextContents();
  const original = await labels();
  await shuffle.click();
  const checkRandom = async (mode: string, enabled = true) => {
    assert.equal(await shuffle.getAttribute("aria-pressed"), String(enabled));
    assert.equal(await repeat.getAttribute("aria-label"), mode);
  };
  await checkRandom("전체 반복");
  await page.getByRole("button", { name: "Lv.3" }).click();
  await checkRandom("전체 반복");
  await page.getByRole("button", { name: "Lv.2" }).click();
  await checkRandom("전체 반복");
  assert.equal(await position.inputValue(), "0");
  const rowLoop = page.getByRole("button", { name: "한 줄 반복" }).first();
  await rowLoop.click();
  await checkRandom("구간 반복");
  await rowLoop.click();
  await checkRandom("전체 반복");
  await repeat.click();
  await checkRandom("구간 반복");
  await repeat.click();
  await checkRandom("반복 안 함", false);
  await rowLoop.click();
  await shuffle.click();
  await checkRandom("구간 반복");
  await endLoop.click();
  await checkRandom("전체 반복");
  await page.getByTitle("재생", { exact: true }).click();
  await tempo.fill("240");
  await tempo.press("Enter");
  await page
    .locator("#line11")
    .getByRole("button", { name: "필인만 반복" })
    .click();
  await waitForBar(23.6, 24);
  await waitForBar(23, 23.5);
  assert.deepEqual(await labels(), original);
  await endLoop.click();
  await checkRandom("전체 반복");
  await waitForBar(23.5, 24);
  await waitForBar(0, 0.6);
  const changed = await labels();
  assert.equal(
    (await page.locator("#line0 .wide .hand").allTextContents()).join(""),
    "RLRLRLRL",
  );
  assert.equal(changed.length, 12);
  changed.forEach((label, i) => {
    assert.notEqual(label, original[i]);
    assert.equal(label.split("→")[0], original[i].split("→")[0]);
  });
  await shuffle.click();
  assert.equal(await repeat.getAttribute("aria-label"), "전체 반복");
  await page
    .locator(".wide")
    .getByLabel("24마디로 이동", { exact: true })
    .click();
  await waitForBar(23.5, 24);
  await waitForBar(0, 0.6);
  assert.deepEqual(await labels(), changed);
  await repeat.click();
  await page.getByText("악보에서 시작 마디를 선택하세요").waitFor();
  await repeat.click();
  assert.equal(await repeat.getAttribute("aria-label"), "반복 안 함");
  await page
    .locator(".wide")
    .getByLabel("24마디로 이동", { exact: true })
    .click();
  await page.getByTitle("재생", { exact: true }).waitFor();
  assert.deepEqual(await labels(), changed);
  await page.getByRole("link", { name: "악보 뷰어" }).click();
  await page.getByRole("heading", { name: "Midnight Drive" }).waitFor();
  assert.equal(await tempo.inputValue(), "104");
  assert.equal(await page.getByRole("button", { name: "인쇄" }).count(), 1);
  assert.equal(await shuffle.count(), 0);
  assert.equal(await hands.count(), 0);
  const layout = () =>
    page.evaluate(() => {
      return ["nav a[href='/']", "nav a[href='/fills']", ".toolbar", "h1"].map(
        (selector) => {
          const el = document.querySelector(selector);
          if (!el) throw new Error(selector);
          const { top, height } = el.getBoundingClientRect();
          return [top, height];
        },
      );
    });
  for (const width of [375, 430, 810, 1320]) {
    await page.setViewportSize({ width, height: 900 });
    const viewer = await layout();
    await page.getByRole("link", { name: "필인 연습" }).click();
    await page.getByRole("heading", { name: "필인 연습" }).waitFor();
    assert.deepEqual(await layout(), viewer, String(width));
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("link", { name: "악보 뷰어" }).click();
    await page.getByRole("heading", { name: "Midnight Drive" }).waitFor();
    assert.deepEqual(await layout(), viewer);
  }
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
