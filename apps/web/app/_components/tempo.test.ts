import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";

test("소수 BPM은 한 자리로 보여 주고 원래 값은 직접 바꿀 때만 달라진다", async () => {
  const dom = new JSDOM('<div id="root"></div>');
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  // React decides how to handle input events when it loads, so the DOM comes first.
  const { act, createElement } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { default: TempoView } = await import("@/_components/TempoView");

  const container = dom.window.document.getElementById("root");
  assert.ok(container);
  const root = createRoot(container);
  const originalBpm = 86.10833333333333;
  let bpm = originalBpm;
  const onChangeBpm = (value: number) => {
    bpm = value;
  };
  const render = () =>
    act(() =>
      root.render(createElement(TempoView, { bpm, originalBpm, onChangeBpm })),
    );
  render();
  const input = container.querySelector("input");
  const [down, up, restore] = container.querySelectorAll("button");
  assert.ok(input);
  const setValue = Object.getOwnPropertyDescriptor(
    dom.window.HTMLInputElement.prototype,
    "value",
  )?.set;
  const press = (key: string, typed?: string) => {
    act(() => input.focus());
    if (typed !== undefined)
      act(() => {
        setValue?.call(input, typed);
        input.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
      });
    act(() => {
      input.dispatchEvent(
        new dom.window.KeyboardEvent("keydown", { key, bubbles: true }),
      );
    });
    render();
  };
  const click = (button: HTMLButtonElement) => {
    act(() => button.click());
    render();
  };

  assert.equal(input.value, "86.1");
  assert.ok(input.validity.valid);
  assert.equal(restore.title, "원곡 템포로 복원 (86.1 BPM)");
  press("Enter");
  press("Escape", "120");
  assert.equal(bpm, originalBpm);
  assert.ok(restore.disabled);

  press("ArrowUp");
  assert.equal(bpm, originalBpm + 1);
  assert.equal(input.value, "87.1");
  press("ArrowDown", "100");
  assert.equal(bpm, 99);
  press("Enter", "90.54");
  assert.equal(bpm, 90.5);
  for (const rejected of ["301", "29", ""]) press("Enter", rejected);
  assert.equal(bpm, 90.5);
  assert.equal(input.value, "90.5");

  click(restore);
  assert.equal(bpm, originalBpm);
  press("Enter", "30.5");
  click(down);
  assert.equal(bpm, 30);
  assert.ok(down.disabled);
  press("Enter", "299.5");
  click(up);
  assert.equal(bpm, 300);
  act(() => root.unmount());
});
