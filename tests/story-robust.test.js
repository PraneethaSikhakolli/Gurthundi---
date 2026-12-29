import test from "node:test";
import assert from "node:assert/strict";
import { examples } from "../public/js/examples.js";
import { generateStory, storyModes } from "../server/story.js";
import { auditScenes } from "../providers/sarvam/prism.js";
import { storyContent, prismBadge } from "../public/js/story.js";
import { validResponse } from "../public/domain/contracts.js";

function verdict(rows) {
  return {
    checks: rows.map(({ allowed }) => ({
      supported: true,
      sourceId: allowed[0],
    })),
  };
}

test("auditScenes batches contradiction, grounding, and readability probabilities in one Prism call", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "mock-key";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });

  let callCount = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    callCount++;
    assert.ok(url.endsWith("/v2/systemone"));
    const body = JSON.parse(opts.body);
    assert.equal(body.model, "sarvam-prism");
    assert.equal(Object.keys(body.state).length, 5);
    assert.equal(Object.keys(body.questions).length, 15);
    const answers = {};
    for (let i = 1; i <= 5; i++) {
      answers[`scene${i}_contra`] = { type: "noul", noul: i === 3 ? 0.92 : 0.04 };
      answers[`scene${i}_ground`] = { type: "noul", noul: i === 3 ? 0.2 : 0.95 };
      answers[`scene${i}_clear`] = { type: "noul", noul: 0.88 };
    }
    return Response.json({ answers });
  });

  const rows = examples[0].scenes.map((scene) => ({
    source: scene.excerpt,
    scene,
  }));
  const scores = await auditScenes(rows);
  assert.equal(callCount, 1);
  assert.equal(scores.length, 5);
  assert.equal(scores[2].contradiction, 0.92);
  assert.equal(scores[2].grounded, 0.2);
  assert.equal(scores[0].readability, 0.88);
});

test("Surgical repair rewrites only the flagged scene while keeping other scenes intact", async () => {
  const sample = examples[0];
  let auditCalls = 0;
  let repairCalled = false;

  const chat = async (prompt, input) => {
    if (input.rows) return verdict(input.rows);
    if (input.repairsNeeded) {
      repairCalled = true;
      assert.deepEqual(
        input.repairsNeeded.map((r) => r.sceneNumber),
        [3],
      );
      return {
        repairs: [
          {
            sceneNumber: 3,
            heading: "Fixed horse clue",
            body: "Mira and Ravi checked the horse evidence in the source sentence carefully.",
          },
        ],
      };
    }
    if (input.bodies) return { bodies: input.bodies };
    return structuredClone(sample);
  };

  const audit = async () => {
    auditCalls++;
    return Array.from({ length: 5 }, (_, i) => ({
      contradiction: auditCalls === 1 && i === 2 ? 0.94 : 0.03,
      grounded: auditCalls === 1 && i === 2 ? 0.22 : 0.94,
      readability: 0.89,
    }));
  };

  const story = await generateStory(
    sample.text,
    "English",
    chat,
    true,
    null,
    { storyMode: "memory", audit },
  );
  assert.equal(repairCalled, true);
  assert.equal(auditCalls, 2);
  assert.equal(story.scenes[0].body, sample.scenes[0].body);
  assert.equal(story.scenes[2].heading, "Fixed horse clue");
  assert.equal(story.quality.arc, "memory");
  assert.equal(story.quality.verifier, "sarvam-prism");
  assert.equal(story.quality.scenes[2].repaired, true);
  assert.equal(story.quality.scenes[0].repaired, false);
  assert.equal(validResponse("story", story), true);
});

test("Story mode lenses inject distinct student storytelling briefs", async () => {
  const sentences = [
    "Plants capture sunlight through green leaves during daytime.",
    "Roots absorb water and dissolved minerals from soil.",
    "Water travels upward through narrow xylem tubes inside stems.",
    "Carbon dioxide enters tiny pores called stomata on leaves.",
    "Leaves combine water and gas into sugar for growth.",
  ];
  const text = sentences.join(" ");
  for (const mode of Object.keys(storyModes)) {
    let sawBrief = false;
    await generateStory(
      text,
      "English",
      async (prompt, input) => {
        if (input.numberedPassage)
          return {
            lines: [1, 2, 3, 4, 5],
            outline: sentences.map((_, i) => "Beat " + (i + 1)),
          };
        if (input.rows) return verdict(input.rows);
        if (input.bodies) return { bodies: input.bodies };
        if (prompt.includes(storyModes[mode])) sawBrief = true;
        return {
          title: "Green Factory",
          setting: "Garden",
          cast: [
            { name: "Mira", role: "Curious student" },
            { name: "Ravi", role: "Lab partner" },
          ],
          scenes: sentences.map((s, i) => ({
            heading: "Clue " + (i + 1),
            body: `Mira and Ravi examine how ${s.toLowerCase()}`,
            visual: ["leaf", "sun", "flow", "Leaf", "Sun"],
          })),
        };
      },
      false,
      null,
      { storyMode: mode },
    );
    assert.equal(sawBrief, true, `Expected mode ${mode} brief in prompt`);
  }
});

test("storyContent renders interactive jump tabs, Recall deck button, and real Prism trust badge", () => {
  const item = {
    ...examples[0],
    slide: 1,
    quality: {
      arc: "memory",
      verifier: "sarvam-prism",
      scenes: examples[0].scenes.map((_, i) => ({
        grounded: 0.94,
        contradiction: 0.03,
        readability: 0.87,
        repaired: i === 1,
      })),
    },
  };
  const esc = (s) =>
    String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const btn = (a, l) => `<button data-do="${a}">${l}</button>`;
  const html = storyContent(item, btn, esc);
  assert.equal((html.match(/data-do="jumpSlide"/g) || []).length, 5);
  assert.ok(html.includes('data-do="saveSceneCard"'));
  assert.ok(html.includes('data-do="playAllScenes"'));
  assert.match(html, /Prism verified/);
  assert.match(html, /94% grounded/);
  assert.match(html, /Auto-repaired/);
  assert.equal(prismBadge(examples[0], 0), "");
});

test("validResponse rejects malformed story quality probabilities", () => {
  const base = {
    title: "Test",
    cast: [
      { name: "Mira", role: "Reader" },
      { name: "Ravi", role: "Helper" },
    ],
    scenes: Array.from({ length: 5 }, (_, i) => ({
      heading: "H" + i,
      body: "Body",
      excerpt: "Source",
    })),
  };
  assert.equal(validResponse("story", base), true);
  assert.equal(
    validResponse("story", {
      ...base,
      quality: {
        verifier: "sarvam-prism",
        scenes: Array.from({ length: 5 }, () => ({
          grounded: 1.5,
          contradiction: 0,
          readability: 0.5,
          repaired: false,
        })),
      },
    }),
    false,
  );
});

test("An unsupported optional rewrite cannot replace a verified scene", async () => {
  const sample = examples[0];
  const chat = async (_, input) => {
    if (input.rows) {
      const report = verdict(input.rows);
      if (input.rows[2].scene.heading === "Unsupported") report.checks[2].supported = false;
      return report;
    }
    if (input.repairsNeeded)
      return { repairs: [{ sceneNumber: 3, heading: "Unsupported", body: sample.scenes[2].body }] };
    if (input.bodies) return { bodies: input.bodies };
    return structuredClone(sample);
  };
  const audit = async () => sample.scenes.map((_, i) => ({
    contradiction: 0.02, grounded: i === 2 ? 0.3 : 0.98, readability: 0.9,
  }));
  const story = await generateStory(sample.text, "English", chat, true, null, { audit });
  assert.equal(story.scenes[2].heading, sample.scenes[2].heading);
  assert.equal(story.quality.scenes[2].repaired, false);
});
