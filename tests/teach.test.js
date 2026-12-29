import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../server/sarvam.js";
import { validResponse } from "../public/domain/contracts.js";
import { saveMissedIdeas } from "../public/ui/teach.js";

test("teach route grades strictly against source and drops ungrounded citations", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "mock-key";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });

  const source =
    "Trees cool streets by shading pavement. Leaves also release water vapour through evaporation, which absorbs heat from the air.";

  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              remembered: ["Trees shade pavement to reduce heat."],
              missed: [
                {
                  idea: "Evaporation from leaves cools the air.",
                  sourceSentence:
                    "Leaves also release water vapour through evaporation, which absorbs heat from the air.",
                },
                {
                  idea: "Hallucinated claim.",
                  sourceSentence: "Roots generate electricity underground.",
                },
              ],
              encouragement: "Nice start — try adding how leaves cool the air!",
            }),
          },
        },
      ],
    }),
  );

  const res = await api("teach", {
    lang: "en-IN",
    source,
    explanation: "Trees provide shade on hot streets.",
  });
  assert.equal(validResponse("teach", res), true);
  assert.equal(res.remembered.length, 1);
  assert.equal(res.missed.length, 1);
  assert.match(res.missed[0].sourceSentence, /evaporation/);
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
