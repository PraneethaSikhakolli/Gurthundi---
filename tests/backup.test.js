import test from "node:test";
import assert from "node:assert/strict";
import { exportBackup, parseBackup, newCard } from "../public/storage/library.js";
import { readingBadges } from "../public/domain/study.js";

test("Full backup round-trips readings, cards, streaks, badges, and garden customization", () => {
  const card = newCard({
    word: "Evaporation",
    sentence: "Evaporation cools the surrounding air.",
    meaning: "Liquid turning into vapour.",
    lang: "en-IN",
    source: "City Trees",
  });
  card.reviews = [{ day: "2026-12-27", right: 1, total: 1 }];
  const log = {
    "2026-12-27": { ms: 65000, finished: 1, right: 2, total: 2, reached: true },
    "2026-12-28": { ms: 70000, finished: 0, right: 1, total: 1 },
    "2026-12-29": { ms: 62000, finished: 1, right: 3, total: 3 },
  };
  const json = exportBackup(
    {
      reads: [{ id: "r-1", title: "City Trees", text: "Sample", lang: "en-IN" }],
      cards: [card],
      days: ["2026-12-27", "2026-12-28", "2026-12-29"],
      log,
      position: { id: "r-1", slide: 0, scroll: 120 },
    },
    { readGoal: 12, gardenStyle: { sky: "night", trees: "bamboo" } },
  );
  const restored = parseBackup(json);
  assert.deepEqual(restored.cards, [card]);
  assert.equal(restored.readGoal, 12);
  assert.deepEqual(restored.log, log);
  assert.equal(restored.reads.length, 1);
  assert.equal(restored.cards[0].word, "Evaporation");
  assert.deepEqual(readingBadges(restored.log), [3]);
  assert.deepEqual(restored.gardenStyle, { sky: "night", trees: "bamboo" });
  assert.equal(restored.position.id, "r-1");
});

test("parseBackup rejects malformed or unrelated JSON safely", () => {
  assert.throws(() => parseBackup('{"version":1,"cards":[]}'), /backup/);
  assert.throws(() => parseBackup("not-json"));
});
