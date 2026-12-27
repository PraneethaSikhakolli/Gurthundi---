// Opt in only. Uses real Sarvam credits with one built-in passage.
import assert from "node:assert/strict";
import { api, key } from "../server/sarvam.js";
import { languages } from "../public/js/core.js";
import { samples } from "../public/js/samples.js";

assert(key(), "Set SARVAM_API_KEY before running live checks.");
const scripts = {
  "te-IN": /\p{Script=Telugu}/u,
  "hi-IN": /\p{Script=Devanagari}/u,
  "ta-IN": /\p{Script=Tamil}/u,
  "kn-IN": /\p{Script=Kannada}/u,
  "ml-IN": /\p{Script=Malayalam}/u,
  "mr-IN": /\p{Script=Devanagari}/u,
  "bn-IN": /\p{Script=Bengali}/u,
  "gu-IN": /\p{Script=Gujarati}/u,
  "pa-IN": /\p{Script=Gurmukhi}/u,
  "od-IN": /\p{Script=Oriya}/u,
};
const requested = process.argv.slice(2);
for (const lang of requested.length ? requested : Object.keys(scripts)) {
  try {
    assert(scripts[lang], "Use a language code from README.");
    const lesson = await api("lesson", { lang, text: samples[1].text });
    for (const field of ["explanation", "question", "answer"])
      assert.match(lesson[field], scripts[lang]);
    const { audio, mime } = await api("listen", { lang, text: lesson.answer });
    const { text: reply } = await api("voice", { lang, audio, mime });
    assert.match(reply, scripts[lang]);
    const result = await api("grade", { lang, ...lesson, reply });
    assert.match(result.feedback, scripts[lang]);
    assert(result.correct, "Spoken answer rejected");
    console.log("PASS", languages[lang], lang, lesson.question);
  } catch (error) {
    console.error("FAIL", lang, error.message);
    process.exitCode = 1;
  }
}
