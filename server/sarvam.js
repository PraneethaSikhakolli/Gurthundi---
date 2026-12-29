import { contradictions, auditScenes } from "../providers/sarvam/prism.js";
import { dictate } from "../providers/sarvam/dictate.js";
import { verifyQuiz, curateQuiz, skipped } from "./evidence.js";
import { messages } from "../public/js/messages.js";
import { romanizeTelugu } from "./telugu.js";
import { parseDocument } from "./document.js";
import { generateStory, addMeanings } from "./story.js";
import {
  key,
  chat,
  call,
  models,
  httpError,
  AppError,
} from "../providers/sarvam/client.js";
import {
  listen,
  transcribe,
  explain,
  simplify,
  summary,
} from "../providers/sarvam/study.js";
export { key };
import { createWorker } from "tesseract.js";
import { languages, matchesScript, readingMode } from "../public/js/core.js";
export const assert = (v, msg = "Invalid request") => {
  if (!v) throw new AppError("INVALID_INPUT", 400, msg);
};
const plain = (v, n = 6000) => {
  assert(
    typeof v === "string" && v.trim() && v.length <= n,
    "Check the length of your text.",
  );
  return v.trim();
};
const spokenTelugu = `Write directly in everyday spoken Telugu, in Telugu script, like a friend explaining a book.
Use short sentences, familiar words and natural English loanwords in Telugu script.
Explain unfamiliar technical terms through what they do. For example, use ఫంగస్ instead of శిలీంధ్రాలు and describe its role if the passage gives one.
Use familiar Telugu when easy, like నీళ్లు and చక్కెర. Prefer a friendly question as the title, like "చెట్లకు ఫంగస్ ఎలా సాయపడుతుంది?" For tree roots use వేర్లు. Avoid awkward translations, invented facts and forced English.
Use established Telugu names for peoples, places and books.
వాడుకలో ఉన్న తెలుగు పదాలే వాడు. ఉదాహరణకు "సంస్కృతి", "మధ్య ఆసియా", "ఆర్యులు", "ఋగ్వేదం". "కల్చర్", "టెక్స్ట్", "సెక్షన్" లాంటి పదాలు వద్దు. అంచనా అయితే "ఉండొచ్చని రచయిత అంటున్నారు" అని చెప్పు.
Address the reader directly. Do not import examples into unrelated topics.`;

// Keep a heading with the text that follows it. Group short wrapped lines.
function lessonSections(text) {
  const sections = [];
  let current = "";
  for (const line of text
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    const heading = line.length < 100 && !/[.!?।]$/.test(line);
    if (
      sections.length < 3 &&
      current.length > 160 &&
      (heading || line.length > 180) &&
      /[.!?।]$/.test(current)
    ) {
      sections.push(current);
      current = "";
    }
    current = current ? current + "\n" + line : line;
  }
  if (current) sections.push(current);
  return sections;
}

const recallRules =
  "Ask for a concrete fact explicitly stated in one sentence. Ask what an actor does if the source describes an action. Never ask what they use unless a specific tool is named. Make sure the answer supplies exactly what the question asks for. Ask why only if that sentence explicitly states the reason. Never ask about missing information, word counts, formatting or hypothetical outcomes. No outside knowledge. End questions with ?.";

export async function api(action, b) {
  assert(b && typeof b === "object" && !Array.isArray(b));
  const lang = b.lang ?? "en-IN";
  assert(typeof lang === "string" && Object.hasOwn(languages, lang));
  if (action === "scan") {
    assert(typeof b.image === "string" && b.image.length <= 4000100);
    let text;
    if (key()) {
      const language = b.sourceLang || lang;
      assert(
        typeof language === "string" &&
          (language === "indic" || Object.hasOwn(languages, language)),
      );
      text = await parseDocument(b.image, language, key());
    } else {
      assert(/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(b.image));
      const worker = await createWorker("eng", 1, {
        langPath: "node_modules/@tesseract.js-data/eng/4.0.0_best_int",
        cacheMethod: "none",
      });
      try {
        const image = Buffer.from(b.image.split(",")[1], "base64");
        text = (await worker.recognize(image)).data.text;
      } finally {
        await worker.terminate();
      }
    }
    assert(
      text.trim().length >= 15 && text.length <= 300000,
      "Try a sharper photo with more text or paste the passage.",
    );
    return { text: text.trim() };
  }
  if (!key()) throw httpError(401);
  if (action === "transliterate") {
    const input = plain(b.text, 1000);
    const source = b.sourceLang || "en-IN";
    assert(typeof source === "string" && Object.hasOwn(languages, source));
    if (source === lang) return { text: input };
    if (source === "te-IN" && lang === "en-IN")
      return { text: romanizeTelugu(input) };
    assert(source === "en-IN" || lang === "en-IN");
    const result = await call("transliterate", {
      input,
      source_language_code: source,
      target_language_code: lang,
    });
    const text = plain(result.transliterated_text, 6000);
    assert(matchesScript(text, lang), "Try a shorter phrase.");
    return { text };
  }
  if (action === "word") {
    const word = plain(b.word, 80);
    const context = plain(b.context, 20000);
    assert(
      context.includes(word) && /^[\p{L}\p{N}\p{M}\u200c\u200d-]+$/u.test(word),
    );
    const index = b.offset ?? context.indexOf(word);
    assert(
      Number.isInteger(index) && index >= 0 && context.startsWith(word, index),
    );
    const language = languages[lang];
    const data = {
      word,
      context: context.slice(Math.max(0, index - 400), index + 480),
      offset: Math.min(400, index),
      sentence: [
        ...new Intl.Segmenter("en", { granularity: "sentence" }).segment(
          context,
        ),
      ]
        .find((s) => s.index <= index && index < s.index + s.segment.length)
        .segment.slice(0, 1200),
    };
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await chat(
        "Write only in " +
          language +
          ". Explain the occurrence at the specified UTF-16 offset in context in one simple sentence for a student. Return JSON with one string called meaning. " +
          (attempt
            ? "The previous response used the wrong script. Use only the standard writing system for " +
              language +
              "."
            : ""),
        data,
        400,
      );
      if (matchesScript(result.meaning, lang))
        return { meaning: plain(result.meaning, 600) };
    }
    throw Error("Try another word.");
  }
  if (action === "story") {
    const text = plain(b.text);
    const mode = readingMode(text);
    if (mode === "reference") return { reference: true };
    assert(
      mode === "story",
      "Choose a study passage with five distinct facts.",
    );
    const storyMode = ["mystery", "journey", "memory"].includes(b.storyMode)
      ? b.storyMode
      : "";
    const story = await generateStory(
      text,
      languages[lang],
      chat,
      b.useOutline === true,
      async (rows) => {
        try {
          return await contradictions(rows);
        } catch (error) {
          if (!(error instanceof AppError)) throw error;
          return [];
        }
      },
      {
        storyMode,
        audit: async (rows) => {
          try {
            return await auditScenes(rows);
          } catch (error) {
            // Keep the required excerpt review in force if the optional Prism Decisions API is unavailable.
            if (!(error instanceof AppError)) throw error;
            return null;
          }
        },
      },
    );
    if (story.reference) return story;
    return addMeanings(story, lang, translateExcerpt);
  }
  if (action === "slide") {
    function characterKey(cast) {
      assert(Array.isArray(cast) && cast.length >= 2 && cast.length <= 4);
      return cast.map((c) => ({
        name: plain(c.name, 150),
        role: plain(c.role, 500),
      }));
    }
    const cast = characterKey(b.cast);
    const glossary = b.glossary && {
      title: plain(b.glossary.title, 500),
      cast: characterKey(b.glossary.cast),
    };
    const labels =
      Array.isArray(b.labels) && b.labels.length === 2
        ? b.labels.map((x) => plain(x, 60))
        : undefined;
    const input = {
      title: plain(b.title, 500),
      cast,
      glossary,
      labels,
      heading: plain(b.heading, 500),
      body: plain(b.body, 4000),
      excerpt: plain(b.excerpt, 6000),
    };
    const originalEnglish =
      lang === "en-IN" && matchesScript(input.excerpt, lang);
    const task =
      "Translate this study slide into " +
      languages[lang] +
      ". Return JSON {title,cast:[{name,role}],heading,body,meaning,labels}. If labels are supplied, translate the two short diagram labels in order. Translate the chapter title and every role. Write all names in the target script in cast order and use those spellings throughout the story. If a glossary is given, keep its title and cast exactly. Translate the original excerpt directly as meaning, preserving numbers, uncertainty and facts. Preserve dialogue. Never invent new information. " +
      (lang === "te-IN" ? spokenTelugu : "");
    // Retry malformed or mixed-script model output once, never a failed HTTP request.
    for (let attempt = 0; attempt < 2; attempt++) {
      const result = await chat(
        task +
          (lang === "en-IN"
            ? " Write idiomatic English. Translate the meaning of the title, heading, body and roles into English words, never phonetic spellings. Only personal names may be transliterated. No Telugu letters."
            : "") +
          (attempt
            ? " Check every field for missing text or characters from another script before replying."
            : ""),
        input,
        4000,
      );
      try {
        const title = glossary?.title || plain(result.title, 500);
        const translated = glossary?.cast || characterKey(result.cast);
        const scene = {
          heading: plain(result.heading, 750),
          body: plain(result.body, 6000),
          meaning: originalEnglish
            ? input.excerpt
            : plain(result.meaning, 6000),
        };
        assert(
          translated.length === cast.length &&
            [
              title,
              scene.heading,
              scene.body,
              scene.meaning,
              ...translated.flatMap((c) => [c.name, c.role]),
            ].every(
              (text) =>
                matchesScript(text, lang) || /^[A-Z0-9 .-]+$/.test(text),
            ),
          "Try another language.",
        );
        if (
          labels &&
          Array.isArray(result.labels) &&
          result.labels.length === 2 &&
          result.labels.every(
            (x) =>
              typeof x === "string" &&
              x.length <= 100 &&
              matchesScript(x, lang),
          )
        )
          scene.labels = result.labels;
        return { title, cast: translated, scene };
      } catch (error) {
        if (attempt) throw error;
      }
    }
  }
  if (action === "listen") return listen(b.text, lang);
  if (action === "dictate") return dictate(b.audio, lang);
  if (action === "voice") return transcribe(b.audio, lang, b.mode, b.mime);
  if (action === "sense") return explain(b, lang);
  if (action === "simplify") return simplify(b, lang);
  if (action === "summary") return summary(b, lang);
  if (action === "lesson") {
    const passage = plain(b.text);
    const sections = lessonSections(passage);
    const style = lang === "te-IN" ? spokenTelugu : "Teach in plain English.";
    const instruction = `Explain the central idea and one specific example, in two short sentences.
Preserve uncertainty. Keep tentative claims tentative. State facts directly. Do not introduce an author or speculate about their identity.
Keep names accurate. Do not invent causes or treat correlations as proof. Ignore page numbers, broken text and incomplete sentences.`;
    const quiz = `${recallRules} Use a short descriptive title and one specific question that can be answered from the explanation alone. Give a one-sentence answer. Return JSON {title, question, answer} as strings.`;
    let x;
    let paragraphs;
    if (sections.length === 1) {
      x = await chat(
        style +
          " " +
          instruction +
          " " +
          quiz +
          " Include explanation as a fourth string.",
        { passage },
      );
      paragraphs = [plain(x.explanation, 1200)];
    } else {
      // Isolate the source sections so one topic cannot displace another.
      paragraphs = await Promise.all(
        sections.map(async (section) => {
          const tentative = /\b(suggests?|might|possibly|hypothesis)\b/i.test(
            section,
          );
          const part = await chat(
            style +
              " " +
              instruction +
              (tentative
                ? " Separate the evidence and the author's tentative inference. Include may or might. Never say that a genetic marker proves where a population came from."
                : "") +
              " Return JSON {explanation} with a single short paragraph, under 45 words. No introduction or heading.",
            { passage: section },
          );
          const summary = plain(part.explanation, 1200);
          if (!tentative) return summary;
          const label = lang === "te-IN" ? "రచయిత అంచనా" : "Author’s hypothesis";
          return label + " — " + summary;
        }),
      );
      x = await chat(
        style +
          " " +
          quiz +
          " Cover all topics in the title. Ask about one explicit example in the last paragraph only. Do not add outside facts.",
        { explanation: paragraphs },
      );
    }
    async function localize(value) {
      const input = plain(value, 1200);
      if (lang === "en-IN" || lang === "te-IN") return input;
      const result = await call("translate", {
        input,
        source_language_code: "en-IN",
        target_language_code: lang,
        model: models.formal,
        mode: "formal",
      });
      return plain(result.translated_text, 1500);
    }
    const entries = await Promise.all(
      ["title", "explanation", "question", "answer"].map(async (k) => {
        const v =
          k === "explanation"
            ? (await Promise.all(paragraphs.map(localize))).join("\n\n")
            : await localize(x[k]);
        return [k, plain(v, k === "explanation" ? 1500 : 900)];
      }),
    );
    const lesson = Object.fromEntries(entries);
    try {
      await verifyQuiz([lesson], [passage], lang, chat);
    } catch (error) {
      if (error.code !== "UNVERIFIED") throw error;
      const replacement = await chat(
        `Choose one explicit action from the passage. Ask what the actor does, in one short question. Use ${languages[lang]} in native script for both question and answer. Do not mention the author or include a reason. ${recallRules} Return JSON {question,answer}.`,
        { passage },
      );
      lesson.question = plain(replacement.question, 900);
      lesson.answer = plain(replacement.answer, 900);
      await verifyQuiz([lesson], [passage], lang, chat);
    }
    return lesson;
  }
  if (action === "questions") {
    assert(Array.isArray(b.facts) && b.facts.length === 5);
    const facts = b.facts.map((f) => plain(f, 12000));
    assert(facts.join("").length <= 20000);
    if (b.questions) {
      // Translate in place. The review queue stores indices, not question text.
      assert(
        Array.isArray(b.questions) &&
          b.questions.length >= 1 &&
          b.questions.length <= 5,
      );
      const questions = b.questions.map((q) => ({
        question: plain(q.question, 12000),
        answer: plain(q.answer, 900),
        blank: !!q.blank,
      }));
      assert(questions.reduce((n, q) => n + q.question.length, 0) <= 20000);
      const localize = async (text, max = 12000) => {
        if (
          /^[A-Z0-9. _-]+$/.test(text) ||
          /^[A-Za-z]+[0-9][A-Za-z0-9]*$/.test(text)
        )
          return text;
        const result = plain(await translateExcerpt(text, lang), max);
        assert(matchesScript(result, lang), "Please try again.");
        return result;
      };
      const translated = [];
      for (const q of questions) {
        const [question, answer] = await Promise.all([
          localize(q.question),
          localize(q.answer, 900),
        ]);
        translated.push({ question, answer, blank: q.blank });
      }
      await verifyQuiz(translated, facts, lang, chat);
      return {
        questions: translated,
        facts: await Promise.all(facts.map((f) => localize(f))),
      };
    }
    const result = await chat(
      `Write four different study questions with short answers in ${languages[lang]} in native script. Write BOTH question and answer in the requested script. Use a different fact for each. ${recallRules} Never give away the answer. Return JSON {"questions":[{"question":"...","answer":"..."}]}.`,
      { facts },
    );
    // Some responses copy the English source as the answer. Translate before audit.
    async function candidate(q) {
      const usable = (value) =>
        typeof value === "string" && value.trim() && value.length <= 900;
      // A malformed row goes through the same one-time replacement as a weak row.
      if (!usable(q?.question) || !usable(q.answer))
        return { question: "", answer: "" };
      const question = q.question.trim();
      let answer = q.answer.trim();
      if (
        /\p{L}/u.test(answer) &&
        !matchesScript(answer, lang) &&
        !/^[A-Z0-9.-]{1,12}$/.test(answer)
      )
        answer = plain(await translateExcerpt(answer, lang), 900);
      return { question, answer };
    }
    const rows = Array.isArray(result.questions)
      ? result.questions.slice(0, 5)
      : [];
    while (rows.length < 4) rows.push(null);
    const candidates = await Promise.all(rows.map(candidate));
    const questions = await curateQuiz(
      candidates,
      facts,
      lang,
      chat,
      async (weak) => {
        const retry = await chat(
          `Replace each weak question using a different fact. Write in ${languages[lang]} in native script. ${recallRules} Return JSON {"questions":[{"question":"...","answer":"..."}]}.`,
          { facts, weakQuestions: weak },
        );
        if (!Array.isArray(retry?.questions)) return [];
        return Promise.all(
          retry.questions.slice(0, weak.length).map(candidate),
        );
      },
    );
    return { questions };
  }
  if (action === "teach") {
    const sourceText = plain(b.source, 12000);
    const explanation = plain(b.explanation, 6000);
    const canonical = (s) => s.normalize("NFC").replace(/\s+/gu, " ").trim();
    const canonSource = canonical(sourceText);
    const style =
      lang === "te-IN"
        ? "Write remembered ideas, missed ideas, and encouragement in everyday spoken Telugu in Telugu script. " +
          spokenTelugu
        : "Write remembered ideas, missed ideas, and encouragement in simple, clear " +
          languages[lang] +
          " using its native script.";
    const r = await chat(
      `${style} You are the Reading Owl listening to a student explain a study passage from memory. Address the reader directly and warmly in second person. Never refer to the user or student in third person. Judge STRICTLY against sourceText only — never invent outside facts or grade style/grammar. Accept paraphrases and mixed-language terms. Return JSON {"remembered":["short idea they got right"],"missed":[{"idea":"short important idea missing or wrong","sourceSentence":"EXACT verbatim sentence copied from sourceText"}],"encouragement":"one warm sentence"}. Include 0 to 5 remembered points and 0 to 4 missed points. Every sourceSentence MUST be copied verbatim from sourceText in its original script.`,
      { sourceText, studentExplanation: explanation },
      1200,
    );
    const remembered = Array.isArray(r.remembered)
      ? r.remembered
          .filter((x) => typeof x === "string" && x.trim())
          .map((x) => x.trim().slice(0, 300))
          .slice(0, 5)
      : [];
    const missed = Array.isArray(r.missed)
      ? r.missed
          .filter(
            (m) =>
              m &&
              typeof m.idea === "string" &&
              m.idea.trim() &&
              typeof m.sourceSentence === "string" &&
              m.sourceSentence.trim().length >= 8 &&
              canonSource.includes(canonical(m.sourceSentence)),
          )
          .map((m) => ({
            idea: m.idea.trim().slice(0, 300),
            sourceSentence: m.sourceSentence.trim().slice(0, 900),
          }))
          .slice(0, 4)
      : [];
    const encouragement =
      typeof r.encouragement === "string" &&
      readerFeedback(r.encouragement, lang)
        ? r.encouragement.trim().slice(0, 400)
        : "";
    return { remembered, missed, encouragement };
  }
  if (action === "grade") {
    const question = plain(b.question, 900);
    const expected = plain(b.answer, 900);
    const reply = plain(b.reply, 6000);
    function fallback(correct) {
      const key = correct
        ? "You recalled the key idea."
        : "Try saying the key idea once before moving on.";
      const lead = messages[lang]?.[key] || key;
      return matchesScript(expected, lang) ? lead + " " + expected : lead;
    }
    if (skipped(reply)) return { correct: false, feedback: fallback(false) };
    // Speech recognition often adds punctuation. Keep numbers and internal symbols intact.
    const canonical = (value) =>
      value
        .normalize("NFC")
        .replace(/\s+/gu, " ")
        .replace(/[.!?।]+$/u, "");
    if (canonical(expected) && canonical(reply) === canonical(expected))
      return { correct: true, feedback: fallback(true) };
    const r = await chat(
      "Compare reply with expected meaning allowing paraphrases and mixed languages. Require a substantive answer. Reject contradictions, uncertainty alone, refusal, or claims that information is missing. Return {correct:boolean,feedback:string}. Speak warmly to the reader in second person, never about a user or student. In one or two short sentences acknowledge exactly what they recalled and supply any missing fact from expected. Never comment on language proficiency or generic correctness. Write in " +
        (lang === "te-IN" ? "Telugu. " + spokenTelugu : languages[lang]),
      { question, expected, reply },
    );
    if (typeof r.correct !== "boolean") throw httpError(502);
    return {
      correct: r.correct,
      feedback: readerFeedback(r.feedback, lang)
        ? plain(r.feedback, 900)
        : fallback(r.correct),
    };
  }
  throw Error("Unknown action");
}

function readerFeedback(value, lang) {
  return typeof value === "string" && matchesScript(value, lang) &&
    !/\b(?:the )?(?:user|student|learner)\b|వినియోగదార|उपयोगकर्ता|यूज़र|वापरकर्त|ব্যবহারকারী|பயனர்|ಬಳಕೆದಾರ|ഉപയോക്താ|વપરાશકર્તા|ਵਰਤੋਂਕਾਰ|ବ୍ୟବହାରକାରୀ/iu.test(value);
}

export async function translateExcerpt(input, lang) {
  const latin =
    !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(input);
  if (latin && lang === "en-IN") return input;
  if (lang === "te-IN" || !latin || input.length > 1000) {
    const result = await chat(
      "Translate only this passage into " +
        (lang === "te-IN"
          ? "conversational Telugu in Telugu script. Prefer common Telugu over English loanwords. Use ఆవిరి, నీటి చుక్కలు, మేఘాలు, సరస్సులు for vapour, droplets, clouds, lakes when present. Describe condensation as చల్లబడి నీటి చుక్కలుగా మారడం. Use short spoken sentences"
          : languages[lang]) +
        '. If already in that language copy it exactly. Preserve names, numbers, uncertainty and scientific terms. Return JSON {"translation":"..."}.',
      { input },
      5000,
    );
    return plain(result.translation, 12000);
  }
  const translated = await call("translate", {
    input,
    source_language_code: "en-IN",
    target_language_code: lang,
    model: models.formal,
    mode: "formal",
  });
  return plain(translated.translated_text, 3000);
}
