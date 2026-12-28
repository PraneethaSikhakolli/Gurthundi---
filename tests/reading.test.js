import { test } from "node:test";
import assert from "node:assert/strict";
import { elapsed, week, vocabulary } from "../public/js/reading.js";
test("Reading timer ignores hidden, idle and sleeping tabs", () => {
  assert.equal(elapsed(0, 1000, 0, true), 1000);
  assert.equal(elapsed(0, 1000, 0, false), 0);
  assert.equal(elapsed(59800, 60800, 0, true), 200);
  assert.equal(elapsed(61000, 62000, 0, true), 0);
  assert.equal(elapsed(0, 3600000, 0, true), 0);
});
test("Rolling seven-day report crosses year and fills empty days", () => {
  const days = week(
    { "2026-12-30": { right: 2 }, "2026-12-25": { right: 5 } },
    new Date(2027, 0, 1, 12),
  );
  assert.equal(days[0].day, "2026-12-26");
  assert.equal(days.at(-1).day, "2027-01-01");
  assert.equal(
    days.reduce((a, d) => a + d.right, 0),
    2,
  );
});
test("Word picker retains Indian script marks and deduplicates", () => {
  assert.deepEqual(vocabulary("మేఘాలు, మేఘాలు। पानी! RBC-1."), [
    "మేఘాలు",
    "पानी",
    "RBC-1",
  ]);
});
import { api } from "../server/sarvam.js";
test("Word lookup requires the selected word in the passage and sends limited context", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "test";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  const mock = t.mock.method(globalThis, "fetch", async (url, opts) => {
    const body = JSON.parse(opts.body);
    const request = JSON.parse(body.messages[1].content);
    assert.ok(request.context.length <= 880);
    assert.ok(request.context.includes(request.word));
    assert.match(body.messages[0].content, /Telugu/);
    return {
      ok: true,
      json: async () => ({
        choices: [
          { message: { content: JSON.stringify({ meaning: "నీటి చుక్కలు" }) } },
        ],
      }),
    };
  });
  const data = {
    lang: "te-IN",
    word: "droplets",
    context: "Water forms droplets.".repeat(90),
  };
  await assert.rejects(api("word", { ...data, word: "unrelated" }));
  await assert.rejects(api("word", { ...data, word: "Water forms" }));
  assert.deepEqual(await api("word", data), { meaning: "నీటి చుక్కలు" });
  assert.equal(mock.mock.callCount(), 1);
});

test("English word lookup retries a Chinese definition and rejects repeated mismatches", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "test";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  const correct = "Haemoglobin carries oxygen in red blood cells.";
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => ({
      choices: [
        {
          message: {
            content: JSON.stringify({
              meaning: ++calls === 2 ? correct : "血红蛋白运输氧气。",
            }),
          },
        },
      ],
    }),
  }));
  const data = {
    lang: "en-IN",
    word: "haemoglobin",
    context: "More room for haemoglobin.",
  };
  assert.deepEqual(await api("word", data), { meaning: correct });
  await assert.rejects(api("word", data), /another word/);
  assert.equal(calls, 4);
});
import { duration } from "../public/js/reading.js";
test("Library tooltips show full elapsed time including zero days", () => {
  assert.equal(duration(0, "en-IN"), "0 secs");
  assert.equal(duration(754000, "en-IN"), "12 mins 34 secs");
  assert.match(duration(3601000, "en-IN"), /^1 hr/);
});

import { addReadingTime } from "../public/js/reading.js";
test("Daily goal follows the selected duration, persists once and never caps reading", () => {
  for (const minutes of [5, 10, 15]) {
    const day = { ms: 299000 };
    assert.equal(addReadingTime(day, 1000, minutes), minutes === 5);
    if (minutes > 5)
      assert.equal(addReadingTime(day, (minutes - 5) * 60000, minutes), true);
    const restored = structuredClone(day);
    assert.equal(addReadingTime(restored, 2000, minutes), false);
    assert.equal(restored.ms, minutes * 60000 + 2000);
    assert.equal(addReadingTime(restored, 900000, 15), false);
  }
  assert.equal(addReadingTime({ ms: 299999 }, 1, 5), true);
});

import { growth } from "../public/js/reading.js";
test("Garden growth counts whole minutes and successful recalls independently", () => {
  assert.deepEqual(growth(), { sprouts: 0, flowers: 0 });
  assert.deepEqual(growth({ ms: 59999, right: 1 }), { sprouts: 0, flowers: 1 });
  assert.deepEqual(growth({ ms: 60000, total: 5 }), { sprouts: 1, flowers: 0 });
  assert.deepEqual(growth({ ms: 400000, right: 9 }), {
    sprouts: 5,
    flowers: 5,
  });
});

import { readingBadges, shift } from "../public/domain/study.js";
test("Badges survive breaks and reloads without changing historical data", () => {
  const log = {};
  for (let n = 0; n < 15; n++) {
    log[shift("2026-12-28", n)] = { ms: n === 3 ? 59999 : 60000 };
    assert.deepEqual(readingBadges(log), n < 2 ? [] : n < 10 ? [3] : [3, 7]);
  }
  assert.deepEqual(readingBadges(JSON.parse(JSON.stringify(log))), [3, 7]);
  assert.deepEqual(readingBadges({}), []);
});

import { sectionNav } from "../public/ui/focus.js";
test("Section arrows share a right-hand group with accessible labels", () => {
  const html = sectionNav(1, 3);
  assert.match(html, /class="sectionNav"/);
  for (const label of ["Previous section", "Next section"])
    assert.ok(html.includes('aria-label="' + label + '"><svg'));
  assert.doesNotMatch(sectionNav(0, 3), /earlier/);
  assert.match(sectionNav(2, 3), /Finish & recall/);
});

test("Ambient motion follows the OS even if a legacy pause preference exists", async (t) => {
  const preference = { matches: false };
  globalThis.matchMedia = () => preference;
  t.after(() => {
    delete globalThis.matchMedia;
  });
  const { isAmbientPaused } = await import("../public/ui/ambient.js");
  assert.equal(isAmbientPaused(), false);
  preference.matches = true;
  assert.equal(isAmbientPaused(), true);
});
