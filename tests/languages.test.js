import { test } from "node:test";
import assert from "node:assert/strict";
import { bodyville } from "../public/js/bodyville.js";
import { languages, local } from "../public/js/core.js";
import { messages } from "../public/js/messages.js";
import { sampleQuestions, localGrade } from "../public/js/study.js";
import { narration } from "../public/js/story.js";
import { illustration } from "../public/js/scenes.js";

for (const lang of Object.keys(languages)) {
  test(lang + " has a five-scene offline reading and a working quiz", () => {
    const item = bodyville(lang);
    assert.equal(item.lang, lang);
    assert.equal(item.scenes.length, 5);
    if (lang !== "en-IN") {
      assert.deepEqual(
        Object.keys(messages[lang]),
        Object.keys(messages["te-IN"]),
      );
      for (const label of Object.values(messages[lang]))
        assert.ok(label.trim() && !/[<>"]/.test(label));
    }
    for (const scene of item.scenes) {
      assert.ok(item.text.includes(scene.excerpt));
      if (lang !== "en-IN")
        assert.ok(scene.meaning && scene.meaning !== scene.excerpt);
      const audio = narration(scene, lang);
      assert.ok(audio.startsWith(scene.body));
      assert.ok(audio.endsWith(scene.meaning || scene.excerpt));
    }
    const questions = item.questions || sampleQuestions(item);
    assert.ok(questions.length >= 3 && questions.length <= 5);
    questions.forEach(({ question, answer }, i) => {
      assert.ok(question && answer);
      assert.ok(localGrade(item, i, answer + "!"));
      assert.ok(!localGrade(item, i, "unrelated"));
    });
  });
}

test("RAG, water and general diagrams animate without trusting model markup", () => {
  const draw = (excerpt, visual, t) =>
    illustration(
      {
        text: excerpt,
        scenes: [{ heading: "<svg onload='x'>", excerpt, visual }],
      },
      0,
      t,
    );
  const search = "It looks up external sources like documents or databases.";
  const water = "Water vapour rises into the air.";
  const generic = "Heat moves from the warm surface to cooler air.";
  const visual = ["__proto__", "page", "flow", "<script>", "& cool"];
  for (const [text, data] of [
    [search, null],
    [water, visual],
    [generic, visual],
    [generic, [null]],
    [generic, undefined],
  ]) {
    assert.notEqual(draw(text, data, 0), draw(text, data, 1));
    assert.doesNotMatch(
      draw(text, data, 1),
      /<script>|<svg onload|undefined|NaN/,
    );
  }
  assert.equal(draw(search, visual, 1), draw(search, null, 1));
  assert.notEqual(draw(search, null, 1), draw(water, null, 1));
  assert.match(draw(generic, visual, 1), /&lt;script>/);
});
test("Punctuation alone cannot start a lesson", () =>
  assert.throws(() => local("................"), /words/));

import { api } from "../server/sarvam.js";
import { nativeNames, matchesScript } from "../public/js/core.js";
test("Document AI and transliteration route every supported language", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "test";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  let expected;
  t.mock.method(globalThis, "fetch", async (url, { body }) => {
    if (url.endsWith("/parse")) {
      assert.equal(body.get("language"), expected);
      return Response.json({ job_id: "sample" });
    }
    if (url.endsWith("/status")) return Response.json({ status: "completed" });
    if (url.endsWith("/results"))
      return Response.json({
        documents: [
          {
            pages: [
              {
                page_num: 1,
                blocks: [
                  { text: (nativeNames[expected] || "English").repeat(7) },
                ],
              },
            ],
          },
        ],
      });
    assert.equal(JSON.parse(body).target_language_code, expected);
    return Response.json({
      transliterated_text: nativeNames[expected] || "English",
    });
  });
  for (expected of Object.keys(languages)) {
    const { text } = await api("scan", {
      lang: expected,
      image: "data:application/pdf;base64,JVBERi0xLjQ=",
    });
    assert.ok(matchesScript(text, expected));
    const result = await api("transliterate", {
      lang: expected,
      text: "namaste",
    });
    assert.ok(matchesScript(result.text, expected));
  }
  expected = "en-IN";
  assert.equal(
    (
      await api("transliterate", {
        lang: expected,
        sourceLang: "te-IN",
        text: "తెలుగు",
      })
    ).text,
    "telugu",
  );
  await assert.rejects(
    api("transliterate", { lang: "hi-IN", text: "x".repeat(1001) }),
  );
});
import { romanizeTelugu } from "../server/telugu.js";
test("Roman Telugu keeps word order, English and punctuation, without translation", () => {
  assert.equal(
    romanizeTelugu(
      "తెలుగు లిపి (Telugu text) మీరు టైప్ చేయడానికి, ఫాంట్లు చూడటానికి లేదా సందేశాలు రాయడానికి ఉపయోగపడే ప్రధాన సాధనాలు ఇక్కడ ఉన్నాయి:",
    ),
    "telugu lipi (Telugu text) meeru taip cheyadaaniki, phaantlu choodataaniki ledaa sandeshaalu raayadaaniki upayogapade pradhaana saadhanaalu ikkada unnaayi:",
  );
});

test("Translated review restores question order and rejects wrong-script feedback", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "test";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  const translations = {
    "Who?": "कौन?",
    Plants: "पौधे",
    "What?": "क्या?",
    Water: "पानी",
    "Plants absorb water.": "पौधे पानी लेते हैं।",
  };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.endsWith("/translate"))
      return Response.json({
        translated_text: translations[JSON.parse(opts.body).input],
      });
    return Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({ correct: true, feedback: "Good!" }),
          },
        },
      ],
    });
  });
  const data = {
    lang: "hi-IN",
    facts: Array(5).fill("Plants absorb water."),
    questions: [
      { question: "Who?", answer: "Plants" },
      { question: "What?", answer: "Water" },
    ],
  };
  const pack = await api("questions", data);
  assert.equal(pack.questions[0].answer, "पौधे");
  assert.equal(
    (await api("grade", { ...pack.questions[0], lang: "hi-IN", reply: "पौधे" }))
      .feedback,
    "",
  );
  translations.Water = "Water";
  await assert.rejects(api("questions", data));
});
