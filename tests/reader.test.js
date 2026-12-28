import { api } from "../server/sarvam.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { local, schedule, languages, readingMode } from "../public/js/core.js";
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
  mockKey(t);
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
        if (JSON.parse(b.messages[1].content).rows)
          return response(
            JSON.stringify({ checks: [{ supported: true, quote: "Trees" }] }),
          );
        return response(
          JSON.stringify(
            b.messages[1].content.includes("reply")
              ? { correct: true, feedback: "Good" }
              : {
                  title: "Trees",
                  explanation: page,
                  question: "చెట్లు ఏమిస్తాయి?",
                  answer: "చక్కెర",
                },
          ),
        );
      case "sarvam-translate:v1":
        assert.equal(b.target_language_code, "hi-IN");
        return Response.json({
          translated_text: b.input.endsWith("?") ? "पेड़ क्या देते हैं?" : "चीनी",
        });
      case "bulbul:v3":
        return Response.json({
          audios: [
            "UklGRgAAAABXQVZFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
          ],
        });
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
    "UklGRgAAAABXQVZFAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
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
    if (input.rows)
      result = { checks: [{ supported: true, quote: "One more fact." }] };
    else if (input.passage) {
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

test("documents and short notes do not become five-scene stories", async (t) => {
  mockKey(t);
  const cv =
    "Dev Kumar\ndev@example.org\nEducation\nDegree in CS\nSkills\nJava and Python\nExperience\nSoftware developer.";
  assert.equal(readingMode(cv), "reference");
  assert.deepEqual(await api("story", { text: cv }), { reference: true });
  assert.equal(readingMode("Invoice #1234\nTotal 1200"), "reference");
  assert.equal(readingMode("How do cells get oxygen?"), "brief");
  assert.equal(readingMode("Plants use water. ".repeat(6)), "brief");
  assert.equal(
    readingMode(
      "Leaves absorb sunlight. Plants take up water. Roots anchor plants. Stems carry water. Flowers attract pollinators.",
    ),
    "story",
  );
  assert.equal(
    readingMode(
      "కణాలు ఆక్సిజన్ తీసుకుంటాయి. ఊపిరితిత్తులు గాలిని తీసుకుంటాయి. రక్తం ఆక్సిజన్ మోస్తుంది. గుండె రక్తాన్ని పంపుతుంది. కండరాలు పని చేస్తాయి.",
    ),
    "story",
  );
});

test("English slide retries mixed scripts and keeps exact English evidence", async (t) => {
  mockKey(t);
  let calls = 0;
  const cast = [
    { name: "Ravi", role: "Student" },
    { name: "Maya", role: "Teacher" },
  ];
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    const content = JSON.stringify({
      title: "The sun",
      cast,
      heading: calls === 1 ? "ఎండ" : "Summer",
      body: "Ravi and Maya went outside.",
      labels: ["ఆకాశం", "Sun"],
    });
    return Response.json({ choices: [{ message: { content } }] });
  });
  const excerpt = "The Earth travels around the Sun.";
  const result = await api("slide", {
    lang: "en-IN",
    title: "ఎండ",
    cast,
    body: "కథ",
    heading: "ఒక రోజు",
    excerpt,
    labels: ["ఆకాశం", "ఎండ"],
  });
  assert.equal(calls, 2);
  assert.equal(result.scene.heading, "Summer");
  assert.equal(result.scene.meaning, excerpt);
  assert.equal(result.scene.labels, undefined);
});

function mockKey(t) {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "mock-key";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
}
