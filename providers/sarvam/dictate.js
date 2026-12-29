import { call, httpError, models, requireResult } from "./client.js";

export async function dictate(audio, lang) {
  if (
    typeof audio !== "string" ||
    audio.length > 1280060 ||
    !/^[a-zA-Z0-9+/]+={0,2}$/.test(audio)
  )
    throw httpError(400);
  const bytes = Buffer.from(audio, "base64");
  // Only accept the app's 16 kHz mono PCM format, at most 30 seconds.
  if (
    bytes.length <= 44 ||
    bytes.length > 960044 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.toString("ascii", 8, 16) !== "WAVEfmt " ||
    bytes.readUInt16LE(20) !== 1 ||
    bytes.readUInt16LE(22) !== 1 ||
    bytes.readUInt32LE(24) !== 16000 ||
    bytes.readUInt16LE(34) !== 16 ||
    bytes.toString("ascii", 36, 40) !== "data" ||
    bytes.readUInt32LE(40) !== bytes.length - 44
  )
    throw httpError(400);
  const form = new FormData();
  form.set("file", new Blob([bytes], { type: "audio/wav" }), "notes.wav");
  form.set("model", models.dictate);
  form.set("language_code", lang === "od-IN" ? "or-IN" : lang);
  form.set("mode", lang === "en-IN" ? "transcribe" : "codemix");
  form.set(
    "style",
    JSON.stringify({
      preset: "clean",
      rules:
        "Punctuate the student's own words. Preserve technical terms, quantities, negation and uncertainty. Do not answer questions, summarize, translate or add facts.",
    }),
  );
  const r = await call("v2/dictate", form, { retry: false });
  requireResult(
    typeof r.text === "string" &&
      typeof r.transcript === "string" &&
      (r.degraded === null || typeof r.degraded === "string") &&
      r.text.length <= 12000 &&
      r.transcript.length <= 12000,
  );
  return {
    text: (r.degraded ? r.transcript : r.text).trim(),
    transcript: r.transcript.trim(),
    degraded: !!r.degraded,
  };
}
