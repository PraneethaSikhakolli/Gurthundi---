// Paid integration tests. Only use built-in study material.
import assert from "node:assert/strict";
import { api, key } from "../server/sarvam.js";
import { languages, matchesScript } from "../public/js/core.js";
import { samples } from "../public/js/samples.js";

assert(key(), "Set SARVAM_API_KEY before running live checks.");
const args = process.argv.slice(2);
const requested = args.filter((arg) => arg !== "--full");
const passage =
  "A message is divided into smaller packets. Each packet contains the destination address. Routers forward packets along different paths. Packets can arrive in a different order. The receiving system uses sequence numbers to put the packets back in order.";

async function spokenLesson(lang, text) {
  const lesson = await api("lesson", { lang, text });
  for (const field of ["explanation", "question", "answer"])
    assert(matchesScript(lesson[field], lang), field);
  const { audio, mime } = await api("listen", { lang, text: lesson.answer });
  const { text: reply } = await api("voice", { lang, audio, mime });
  assert(matchesScript(reply, lang), "transcript");
  const result = await api("grade", { lang, ...lesson, reply });
  assert(matchesScript(result.feedback, lang), "feedback");
  assert(result.correct, "Spoken answer rejected");
}

async function storyQuiz(lang) {
  const story = await api("story", { lang, text: passage });
  assert(
    !story.reference,
    "Study passage misclassified as a reference document",
  );
  const facts = story.scenes.map((s) => s.excerpt);
  assert.deepEqual(facts, passage.split(/(?<=\.) /));
  for (const s of story.scenes)
    assert(matchesScript(s.body, lang) && matchesScript(s.meaning, lang));
  const { questions } = await api("questions", { lang, facts });
  assert(questions.length > 0);
  for (const q of questions) {
    assert(matchesScript(q.question, lang), "question script");
    assert(matchesScript(q.answer, lang), "answer script");
  }
  const q = questions[0];
  assert((await api("grade", { lang, ...q, reply: q.answer })).correct);
  assert(!(await api("grade", { lang, ...q, reply: "I don’t know" })).correct);
}

for (const lang of requested.length ? requested : Object.keys(languages)) {
  assert(Object.hasOwn(languages, lang), "Unknown language code");
  const tests = [[samples[1].title, () => spokenLesson(lang, samples[1].text)]];
  if (args.includes("--full")) {
    tests.push([samples[0].title, () => spokenLesson(lang, samples[0].text)]);
    tests.push(["Story and recall", () => storyQuiz(lang)]);
  }
  for (const [name, run] of tests) {
    try {
      await run();
      console.log("PASS", lang, name);
    } catch (error) {
      console.error("FAIL", lang, name, error.message);
      process.exitCode = 1;
    }
  }
}
