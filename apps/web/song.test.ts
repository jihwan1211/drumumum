import test from "node:test";
import assert from "node:assert/strict";
import song from "./app/song.json" with { type: "json" };

test("곡 구조", () => {
  assert.ok(Number.isFinite(song.bpm) && song.bpm > 0);
  assert.ok(
    song.parts.length > 0 &&
      song.parts.every((s) => typeof s === "string" && s.trim()),
  );
  assert.deepEqual(
    song.levels.map((l) => l.name),
    ["초급", "중급", "고급"],
  );
});
song.levels.forEach(({ name, bars }, level) =>
  test(name, () => {
    assert.equal(bars.length, song.parts.length * 4);
    bars.forEach((bar, index) => {
      const msg = name + " " + (index + 1) + "마디";
      assert.equal(bar.length, 4, msg);
      let previous = 0;
      for (const beat of bar) {
        const hits = beat.split(" ");
        assert.ok([1, 2, 4].includes(hits.length), msg);
        if (level === 0) assert.ok(hits.length <= 2 && !/[OG]/.test(beat), msg);
        if (level === 1)
          assert.ok(!beat.includes("G") && previous + hits.length < 8, msg);
        previous = hits.length;
        for (const hit of hits) {
          assert.match(hit, /^[HOCSGTFK]+$/, msg);
          assert.equal(new Set(hit).size, hit.length, msg);
          assert.ok(
            hit.replace("K", "").length <= 2 &&
              !/H.*O|O.*H|S.*G|G.*S/.test(hit),
            msg,
          );
        }
      }
      if (!level) assert.ok((bar.join("").match(/K/g) || []).length <= 3, msg);
    });
  }),
);
