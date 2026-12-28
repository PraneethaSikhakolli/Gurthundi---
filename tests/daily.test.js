import test from "node:test";
import assert from "node:assert/strict";
import {
  chunks,
  wordCount,
  scheduleCard,
  metrics,
  blank,
  dueCards,
  shift,
} from "../public/domain/study.js";
import {
  library,
  saveCard,
  newCard,
  removeCard,
  importCards,
  csv,
} from "../public/storage/library.js";
import { httpError, call } from "../providers/sarvam/client.js";
function memory(data = {}) {
  const map = new Map(Object.entries(data));
  return {
    getItem: (k) => map.get(k),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}
const input = {
  word: "bank",
  sentence: "The bank of the river.",
  meaning: "The shore",
  lang: "en-IN",
};
test("SM-2 advances from the actual review day and only surfaces due cards", () => {
  let c = newCard(input, "2026-12-30");
  for (const n of [1, 3, 7, 18]) {
    const day = c.due;
    c = scheduleCard(c, 4, day);
    assert.equal(c.due, shift(day, n));
    assert.deepEqual(dueCards([c], day), []);
    assert.deepEqual(dueCards([c], c.due), [c]);
  }
  const missed = scheduleCard(c, 1, "2027-03-01");
  assert.equal(missed.due, "2027-03-02");
  assert.equal(scheduleCard(missed, 1, missed.due).failures, 2);
  assert.ok(missed.ease < c.ease);
});
test("chunking balances section boundaries, preserves punctuation and Indic words", () => {
  assert.deepEqual(chunks("  "), []);
  for (const count of [2, 150, 300, 301, 459, 611, 1093, 9000]) {
    const text = Array.from({ length: count }, (_, i) =>
      i % 18 ? "నది" : "bank.",
    ).join(" ");
    const parts = chunks(text);
    assert.equal(parts.join(" "), text);
    for (const p of parts)
      assert.ok(wordCount(p) <= 300 && (count < 150 || wordCount(p) >= 150));
  }
  assert.equal(blank(input.sentence, "bank"), "The _____ of the river.");
});
test("only sustained reading builds the streak and the next target", () => {
  const log = {};
  for (let n = 0; n < 7; n++)
    log[shift("2026-12-28", -n)] = {
      ms: 62000,
      spanMs: 62000,
      spans: 2,
      words: 200,
    };
  assert.deepEqual(metrics(log, "2026-12-28"), {
    streak: 7,
    words: 1400,
    average: 31000,
    suggested: 15,
  });
});
test("legacy words and progress migrate once and survive reload", () => {
  const storage = memory({
    reads: JSON.stringify([
      { title: "Rivers", text: input.sentence, words: [input] },
    ]),
    days: '["2026-12-27"]',
    readingLog: '{"today":{"ms":23}}',
  });
  const db = library(storage);
  assert.equal(db.data.cards[0].sentence, input.sentence);
  assert.deepEqual(library(storage).data, db.data);
  assert.equal(storage.getItem("reads"), undefined);
  assert.equal(db.data.log.today.ms, 23);
});
test("save, deduplicate, remove and undo preserve later additions", () => {
  const first = newCard(input),
    second = newCard({ ...input, word: "river" });
  const cards = saveCard([first], first);
  assert.equal(cards.length, 1);
  const change = removeCard(cards, first.id);
  assert.deepEqual(change.cards, []);
  assert.deepEqual(change.undo([second]), [first, second]);
});
test("clear is one atomic write and rolls back on quota failure", () => {
  const s = memory();
  const db = library(s);
  db.patch({
    reads: [{ title: "Chapter" }],
    cards: [newCard(input)],
    days: ["2026-12-27"],
  });
  const before = db.data,
    write = s.setItem;
  s.setItem = () => {
    throw Error("full");
  };
  assert.throws(() => db.clear());
  assert.deepEqual(db.data, before);
  assert.deepEqual(library(s).data, before);
  s.setItem = write;
  db.clear();
  assert.deepEqual(library(s).data, library(memory()).data);
});
test("import rejects invalid decks and CSV neutralises spreadsheet formulas", () => {
  const a = newCard({ ...input, source: "=SUM(A1)" });
  const deck = JSON.stringify({ version: 1, cards: [a] });
  assert.equal(importCards(deck, [a]).length, 1);
  assert.equal(importCards(deck, [])[0].word, "bank");
  assert.throws(() => importCards(deck.replace("en-IN", "xyz"), []));
  assert.match(csv([a]), /'=SUM/);
});
test("auth, quota and throttling stay distinct and are not retried", async (t) => {
  assert.equal(httpError(403).code, "AUTH");
  assert.equal(httpError(402).code, "QUOTA");
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 429 }),
  );
  await assert.rejects(call("translate", {}, { token: "test" }), {
    code: "RATE_LIMIT",
  });
  assert.equal(mock.mock.callCount(), 1);
});

import { reviewCard } from "../public/domain/study.js";
import { route } from "../server/route.js";
test("practice counts two failures without consuming a scheduled interval", () => {
  const card = scheduleCard(newCard(input), 4, "2026-12-27");
  const first = reviewCard(card, false, true);
  const second = reviewCard(first, false, true);
  assert.equal(second.failures, 2);
  assert.equal(second.due, card.due);
  assert.equal(second.reps, 1);
  assert.equal(reviewCard(second, true, true).failures, 0);
  assert.equal(
    blank("A bank is near a banked road.", "bank"),
    "A _____ is near a banked road.",
  );
});
test("a stale tab cannot restore deleted data on its next timer tick", () => {
  const s = memory();
  const first = library(s);
  first.patch({ cards: [newCard(input)] });
  const second = library(s);
  first.clear();
  assert.throws(() => second.patch({ log: {} }), /another tab/);
  assert.equal(library(s).data.cards.length, 0);
});
test("local and hosted routes return typed input errors without reflecting secrets", async () => {
  for (const local of [false, true]) {
    const result = await route(
      {
        url: "/api/sense",
        headers: {
          "content-type": "application/json",
          origin: "https://other.test",
          host: "app.test",
        },
        method: "POST",
        body: { secret: "private-test-value" },
      },
      local,
    );
    assert.equal(result.status, 400);
    assert.equal(result.body.code, "INVALID_INPUT");
    assert.ok(result.body.requestId);
    assert.ok(!JSON.stringify(result).includes("private-test-value"));
  }
});
import { validResponse } from "../public/domain/contracts.js";
test("invalid or missing fields fail closed before saving", () => {
  assert.equal(
    validResponse("grade", { correct: "yes", feedback: "ok" }),
    false,
  );
  assert.equal(validResponse("sense", { english: "Liquid water" }), false);
  assert.equal(validResponse("questions", { questions: [] }), false);
  assert.equal(
    validResponse("summary", {
      summary: "Water turns to vapour.",
      anchor: "Water",
    }),
    true,
  );
  assert.equal(validResponse("story", { reference: true }), true);
});

test("Recall anchors preserve the source script, case and sentence boundary", async () => {
  const { sourcePhrase } = await import("../providers/sarvam/study.js");
  const text = "Evaporation cools the air. Trees give shade.";
  assert.equal(sourcePhrase(text, " evaporation "), "Evaporation");
  assert.equal(sourcePhrase(text, "ఆవిరి"), null);
  assert.equal(sourcePhrase(text, "air. Trees"), null);
  assert.equal(sourcePhrase(text, "Tree"), null);
  assert.equal(sourcePhrase("A (B) value.", "(B)"), "(B)");
  assert.equal(sourcePhrase("నీరు ఆవిరి అవుతుంది.", "ఆవిరి"), "ఆవిరి");
});

import { termParts } from "../public/domain/study.js";
test("Only whole terms and phrases are marked and masked across scripts", () => {
  assert.equal(
    blank("Evaporation, evaporation and preevaporation.", "evaporation"),
    "_____, _____ and preevaporation.",
  );
  assert.equal(blank("నీటిలో", "నీటి"), "");
  assert.equal(blank("నీటి ఆవిరి, నీటి ఆవిరిలో", "నీటి ఆవిరి"), "_____, నీటి ఆవిరిలో");
  assert.equal(blank("जल  चक्र और जल चक्रवात", "जल चक्र"), "_____ और जल चक्रवात");
  assert.equal(termParts("C++ (C++)", "C++").length, 5);
});

import { whileSaving } from "../public/ui/focus.js";
test("Save key idea releases its loading state after both success and failure", async () => {
  const button = {
    setAttribute(k, v) {
      this[k] = v;
    },
    removeAttribute(k) {
      delete this[k];
    },
  };
  for (const failed of [true, false]) {
    const task = whileSaving(button, async () => {
      assert.equal(button["aria-busy"], "true");
      assert.equal(button.disabled, true);
      if (failed) throw Error("offline");
    });
    if (failed) await assert.rejects(task, /offline/);
    else await task;
    assert.equal(button.disabled, false);
    assert.equal(button["aria-busy"], undefined);
  }
});
test("Repeated saves retain the original word and review progress", () => {
  const value = {
    word: "evaporation",
    sentence: "This evaporation takes energy.",
    lang: "te-IN",
    meaning: "ఆవిరి కావడం",
  };
  const initial = { ...newCard(value), due: "2027-01-15" };
  let cards = [initial];
  for (let i = 0; i < 4; i++) cards = saveCard(cards, newCard(value));
  assert.deepEqual(cards, [initial]);
});
