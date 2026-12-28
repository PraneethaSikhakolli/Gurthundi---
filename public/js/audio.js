function wav(buf) {
  const bytes = new ArrayBuffer(44 + buf.length * 2),
    v = new DataView(bytes);
  function write(at, str) {
    for (let i = 0; i < str.length; i++) v.setUint8(at + i, str.charCodeAt(i));
  }
  write(0, "RIFF");
  v.setUint32(4, 36 + buf.length * 2, true);
  write(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true);
  v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  write(36, "data");
  v.setUint32(40, buf.length * 2, true);
  buf.forEach((x, i) =>
    v.setInt16(44 + i * 2, Math.min(1, Math.max(-1, x)) * 32767, true),
  );
  let s = "";
  for (let i = 0; i < bytes.byteLength; i += 8192)
    s += String.fromCharCode(
      ...new Uint8Array(bytes, i, Math.min(bytes.byteLength - i, 8192)),
    );
  return btoa(s);
}

export { wav };

// Saaras REST accepts 30 seconds. Prefer a quiet 80 ms boundary near 24 s.
export function* speechClips(samples) {
  const rate = 16000;
  let start = 0;
  while (samples.length - start > 28 * rate) {
    let cut = start + 24 * rate,
      quietest = Infinity;
    for (let i = start + 20 * rate; i < start + 26 * rate; i += 640) {
      let energy = 0;
      for (let j = i - 640; j < i + 640; j++) energy += samples[j] ** 2;
      if (energy < quietest) {
        quietest = energy;
        cut = i;
      }
    }
    yield samples.subarray(start, cut);
    start = cut;
  }
  if (samples.length > start) yield samples.subarray(start);
}

export function appendSpeech(draft, text) {
  return [draft.trimEnd(), text.trim()].filter(Boolean).join(" ");
}

export function narrationRate(value) {
  const rate = Number(value);
  return rate >= 0.5 && rate <= 2 ? Math.round(rate * 10) / 10 : 1;
}
