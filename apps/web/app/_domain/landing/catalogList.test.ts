import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import QueryProvider from "@/_components/QueryProvider";
import CatalogListController from "@/_domain/landing/controller/CatalogListController";
import CatalogBoundaryView from "@/_domain/landing/view/CatalogBoundaryView";

const dom = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {
  window: dom.window,
  document: dom.window.document,
  IS_REACT_ACT_ENVIRONMENT: true,
});
const container = dom.window.document.getElementById("root")!;
const page = (songId: string, nextCursor: string | null) =>
  Response.json({
    items: [
      {
        songId,
        title: songId,
        artist: "A",
        bpm: 100,
        difficulties: ["middle"],
      },
    ],
    nextCursor,
  });

test("목록 오류는 경계가 처리하고 추가 조회 오류는 기존 목록을 유지한다", async (t) => {
  t.mock.method(console, "error", () => {});
  const calls: string[] = [];
  const pending: ((response: Response) => void)[] = [];
  t.mock.method(globalThis, "fetch", (url: string) => {
    calls.push(url);
    return new Promise<Response>((resolve) => pending.push(resolve));
  });
  const respond = (response: Response) =>
    act(async () => {
      pending.shift()!(response);
      await new Promise((done) => setTimeout(done, 20));
    });
  const click = (text: string) =>
    act(async () => {
      const button = Array.from(container.querySelectorAll("button")).find(
        (b) => b.textContent === text,
      );
      assert.ok(button, `${text} 버튼이 없습니다`);
      button.click();
    });
  const titles = () =>
    Array.from(container.querySelectorAll("strong"), (el) => el.textContent);
  const root = createRoot(container);
  const list = createElement(CatalogListController, {
    query: "",
    level: "",
    bookmarkIds: [],
    onToggleBookmark: () => {},
    onOpenMetronome: () => {},
  });
  await act(async () =>
    root.render(
      createElement(
        QueryProvider,
        null,
        createElement(CatalogBoundaryView, null, list),
      ),
    ),
  );
  assert.ok(container.querySelector('[role="status"]'));
  await respond(new Response(null, { status: 500 }));
  assert.ok(container.querySelector('[role="alert"]'));

  await click("다시 시도");
  assert.ok(container.querySelector('[role="status"]'));
  await respond(page("first", "first"));
  assert.deepEqual(titles(), ["first"]);

  await click("악보 더 보기");
  await respond(new Response(null, { status: 500 }));
  assert.deepEqual(titles(), ["first"]);
  assert.ok(container.querySelector('[role="alert"]'));

  await click("다시 시도");
  await respond(page("second", null));
  assert.deepEqual(titles(), ["first", "second"]);
  assert.equal(container.querySelector('[role="alert"], .more'), null);
  assert.deepEqual(calls, [
    "/api/v1/songs?",
    "/api/v1/songs?",
    "/api/v1/songs?cursor=first",
    "/api/v1/songs?cursor=first",
  ]);
  act(() => root.unmount());
});
