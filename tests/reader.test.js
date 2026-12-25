import { api } from "../server/sarvam.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { local, schedule, languages } from "../public/js/core.js";
test("Calendar days cross year boundary, early practice preserves schedule", () => {
  const i = schedule({}, "2026-12-29");
  assert.deepEqual(schedule(i, "2026-12-29").days, [
    "2026-12-30",
    "2027-01-01",
    "2027-01-05",
  ]);
  for (const d of ["2026-12-30", "2027-01-01", "2027-01-05"]) schedule(i, d);
  assert.deepEqual(i.days, []);
});
test("Missed reviews cannot be cleared in one sitting", () => {
  const i = schedule({}, "2026-12-25");
  schedule(i, "2027-01-04");
  assert.deepEqual(schedule(i, "2027-01-04").days, [
    "2027-01-05",
    "2027-01-09",
  ]);
});
test("Local recall hides answer", () => {
  const i = local("Remembering requires effort.");
  assert.equal(i.answer, "Remembering");
  assert.ok(!i.question.includes(i.answer));
  assert.equal(Object.keys(languages).length, 11);
});
test("Sarvam request flow with mock responses only", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "mock-key";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  const page = "Trees supply sugars to fungi.";
  const response = (content) =>
    Response.json({ choices: [{ message: { content } }] });
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    assert.equal(opts.headers["api-subscription-key"], "mock-key");
    if (url.endsWith("/speech-to-text")) {
      assert.equal(opts.body.get("language_code"), "te-IN");
      assert.equal(opts.body.get("model"), "saaras:v4");
      return Response.json({ transcript: "చక్కెర" });
    }
    const b = JSON.parse(opts.body);
    switch (b.model) {
      case "gemma4":
        assert.ok(
          b.messages[0].content[1].image_url.url.startsWith("data:image/"),
        );
        return response(page);
      case "sarvam-105b":
        return response(
          JSON.stringify(
            b.messages[1].content.includes("reply")
              ? { correct: true, feedback: "Good" }
              : {
                  title: "Trees",
                  explanation: page,
                  question: "What do trees give?",
                  answer: "చక్కెర",
                },
          ),
        );
      case "sarvam-translate:v1":
        assert.equal(b.target_language_code, "hi-IN");
        return Response.json({ translated_text: "चीनी" });
      case "bulbul:v3":
        return Response.json({ audios: ["YWJj"] });
      default:
        throw Error("Unexpected request");
    }
  });
  const lang = "te-IN";
  const { text } = await api("scan", { image: "data:image/jpeg;base64,YWJj" });
  assert.equal(text, page);
  const lesson = await api("lesson", { text, lang });
  assert.equal(lesson.answer, "చక్కెర");
  assert.equal((await api("lesson", { text, lang: "hi-IN" })).answer, "चीनी");
  assert.equal(
    (await api("listen", { text: lesson.question, lang })).audio,
    "YWJj",
  );
  const { text: reply } = await api("voice", { audio: "YWJj", lang });
  assert.equal((await api("grade", { ...lesson, lang, reply })).correct, true);
  await assert.rejects(api("listen", { lang: "xx", text }));
});

test("each topic is taught separately and recall sees only the explanations", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "mock-key";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  const text =
    "First topic 95\n\n" +
    "This is a longer paragraph with evidence. ".repeat(5) +
    "\n\nSecond topic\n\nOne more fact.";
  const paragraphs = ["Evidence for one.", "Evidence for two."];
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    const input = JSON.parse(JSON.parse(opts.body).messages[1].content);
    let result;
    if (input.passage) {
      const second = input.passage.startsWith("Second topic");
      if (!second) assert(!input.passage.includes("Second topic"));
      result = { explanation: paragraphs[second ? 1 : 0] };
    } else {
      assert.deepEqual(input, { explanation: paragraphs });
      result = {
        title: "Two topics",
        question: "Which evidence?",
        answer: paragraphs[1],
      };
    }
    return Response.json({
      choices: [{ message: { content: JSON.stringify(result) } }],
    });
  });
  const result = await api("lesson", { text, lang: "en-IN" });
  assert.equal(result.answer, paragraphs[1]);
  assert.equal(result.explanation, paragraphs.join("\n\n"));
});
