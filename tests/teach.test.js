import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../server/sarvam.js";
import { validResponse } from "../public/domain/contracts.js";
import { saveMissedIdeas } from "../public/ui/teach.js";
import { readings } from "../public/domain/samples.js";

const explanation = "Trees give us shade. They block sunlight, so the ground stays cooler.";
const source = readings[0].text;

function mockReview(t, checks, extra = []) {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "mock-key";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });

  const requests = [];
  const facts = [
    { idea: "Shade blocks sunlight.", sourceId: 3 },
    { idea: "Roots take up water.", sourceId: 5 },
    { idea: "Evaporation cools the air.", sourceId: 7 },
  ];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const data = JSON.parse(JSON.parse(options.body).messages[1].content);
    requests.push(data);

    const result = data.passage ? { facts } : {
      matches: checks.flatMap((answerId, i) => answerId ? [{ answerId, ideaId: i + 1 }] : []).concat(extra),
      remembered: ["Roots take up water."],
    };
    return Response.json({ choices: [{ message: { content: JSON.stringify(result) } }] });
  });
  return requests;
}

test("shade-only answer earns only its own words, even with invented model praise", async (t) => {
  const requests = mockReview(t, [2, 0, 0]);
  const res = await api("teach", { lang: "en-IN", source, explanation });
  assert.equal(validResponse("teach", res), true);
  assert.deepEqual(Object.keys(requests[0]), ["passage"]);
  assert.equal(requests.length, 2);
  for (const check of requests.slice(1)) {
    assert.deepEqual(Object.keys(check), ["studentAnswer", "ideas"]);
    assert.equal(check.studentAnswer.map(x => x.text).join(" "), explanation);
  }
  assert.deepEqual(res.remembered, ["They block sunlight, so the ground stays cooler."]);
  assert.equal(res.missed.length, 2);
  assert.match(res.missed[0].sourceSentence, /^Roots/);
  assert.match(res.missed[1].sourceSentence, /evaporation/);
  assert.ok(res.missed.every(x => source.includes(x.sourceSentence)));
});

test("reject a passage ID outside the answer instead of scoring it", async (t) => {
  mockReview(t, [5, 0, 0]);
  await assert.rejects(api("teach", { lang: "en-IN", source, explanation }), { status: 502 });
});

test("questions cannot earn credit even if the grader selects them", async (t) => {
  mockReview(t, [1, 0, 0]);
  const result = await api("teach", { lang: "en-IN", source, explanation: "Do trees block sunlight?" });
  assert.deepEqual(result.remembered, []);
  assert.equal(result.missed.length, 3);
});

test("a skipped answer cannot earn points", async (t) => {
  mockReview(t, [1, 1, 1]);
  const res = await api("teach", { lang: "en-IN", source, explanation: "I don’t know." });
  assert.deepEqual(res.remembered, []);
  assert.equal(res.missed.length, 3);
});

test("one Telugu answer sentence cannot count twice", async (t) => {
  mockReview(t, [1, 1, 0]);
  const reply = "చెట్లు నీడ ఇస్తాయి.";
  const res = await api("teach", { lang: "en-IN", source, explanation: reply });
  assert.deepEqual(res.remembered, [reply]);
  assert.equal(res.missed.length, 2);
});

test("one spoken sentence can recall two ideas without credit for the third", async (t) => {
  const requests = mockReview(t, [1, 0, 2]);
  const source = readings[0].text + " Compare the two streets.";
  const reply = "Trees give shade, and water evaporating from their leaves cools the air.";
  const res = await api("teach", { lang: "en-IN", source, explanation: reply });
  assert.deepEqual(res.remembered, [
    "Trees give shade",
    "water evaporating from their leaves cools the air.",
  ]);
  assert.deepEqual(res.missed.map(f => f.idea), ["Roots take up water."]);
  assert.ok(res.remembered.every(text => reply.includes(text)));
  await api("teach", { lang: "en-IN", source, explanation: reply });
  assert.equal(requests.filter(r => r.passage).length, 1);
});

test("a combined question is not two affirmative statements", async (t) => {
  mockReview(t, [1, 0, 1]);
  const reply = "Do trees give shade, and do leaves release water?";
  const res = await api("teach", { lang: "en-IN", source, explanation: reply });
  assert.deepEqual(res.remembered, []);
});

test("an explicit denial cannot be cited for positive shade credit", async (t) => {
  mockReview(t, [1, 0, 2]);
  const reply = "Trees do not give shade. Water evaporating from leaves cools the air.";
  const res = await api("teach", { lang: "en-IN", source, explanation: reply });
  assert.deepEqual(res.remembered, ["Water evaporating from leaves cools the air."]);
  assert.equal(res.missed.length, 2);
});

test("a retry keeps its signed facts and rejects altered or cross-passage criteria", async (t) => {
  const requests = mockReview(t, [1, 0, 2]);
  const input = { source, lang: "en-IN", explanation };
  const { rubric } = await api("teach", input);
  const reply = "Trees give shade, and water evaporating from their leaves cools the air.";
  requests.length = 0;
  const retry = await api("teach", { ...input, explanation: reply, rubric });
  assert.deepEqual(retry.rubric, rubric);
  assert.equal(retry.remembered.length, 2);
  assert.equal(requests.length, 1);
  await assert.rejects(api("teach", { ...input, source: "Another passage.", rubric }), { status: 400 });
  const changed = structuredClone(rubric);
  changed.facts[0].idea = "Invented fact";
  await assert.rejects(api("teach", { ...input, rubric: changed }), { status: 400 });
  assert.equal(requests.length, 1);
});

test("several statements about one fact cannot inflate the score", async (t) => {
  mockReview(t, [1, 0, 0], [{ answerId: 2, ideaId: 1 }]);
  const result = await api("teach", { source, explanation, lang: "en-IN" });
  assert.deepEqual(result.remembered, ["Trees give us shade."]);
  assert.equal(result.missed.length, 2);
});

test("saveMissedIdeas saves deduplicated concept cards", () => {
  const missed = [
    {
      idea: "Evaporation cools surrounding air.",
      sourceSentence:
        "Leaves also release water vapour through evaporation, which absorbs heat from the air.",
    },
  ];
  const first = saveMissedIdeas([], missed, {
    lang: "en-IN",
    title: "City Trees",
    readingId: "r-1",
  });
  assert.equal(first.added, 1);
  assert.equal(first.cards.length, 1);

  const second = saveMissedIdeas(first.cards, missed, {
    lang: "en-IN",
    title: "City Trees",
    readingId: "r-1",
  });
  assert.equal(second.added, 0);
  assert.equal(second.cards.length, 1);
});

test("validResponse rejects malformed teach payloads", () => {
  assert.equal(
    validResponse("teach", {
      remembered: ["ok"],
      missed: [{ idea: "missing source" }],
      encouragement: "keep going",
    }),
    false,
  );
});
