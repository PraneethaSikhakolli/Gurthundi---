import { sentences } from "../../public/domain/study.js";
import {
  call,
  chat,
  models,
  cached,
  requireResult,
  AppError,
  httpError,
} from "./client.js";
import { languages, matchesScript } from "../../public/js/core.js";
function text(value, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    throw httpError(400);
  return value.trim();
}
function result(value, lang, max = 900) {
  requireResult(
    typeof value === "string" &&
      value.length <= max &&
      matchesScript(value, lang),
  );
  return value.trim();
}
export async function synthesis(input, lang, model = models.tts) {
  const phrase = text(input, 1500);
  const speaker =
    model === models.tts
      ? "aditi_en_stories"
      : lang === "te-IN"
        ? "kavya"
        : "shubh";
  return cached([phrase, lang, speaker, model], async () => {
    const r = await call("text-to-speech", {
      text: phrase,
      language_code: lang,
      speaker,
      model,
      pace: 1,
      speech_sample_rate: 24000,
      output_audio_codec: "wav",
    });
    const audio = r.audios?.[0];
    requireResult(
      typeof audio === "string" &&
        audio.length <= 12000000 &&
        /^UklGR[A-Za-z0-9+/]+=*$/.test(audio) &&
        Buffer.from(audio.slice(0, 16), "base64").toString("ascii", 8, 12) ===
          "WAVE",
    );
    return { audio, mime: "audio/wav", speaker, model };
  });
}
export async function listen(phrase, lang) {
  try {
    return await synthesis(phrase, lang);
  } catch (e) {
    if (
      !(e instanceof AppError) ||
      !["UPSTREAM_UNAVAILABLE", "INVALID_INPUT"].includes(e.code)
    )
      throw e;
    return synthesis(phrase, lang, models.fallback);
  }
}
export async function transcribe(
  audio,
  lang,
  mode = "transcribe",
  mime = "audio/wav",
) {
  if (
    !["transcribe", "codemix", "translate"].includes(mode) ||
    !["audio/mpeg", "audio/wav"].includes(mime) ||
    typeof audio !== "string" ||
    audio.length > 4200000 ||
    !/^[a-zA-Z0-9+/]+={0,2}$/.test(audio)
  )
    throw httpError(400);
  const form = new FormData();
  form.append(
    "file",
    new Blob([Buffer.from(audio, "base64")], { type: mime }),
    mime === "audio/mpeg" ? "reply.mp3" : "reply.wav",
  );
  form.append("model", models.stt);
  form.append("mode", mode);
  form.append("language_code", lang);
  const r = await call("speech-to-text", form);
  requireResult(
    typeof r.transcript === "string" && r.transcript.length <= 12000,
  );
  return { text: r.transcript.trim() };
}
export async function explain(b, lang) {
  const word = text(b.word, 100),
    sentence = text(b.sentence, 4000);
  if (!sentence.includes(word) || !/[\p{L}\p{N}]/u.test(word))
    throw httpError(400);
  return cached(["sense", word, sentence, lang], async () => {
    const { meaning } = await chat(
      "Explain the selected term in this exact sentence to a student. Return JSON {meaning:string} with one short simple English definition conveying its sense here, no preamble. Give the definition alone, without repeating the term.",
      { word, sentence },
      300,
    );
    const english = result(meaning, "en-IN", 650);
    if (lang === "en-IN") return { english, meaning: english };
    const input = {
      input: english,
      source_language_code: "en-IN",
      target_language_code: lang,
    };
    let r = await call("translate", {
      ...input,
      model: models.conversational,
      mode: "classic-colloquial",
    });
    if (!matchesScript(r.translated_text, lang))
      r = await call("translate", {
        ...input,
        model: models.formal,
        mode: "formal",
      });
    return { english, meaning: result(r.translated_text, lang) };
  });
}
export async function simplify(b, lang) {
  const term = text(b.word, 100),
    sentence = text(b.sentence, 4000),
    meaning = text(b.meaning, 900);
  if (!sentence.includes(term)) throw httpError(400);
  return cached(["analogy", term, sentence, meaning, lang], async () => {
    const r = await chat(
      "Teach this term in everyday " +
        languages[lang] +
        " using its native script. Return JSON {analogy:string}. Use a familiar daily-life analogy and connect it back to the exact meaning here in two short sentences. Mark the analogy as a comparison.",
      { term, sentence, meaning },
      500,
    );
    return { analogy: result(r.analogy, lang) };
  });
}
export function sourcePhrase(passage, value) {
  if (typeof value !== "string") return null;
  const phrase = value.trim();
  if (!phrase || phrase.length > 100 || phrase.split(/\s+/).length > 6)
    return null;
  const literal = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{M}\\p{N}])${literal}(?![\\p{L}\\p{M}\\p{N}])`,
    "iu",
  );
  for (const sentence of sentences(passage)) {
    const match = sentence.match(pattern);
    if (match) return match[0];
  }
  return null;
}

export async function summary(b, lang) {
  const passage = text(b.text, 12000);
  return cached(["summary", passage, lang], async () => {
    const r = await chat(
      "Give a two-sentence spoken study recap in everyday " +
        languages[lang] +
        " in native script. Use only the passage. Preserve uncertainty. Return JSON {summary:string,anchor:string}. The anchor must be a meaningful key term or short phrase of up to 6 words copied EXACTLY from the passage, case sensitive, in the original script.",
      { passage },
      600,
    );
    const recap = result(r.summary, lang, 1200);
    let anchor = sourcePhrase(passage, r.anchor);
    if (!anchor) {
      // A localized recap can also translate the term. Extract it separately.
      const retry = await chat(
        "Return JSON {anchor:string}. Copy one important term of 1 to 6 words verbatim from a single sentence of the input. Never translate or paraphrase it.",
        { passage },
        300,
      );
      anchor = sourcePhrase(passage, retry.anchor);
    }
    return { summary: recap, anchor };
  });
}
