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
