import test from "node:test";
import assert from "node:assert/strict";
import { examples } from "../public/js/examples.js";
import { storyPage } from "../public/js/story.js";
const page = (slide) =>
  storyPage(
    { ...examples[2], slide },
    (a) => a,
    (s) => s,
  );
test("Five slides expose just the active scene and correct controls", () => {
  for (let i = 0; i < 5; i++) {
    const html = page(i);
    assert.equal(html.match(/class="scene" hidden/g).length, 4);
    assert.equal(html.includes("prevSlide"), i > 0);
    assert.equal(html.includes("nextSlide"), i < 4);
    assert.equal(html.includes("beginQuiz"), i === 4);
    assert.ok(html.includes("listen"));
  }
});
test("Every active scene has its verbatim source and real roles", () => {
  for (const item of examples)
    item.scenes.forEach((s, slide) => {
      const html = storyPage(
        { ...item, slide },
        (a) => a,
        (s) => s,
      );
      assert.ok(item.text.includes(s.excerpt));
      assert.ok(html.includes("<blockquote>" + s.excerpt + "</blockquote>"));
      for (const c of item.cast) assert.ok(html.includes(c.role));
    });
});
import { sampleQuestions, localGrade, blanks } from "../public/js/study.js";
test("All six local quizzes accept the expected answers and reject unrelated text", () => {
  for (const item of examples) {
    const qs = sampleQuestions(item);
    assert.ok(qs.length >= 3 && qs.length <= 5);
    qs.forEach((q, i) => {
      assert.ok(localGrade(item, i, q.answer), q.answer);
      assert.equal(localGrade(item, i, "xyz"), false);
    });
    assert.equal(blanks(item).length, 5);
  }
  assert.equal(localGrade(examples[2], 2, "less room for haemoglobin"), false);
});
import { studyPlan, due, startRound, complete } from "../public/js/study.js";
test("Reviews stay anchored to first study, missed items return tomorrow", () => {
  const p = studyPlan("2026-12-25");
  assert.deepEqual(p.dates, [
    "2026-12-26",
    "2026-12-28",
    "2027-01-01",
    "2027-01-08",
  ]);
  complete(p, { ...startRound(p, 5, "2026-12-25"), missed: [2] });
  assert.equal(p.done, 0);
  const r = startRound(p, 5, due(p));
  assert.deepEqual(r.queue, [2, 0, 1, 3, 4]);
  complete(p, { ...r, missed: [1] });
  assert.equal(due(p), "2026-12-27");
  assert.deepEqual(startRound(p, 5, due(p)).queue, [1]);
  for (let n = 1; n <= 4; n++) {
    assert.ok(complete(p, startRound(p, 5, due(p))));
    assert.equal(p.done, n);
  }
  assert.equal(due(p), undefined);
});
test("Missed practice cannot earn a scheduled review, skips preserve all progress", () => {
  const p = studyPlan("2026-01-01");
  complete(p, startRound(p, 4, due(p)));
  complete(p, { ...startRound(p, 4, "2026-01-02"), missed: [3] });
  assert.equal(due(p), "2026-01-03");
  assert.equal(complete(p, startRound(p, 4, due(p))), false);
  assert.equal(p.done, 1);
  complete(p, startRound(p, 4, "2026-03-01"));
  assert.equal(due(p), "2026-03-02");
  assert.equal(p.done, 2);
});
import { schedulePanel, syncDates } from "../public/js/study.js";
test("Dashboard and saved recall count survive refresh and demo changes stay isolated", () => {
  const item = {
    ...examples[2],
    sample: true,
    label: "Blood cells",
    plan: studyPlan("2026-01-01"),
  };
  for (let n = 0; n < 2; n++)
    complete(item.plan, startRound(item.plan, 5, due(item.plan)));
  syncDates(item);
  item.demo = structuredClone(item.plan);
  complete(item.demo, startRound(item.demo, 5, due(item.demo)));
  const view = schedulePanel(
    JSON.parse(JSON.stringify(item)),
    (a) => a,
    (s) => s,
    "2026-01-04",
  );
  assert.match(view, /Blood cells · 2 of 4 reviews done/);
  assert.match(view, /Demo · 3 of 4 reviews done/);
  assert.deepEqual(item.days, ["2026-01-08"]);
});
import { rewardMap } from "../public/js/study.js";
test("A successful review opens one new location, failure never removes it", () => {
  const p = studyPlan("2026-01-01");
  const draw = (i) => rewardMap({ ...examples[i], sample: true }, p, (s) => s);
  assert.doesNotMatch(draw(2), /Lung Port/);
  complete(p, startRound(p, 5, due(p)));
  assert.match(draw(2), /Lung Port/);
  assert.doesNotMatch(draw(0), /Bodyville/);
  complete(p, { ...startRound(p, 5, "2026-05-02"), missed: [1] });
  assert.equal(p.done, 1);
  assert.match(draw(2), /Lung Port/);
});
import { demoButton } from "../public/js/study.js";
test("Both Bodyville editions support a complete local study and demo without a network", () => {
  assert.match(
    demoButton((a) => a),
    /bodyville/,
  );
  for (const i of [2, 4]) {
    const item = examples[i],
      p = studyPlan("2026-12-25");
    const qs = sampleQuestions(item);
    for (let n = 0; n < 4; n++) {
      const run = startRound(p, qs.length, due(p));
      run.missed = run.queue.filter((j) => !localGrade(item, j, qs[j].answer));
      complete(p, run);
    }
    assert.match(
      rewardMap({ ...item, sample: true }, p, (s) => s),
      /Muscle Town/,
    );
  }
});

import { spellingHint } from "../public/js/study.js";
test("Minor spelling slips keep credit without guessing short answers", () => {
  for (const reply of ["plateleys", "Platleets", "plateletsz", "plateets"]) {
    assert.ok(spellingHint(reply, "Platelets"), reply);
  }
  for (const reply of [
    "plasma",
    "plate",
    "not platelets",
    "platelets",
    "plateleys and plasma",
  ]) {
    assert.equal(spellingHint(reply, "platelets"), false);
  }
  assert.equal(spellingHint("R1a2", "R1a1"), false);
  assert.equal(spellingHint("134", "135"), false);
});
import { illustration } from "../public/js/scenes.js";
test("Each chapter illustrates five distinct concepts and moving elements", () => {
  for (const item of examples) {
    const art = item.scenes.map((_, i) => illustration(item, i, 1));
    assert.equal(new Set(art).size, 5, item.title);
    assert.ok(art.every((svg, i) => svg !== illustration(item, i, 0)));
  }
});

import { bodyville } from "../public/js/bodyville.js";
test("The reader shows Hindi content under English labels and retains original evidence", () => {
  const chapter = bodyville("hi-IN");
  for (const [slide, scene] of chapter.scenes.entries()) {
    const html = storyPage(
      { ...chapter, slide },
      () => "",
      (s) => s,
    );
    const [reading, original] = html.split("<details>");
    assert.ok(reading.includes(chapter.title));
    assert.ok(reading.includes("Source · 0" + (slide + 1)));
    assert.ok(
      reading.includes("<blockquote>" + scene.meaning + "</blockquote>"),
    );
    assert.ok(reading.includes("Character key"));
    assert.ok(reading.includes("यानी…"));
    for (const { name, role } of chapter.cast)
      assert.ok(reading.includes(name) && reading.includes(role));
    assert.ok(original.includes(scene.excerpt));
  }
});

import { biologyPractice } from "../public/js/study.js";
import { languages, matchesScript } from "../public/js/core.js";
test("Switching Bodyville language retains platelets for both old and new review queues", () => {
  for (const lang of Object.keys(languages)) {
    const short = biologyPractice(lang, 3),
      full = biologyPractice(lang, 5);
    assert.deepEqual(short.questions[2], full.questions[4]);
    assert.equal(full.facts.length, 5);
    for (const pack of [short, full])
      pack.questions.forEach((q, index) => {
        assert.ok(
          matchesScript(q.question, lang) && matchesScript(q.answer, lang),
          lang,
        );
        assert.ok(
          localGrade({ ...pack, topic: "Biology" }, index, q.answer),
          lang,
        );
      });
  }
});

test("Telugu occurrence counts accept native digits but reject conflicting numbers", () => {
  const item = { topic: "History", lang: "te-IN" };
  const questions = sampleQuestions(item);
  const index = questions.length - 1;
  assert.match(questions[index].question, /ఎన్నిసార్లు/);
  assert.ok(localGrade(item, index, "౧౩౫ సార్లు"));
  assert.equal(localGrade(item, index, "135 లేదా 136"), false);
  assert.equal(localGrade(item, index, "135 గుర్రాలు"), false);
});
test("A shorter verified quiz does not serve a nonexistent missed question", () => {
  const round = startRound(
    { ...studyPlan("2026-12-12"), missed: [4], retry: "2026-12-15" },
    3,
    "2026-12-18",
  );
  assert.deepEqual(round.queue, [0, 1, 2]);
});
