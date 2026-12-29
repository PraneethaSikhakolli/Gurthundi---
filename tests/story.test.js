import test from "node:test";
import assert from "node:assert/strict";
import { examples } from "../public/js/examples.js";
import { checkStory, generateStory } from "../server/story.js";
import { storyPage } from "../public/js/story.js";

function verdict(rows) {
  return {
    checks: rows.map(({ allowed }) => ({
      supported: true,
      sourceId: allowed[0],
    })),
  };
}
for (const example of examples) {
  test(
    example.title + " has recurring characters and exact source excerpts",
    () => {
      const lines = example.scenes.map((s) => s.excerpt);
      for (const line of lines) assert.ok(example.text.includes(line));
      const story = {
        ...example,
        scenes: example.scenes.map((s, i) => ({ ...s, line: i + 1 })),
      };
      assert.equal(checkStory(story, lines).scenes.length, 5);
      assert.throws(() =>
        checkStory({ ...story, scenes: story.scenes.slice(1) }, lines),
      );
      story.scenes[2].line = 6;
      assert.throws(() => checkStory(story, lines));
    },
  );
}

test("A draft is checked, revised, and mapped to the original source in reading order", async () => {
  const { text, title, cast, setting, scenes } = examples[3];
  const replies = [
    { genre: "process", lines: [2, 1, 3, 4, 6], cast, setting },
    {
      title,
      cast,
      setting,
      scenes: scenes.map((s) => ({ ...s, body: "Pip met Dot." })),
    },
    { bodies: scenes.map((s) => s.body) },
  ];
  const story = await generateStory(text, "English", async (_, data) =>
    data.rows ? verdict(data.rows) : replies.shift(),
  );
  assert.equal(replies.length, 0);
  assert.equal(story.scenes[4].body, scenes[4].body);
  assert.ok(story.scenes[0].excerpt.startsWith("A message"));
  assert.ok(story.scenes[4].excerpt.startsWith("The receiving system"));
});
test("Story display escapes user and model text", () => {
  const s = { ...examples[1], text: "<script>", title: "<img>" };
  assert.doesNotMatch(
    storyPage(
      s,
      () => "",
      (s) => s.replaceAll("<", "&lt;"),
    ),
    /<script>|<img>/,
  );
});

test("Telugu edits retain the five linked scenes without fixed dialogue", async () => {
  const { text, scenes, title, setting, cast } = examples[4];
  const calls = [];
  const responses = [
    { lines: [1, 2, 3, 5, 6], outline: scenes.map((s) => s.heading) },
    { title, setting, cast, scenes: structuredClone(scenes) },
    { bodies: scenes.map((s) => s.body) },
  ];
  const story = await generateStory(text, "Telugu", async (prompt, data) => {
    calls.push({ prompt, data });
    return data.rows ? verdict(data.rows) : responses.shift();
  });
  assert.equal(calls.length, 4);
  assert.deepEqual(
    story.scenes.map((s) => s.body),
    scenes.map((s) => s.body),
  );
  assert.ok(story.scenes.every((s) => text.includes(s.excerpt)));
  assert.doesNotMatch(calls[1].prompt, /shadow play|funny personal message/);
  assert.match(calls[1].prompt, /తెలుగు/);
});

test("A sample outline is opt-in and only applies to the exact reading", async () => {
  const sample = examples[1];
  const calls = [];
  const story = await generateStory(
    sample.text,
    "Telugu",
    async (_, input) => {
      if (input.rows) return verdict(input.rows);
      calls.push(input);
      return calls.length === 1
        ? structuredClone(sample)
        : { bodies: sample.scenes.map((s) => s.body) };
    },
    true,
  );
  assert.equal(calls.length, 2);
  assert.equal(calls[0].premise.length, 5);
  assert.equal(story.scenes[4].excerpt, sample.scenes[4].excerpt);
  await assert.rejects(
    generateStory(
      sample.text + " More detail.",
      "Telugu",
      async (_, input) => {
        assert.ok(input.numberedPassage);
        throw Error("New plot requested");
      },
      true,
    ),
    /New plot requested/,
  );
});

import { addMeanings } from "../server/story.js";
import { meaningBlock } from "../public/js/story.js";
test("All sample scenes show the fact after the story, including the nucleus example", () => {
  for (const sample of examples) {
    const html = storyPage(
      sample,
      () => "",
      (s) => s,
    );
    assert.equal(html.match(/class="meaning"/g).length, 5);
    for (const scene of sample.scenes) {
      const fact = scene.meaning ?? scene.excerpt;
      assert.ok(html.includes(scene.body + '</p><aside class="meaning">'));
      assert.ok(html.includes(fact));
      if (sample.lang === "te-IN") assert.match(fact, /[అ-హ]/);
    }
  }
  const nucleus = examples[4].scenes[2];
  assert.match(nucleus.meaning, /న్యూక్లియస్ ఉండదు.*హీమోగ్లోబిన్/);
  assert.ok(meaningBlock(nucleus, "te-IN", (s) => s).includes(nucleus.excerpt));
});
test("Translate each unique source once, without sending the fictional narration", async () => {
  const story = {
    scenes: [1, 2].map(() => ({
      body: "A fictional ride",
      excerpt: "A new source sentence.",
    })),
  };
  let count = 0;
  await addMeanings(story, "hi-IN", async (input, lang) => {
    assert.equal(input, "A new source sentence.");
    assert.equal(lang, "hi-IN");
    count++;
    return "एक नया वाक्य।";
  });
  assert.equal(count, 1);
  assert.equal(story.scenes[1].meaning, "एक नया वाक्य।");
});

test("planner can route a non-study document to reading without drafting scenes", async () => {
  let calls = 0;
  const result = await generateStory(
    "Meeting dates and locations",
    "English",
    async () => {
      calls++;
      return { reference: true };
    },
  );
  assert.deepEqual(result, { reference: true });
  assert.equal(calls, 1);
});

test("Unsupported final paragraphs get one retry, then fail closed", async () => {
  const sample = examples[0];
  for (const recover of [false, true]) {
    let attempts = 0;
    const chat = async (_, data) => {
      if (data.rows) {
        const report = verdict(data.rows);
        if (attempts === 1 || !recover) report.checks[1].supported = false;
        return report;
      }
      if (data.bodies) return { bodies: data.bodies };
      attempts++;
      return structuredClone(sample);
    };
    const result = generateStory(sample.text, "English", chat, true);
    if (recover) assert.equal((await result).scenes.length, 5);
    else await assert.rejects(result, /verify all five/);
    assert.equal(attempts, 2);
  }
});
test("Placeholder headings and invented counts are rejected before publication", async () => {
  const sample = examples[0];
  let drafts = 0;
  await assert.rejects(
    generateStory(
      sample.text,
      "English",
      async (_, data) => {
        if (data.bodies) return { bodies: data.bodies };
        const draft = structuredClone(sample);
        if (++drafts === 1) draft.scenes[0].heading = "setback";
        else draft.scenes[0].body += " Mercury has 42 moons.";
        return draft;
      },
      true,
    ),
    /verify all five/,
  );
  assert.equal(drafts, 2);
});

import { illustration } from "../public/js/scenes.js";
test("Missing history metadata still draws distinct scenes, with escaped labels", () => {
  const scenes = [
    "The emperor ruled from Pataliputra.",
    "Kalinga war",
    "Rock Edict 13",
    "Non-violence",
  ].map((excerpt) => ({ excerpt, heading: "<unsafe>" }));
  const drawings = scenes.map((_, i) => illustration({ scenes }, i, 1));
  assert.equal(new Set(drawings).size, 4);
  assert.ok(
    drawings.every(
      (svg) => !svg.includes("<unsafe>") && !svg.includes("undefined"),
    ),
  );
  const visual = ["tree", "sun", "flow", "చెట్టు", "సూర్యుడు"];
  const svg = illustration({ scenes: [{ excerpt: "చెట్టు", visual }] }, 0, 1);
  assert.match(svg, /చెట్టు/);
  assert.doesNotMatch(svg, />1<\/text>/);
});

test("Name fragments inside Ashoka cannot stand in for two recurring characters", () => {
  const story = structuredClone(examples[0]);
  story.cast = [
    { name: "Ash", role: "reader" },
    { name: "Ka", role: "friend" },
  ];
  story.scenes.forEach((s, i) => {
    s.line = i + 1;
    s.body = "Ashoka ruled.";
  });
  const lines = story.scenes.map((s) => s.excerpt);
  assert.throws(() => checkStory(story, lines), /exact name/);
  story.cast = [
    { name: "మీరా", role: "reader" },
    { name: "రవి", role: "friend" },
  ];
  story.scenes.forEach((s) => (s.body = "మీరా, రవి కలిసి చదివారు."));
  assert.equal(checkStory(story, lines).cast.length, 2);
  story.scenes.slice(1).forEach((s) => (s.body = "మీరా, రవీంద్ర కలిసి చదివారు."));
  assert.throws(() => checkStory(story, lines), /exact name/);
});

test("Planner-provided source titles cannot become fictional observer names", async () => {
  const sample = examples[0];
  let attempts = 0;
  await assert.rejects(
    generateStory(sample.text, "English", async (_, data) => {
      if (data.numberedPassage) return { cast: "Aryans and Central" };
      assert.equal(data.premise.cast, undefined);
      attempts++;
      const draft = structuredClone(sample);
      draft.cast[0].name = "Aryans";
      draft.scenes.forEach(
        (scene) => (scene.body = scene.body.replaceAll("Mira", "Aryans")),
      );
      return draft;
    }),
    /verify all five/,
  );
  assert.equal(attempts, 2);
});

test("A contradiction triggers a targeted retry with the earlier draft", async () => {
  const sample = examples[0];
  let attempts = 0,
    checks = 0;
  const story = await generateStory(
    sample.text,
    "English",
    async (prompt, input) => {
      if (input.rows) return verdict(input.rows);
      if (input.bodies) return { bodies: input.bodies };
      if (++attempts === 2) {
        assert.match(prompt, /Scene 3 contradicts/);
        assert.equal(input.previous.scenes.length, 5);
      }
      return structuredClone(sample);
    },
    true,
    async () => (++checks === 1 ? [0, 0, 0.98, 0, 0] : [0, 0, 0, 0, 0]),
  );
  assert.equal(story.scenes.length, 5);
  assert.equal(checks, 2);
});

test("A named historical person may recur without turning a technical term into a name", async () => {
  const sample = examples[0];
  const text =
    "Ashoka ruled from Pataliputra. The army conquered Kalinga. An inscription described suffering. The king expressed regret. He encouraged public welfare.";
  const story = await generateStory(text, "English", async (_, data) => {
    if (data.numberedPassage)
      return { people: ["Ashoka"], lines: [1, 2, 3, 4, 5] };
    if (data.rows) return verdict(data.rows);
    if (data.bodies) return { bodies: data.bodies };
    const draft = structuredClone(sample);
    draft.cast[0].name = "Ashoka";
    draft.scenes.forEach((s,i) => {
      s.body = "Ravi reads about Ashoka. " + data.evidence[i];
      s.heading = "Ravi's notes";
    });
    return draft;
  });
  assert.equal(story.cast[0].name, "Ashoka");
});

test("A mistaken reference flag gets a second check before bypassing a lesson", async () => {
  const sample = examples[3];
  const decisions = [];
  const story = await generateStory(sample.text, "English", async (_, input) => {
    if (input.numberedPassage) return { reference: true };
    if (input.passage) {
      decisions.push(input.passage);
      return { study: true };
    }
    if (input.rows) return verdict(input.rows);
    if (input.bodies) return { bodies: input.bodies };
    return structuredClone(sample);
  });
  assert.deepEqual(decisions, [sample.text]);
  assert.equal(story.scenes.length, 5);
});
