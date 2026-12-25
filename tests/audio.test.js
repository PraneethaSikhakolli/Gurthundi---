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
