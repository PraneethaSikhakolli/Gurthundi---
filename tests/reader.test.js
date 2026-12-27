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
    if (url.endsWith("/job/parse")) {
      assert.equal(opts.body.get("file").type, "image/jpeg");
      return Response.json({ job_id: "test" });
    }
    if (url.endsWith("/test/status"))
      return Response.json({ status: "completed" });
    if (url.endsWith("/test/results"))
      return Response.json({
        documents: [{ pages: [{ page_num: 1, blocks: [{ text: page }] }] }],
      });
    if (url.endsWith("/speech-to-text")) {
      assert.equal(opts.body.get("language_code"), "te-IN");
      assert.equal(opts.body.get("model"), "saaras:v4");
      return Response.json({ transcript: "చక్కెర" });
    }
    const b = JSON.parse(opts.body);
    switch (b.model) {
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
  const { text } = await api("scan", {
    image: "data:image/jpeg;base64,/9j/2Q==",
  });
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

import { splitSections } from "../public/js/input.js";
import { parseDocument } from "../server/document.js";
test("Document AI preserves reading order and rejects incomplete jobs", async (t) => {
  const image = "data:application/pdf;base64,JVBERi0xLjQ=";
  const pages = [
    {
      page_num: 2,
      blocks: [
        { layout_tag: "section-title", text: "Roots" },
        { text: "Water enters here." },
      ],
    },
    {
      page_num: 1,
      blocks: [
        { reading_order: 2, text: "Leaves use light." },
        { reading_order: 1, text: "Leaves" },
      ],
    },
  ];
  let status = "completed";
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url.endsWith("parse")) {
      assert.equal(opts.body.get("language"), "te-IN");
      assert.equal(opts.body.get("file").type, "application/pdf");
      return Response.json({ job_id: "sample" });
    }
    return Response.json(
      url.endsWith("status") ? { status } : { documents: [{ pages }] },
    );
  });
  assert.deepEqual(splitSections(await parseDocument(image, "te-IN", "key")), [
    "Leaves\nLeaves use light.",
    "Roots\nWater enters here.",
  ]);
  status = "partially_completed";
  await assert.rejects(parseDocument(image, "te-IN", "key"), /pages/);
  await assert.rejects(parseDocument(image.slice(0, -6), "te-IN", "key"));
});
test("Section selection keeps long excerpts within the generation budget", () => {
  const text = "a".repeat(5999) + "🌱" + "b".repeat(6020);
  const parts = splitSections(text);
  assert.equal(parts.join(""), text);
  assert.ok(parts.every((x) => x.length <= 6000 && x.isWellFormed()));
  assert.deepEqual(splitSections("Chapter 1\nLeaves.\nChapter 2\nRoots."), [
    "Chapter 1\nLeaves.",
    "Chapter 2\nRoots.",
  ]);
});
