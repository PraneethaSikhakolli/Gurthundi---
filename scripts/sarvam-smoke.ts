import { api, key, translateExcerpt } from "../server/sarvam.js";
import { context, models } from "../providers/sarvam/client.js";
import { synthesis, transcribe } from "../providers/sarvam/study.js";
import assert from "node:assert/strict";
if (!key()) throw Error("UNVERIFIED — set SARVAM_API_KEY for live tests.");
const sentence = "The bank of the river is covered with grass.";
const term = { word: "bank", sentence, lang: "te-IN" };
const report: string[] = [];
async function probe<T>(label: string, work: () => Promise<T>) {
  const events: { status: number; ms: number }[] = [];
  const start = performance.now();
  try {
    const r = await context.run({ id: crypto.randomUUID(), events }, work);
    report.push(
      [
        label,
        events.map((e) => e.status).join("/"),
        Math.round(performance.now() - start),
        "PASS",
      ].join(" | "),
    );
    return r;
  } catch (e) {
    process.exitCode = 1;
    report.push(
      [
        label,
        events.map((e) => e.status).join("/") || "no HTTP",
        Math.round(performance.now() - start),
        "DEGRADED",
      ].join(" | "),
    );
    console.error(label, e instanceof Error ? e.message : "Invalid response");
  }
}
// Generate a single-page text PDF in memory. Never upload a user's files.
function pdf() {
  const body = "BT /F1 18 Tf 60 720 Td (A river flows through a valley.) Tj ET";
  const objects = [
    "/Type /Catalog /Pages 2 0 R",
    "/Type /Pages /Kids [3 0 R] /Count 1",
    "/Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R",
    "/Type /Font /Subtype /Type1 /BaseFont /Helvetica",
    "/Length " + body.length + " >>\nstream\n" + body + "\nendstream",
  ];
  let source = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    xref += String(source.length).padStart(10, "0") + " 00000 n \n";
    source +=
      i + 1 + " 0 obj\n<< " + obj + (i === 4 ? "" : " >>") + "\nendobj\n";
  });
  return (
    "data:application/pdf;base64," +
    Buffer.from(
      source +
        xref +
        "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
        source.length +
        "\n%%EOF",
    ).toString("base64")
  );
}
await probe(models.vision, async () =>
  assert.match(
    (await api("scan", { image: pdf(), sourceLang: "indic" })).text,
    /river/i,
  ),
);
await probe(models.formal, async () =>
  assert.match(
    await translateExcerpt(sentence, "hi-IN"),
    /\p{Script=Devanagari}/u,
  ),
);
await probe("Transliteration", async () =>
  assert.match(
    (await api("transliterate", { text: "namaskaram", lang: "te-IN" })).text,
    /\p{Script=Telugu}/u,
  ),
);
await probe(models.chat + " + " + models.conversational, async () =>
  assert.ok((await api("sense", term)).english),
);
const voice = await probe(models.tts, () => synthesis(sentence, "en-IN"));
await probe(models.fallback, () =>
  synthesis("నది ఒడ్డున గడ్డి ఉంది.", "te-IN", models.fallback),
);
for (const mode of ["transcribe", "codemix", "translate"])
  await probe(models.stt + " " + mode, async () => {
    assert(voice);
    assert.match((await transcribe(voice.audio, "en-IN", mode)).text, /river/i);
  });
await probe("Summary + speech", async () =>
  synthesis(
    (await api("summary", { lang: "te-IN", text: sentence })).summary,
    "te-IN",
  ),
);
await probe("Evaluate", async () =>
  assert.equal(
    (
      await api("grade", {
        question: sentence,
        answer: "The land at the edge of a river",
        reply: "It is the land next to the river",
        lang: "en-IN",
      })
    ).correct,
    true,
  ),
);
await probe("Analogy", async () =>
  assert.ok(
    (await api("simplify", { ...term, meaning: "The land along a river." }))
      .analogy,
  ),
);
console.log(report.join("\n"));
