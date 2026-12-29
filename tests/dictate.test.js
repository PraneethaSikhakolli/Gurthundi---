import test from "node:test";
import assert from "node:assert/strict";
import { api } from "../server/sarvam.js";
import { wav } from "../public/js/audio.js";
import { languages } from "../public/js/core.js";
import { validResponse } from "../public/domain/contracts.js";
import { contradictions } from "../providers/sarvam/prism.js";

function mock(t, handler) {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "fixture";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  t.mock.method(globalThis, "fetch", handler);
}
test("Dictate passes a bounded mono clip and requested language for every study locale", async (t) => {
  let form;
  mock(t, async (url, { body }) => {
    assert.equal(url, "https://api.sarvam.ai/v2/dictate");
    form = body;
    return Response.json({
      text: "Five.",
      transcript: "Um, five.",
      degraded: null,
    });
  });
  const audio = wav(new Float32Array(16000));
  for (const lang of Object.keys(languages)) {
    const result = await api("dictate", { lang, audio });
    assert.ok(validResponse("dictate", result));
    assert.equal(result.text, "Five.");
    assert.equal(form.get("language_code"), lang === "od-IN" ? "or-IN" : lang);
    assert.equal(form.get("mode"), lang === "en-IN" ? "transcribe" : "codemix");
    assert.equal(form.get("file").type, "audio/wav");
    assert.equal(JSON.parse(form.get("style")).preset, "clean");
  }
});
test("Degraded Dictate replies are explicit and bad WAV files never reach Sarvam", async (t) => {
  let count = 0;
  mock(t, async () => {
    count++;
    return Response.json({
      text: "changed",
      transcript: "raw",
      degraded: "timeout",
    });
  });
  for (const audio of ["xyz", "", wav(new Float32Array(480001))])
    await assert.rejects(api("dictate", { audio }));
  assert.equal(count, 0);
  assert.deepEqual(
    await api("dictate", { audio: wav(new Float32Array(16000)) }),
    { text: "raw", transcript: "raw", degraded: true },
  );
  assert.equal(validResponse("dictate", { text: "ok" }), false);
});
test("Prism batches five scenes in one call, orders answers and rejects bad probabilities", async (t) => {
  let calls = 0;
  mock(t, async (url, { body }) => {
    assert.equal(url, "https://api.sarvam.ai/v2/systemone");
    const { questions, model } = JSON.parse(body);
    assert.equal(model, "sarvam-prism");
    assert.equal(Object.keys(questions).length, 5);
    calls++;
    return Response.json({
      answers: Object.fromEntries(
        Object.keys(questions)
          .reverse()
          .map((id) => [
            id,
            {
              type: "noul",
              noul: id === "scene3" ? (calls === 1 ? 0.96 : 2) : 0.02,
            },
          ]),
      ),
    });
  });
  const rows = Array.from({ length: 5 }, () => ({
    source: "source",
    scene: { body: "body" },
  }));
  assert.deepEqual(await contradictions(rows), [0.02, 0.02, 0.96, 0.02, 0.02]);
  assert.equal(calls, 1);
  await assert.rejects(contradictions(rows));
});
test("Microphone segments cover sustained speech beyond 90s and flush the final partial segment", async (t) => {
  let Processor;
  globalThis.AudioWorkletProcessor = class {
    port = {};
  };
  globalThis.registerProcessor = (_, p) => (Processor = p);
  globalThis.sampleRate = 16000;
  t.after(() => {
    delete globalThis.AudioWorkletProcessor;
    delete globalThis.sampleRate;
    delete globalThis.registerProcessor;
  });
  await import("../public/ui/dictate-worklet.js");
  const recorder = new Processor(),
    clips = [];
  recorder.port.postMessage = (v) => clips.push(v?.length ?? 0);
  const block = new Float32Array(128).fill(0.1);
  for (let i = 0; i < 12525; i++) recorder.process([[block]]);
  recorder.port.onmessage();
  assert.deepEqual(clips, [384000, 384000, 384000, 384000, 67200, 0]);
});
