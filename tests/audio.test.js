import test from "node:test";
import assert from "node:assert/strict";
import { appendSpeech, speechClips, wav } from "../public/js/audio.js";

test("90 seconds of audio arrive in order, including the last word", () => {
  const samples = Float32Array.from({ length: 90 * 16000 }, (_, i) =>
    Math.sin(i / 100),
  );
  samples.fill(0, 22 * 16000, 23 * 16000);
  let offset = 0;
  for (const clip of speechClips(samples)) {
    if (!offset) assert(clip.length > 22 * 16000 && clip.length < 23 * 16000);
    assert(clip.length <= 28 * 16000);
    assert.equal(clip.byteOffset, offset * 4);
    const bytes = Buffer.from(wav(clip), "base64");
    assert.equal(bytes.readUInt32LE(24), 16000);
    assert.equal(bytes.readUInt32LE(40), clip.length * 2);
    offset += clip.length;
  }
  assert.equal(offset, samples.length);
});
test("additional speech preserves typed text and earlier phrases", () => {
  assert.equal(
    ["నీళ్లు", "", "ఖనిజాలు"].reduce(appendSpeech, "ఫంగస్"),
    "ఫంగస్ నీళ్లు ఖనిజాలు",
  );
});
import { api } from "../server/sarvam.js";
test("Telugu uses Aditi stories with a Kavya fallback", async (t) => {
  const old = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "test";
  t.after(() => {
    if (old === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = old;
  });
  let fail = false;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, o) => {
    const body = JSON.parse(o.body);
    calls.push(body.speaker);
    if (url.endsWith("/stream"))
      return fail
        ? new Response("", { status: 503 })
        : new Response(new Uint8Array(500));
    return Response.json({ audios: ["YWJj"] });
  });
  const data = { lang: "te-IN", text: "ఆగండీ!" };
  assert.equal((await api("listen", data)).mime, "audio/mpeg");
  fail = true;
  assert.equal((await api("listen", data)).audio, "YWJj");
  assert.deepEqual(calls, ["aditi_en_stories", "aditi_en_stories", "kavya"]);
});
