import { createHmac, timingSafeEqual } from "node:crypto";
import { skipped } from "./evidence.js";
import { cached, chat, httpError, key } from "../providers/sarvam/client.js";
import { matchesScript } from "../public/js/core.js";
import { messages } from "../public/js/messages.js";
import { sentences } from "../public/domain/study.js";

// Models select evidence. Only the original student's words can appear as credit.
function lines(text) {
  return sentences(text).map((s) => s.trim()).filter(Boolean);
}

function quotedLine(lines, id) {
  return Number.isInteger(id) && id > 0 ? lines[id - 1] : undefined;
}

const numbered = (list) => list.map((text, i) => ({ id: i + 1, text }));

// With English evidence, exclude an explicit denial of an affirmative fact
// before asking the model to choose a citation. Preserve genuinely negative facts.
const denial = /\b(?:do|does|did|can|will|is|are|was|were|has|have|would|could)(?:\s+not|n['’]t)\b(?!\s+(?:only|just))|\bnever\b/iu;

async function keyFacts(source, lang, style) {
  const passage = lines(source);
  const draft = await chat(
    `Choose up to three distinct key facts from the passage ALONE for a reading check.
Identify the main subject of the passage. Write each fact as ONE short, atomic main idea. For each mechanism give the minimal correct statement naming what the subject provides or does, without extra detail about how it works. Prioritize separate mechanisms over examples. Each fact needs one supporting sentence. Resolve pronouns using context. Prefer the main mechanisms and their effects over minor details. Merge repetitions. Skip instructions, questions and scene setting.
${style} Return {"facts":[{"idea":"one short fact","sourceId":1}]} using the given numeric sentence IDs.`,
    { passage: numbered(passage) },
    1000,
  );
  if (!Array.isArray(draft.facts)) throw httpError(502);
  const facts = [];
  for (const row of draft.facts) {
    const sourceSentence = quotedLine(passage, row?.sourceId);
    const idea = typeof row?.idea === "string" && row.idea.trim();
    if (!sourceSentence || sourceSentence.length > 900 || !idea ||
        idea.length > 300 || !matchesScript(idea, lang) ||
        facts.some((f) => f.sourceSentence === sourceSentence || f.idea === idea)) continue;
    facts.push({ idea, sourceSentence });
    if (facts.length === 3) break;
  }
  if (!facts.length) throw httpError(502);

  return facts;
}

// Carry the same criteria across stateless workers. Bind them to this passage
// and language so a client cannot substitute its own facts on retry.
function sign(source, lang, facts) {
  if (!key()) throw httpError(401);
  return createHmac("sha256", key())
    .update(JSON.stringify(["owl-rubric-v1", source, lang, facts]))
    .digest("hex");
}

export async function teach(source, explanation, lang, style, rubric) {
  // Preserve the original words and avoid splitting questions or short noun lists.
  const answer = lines(explanation).flatMap(sentence => {
    if (/[?？]$/u.test(sentence)) return [sentence];
    const parts = sentence.split(/,?\s+(?:and|but|మరియు|और|व|এবং|અને|ಮತ್ತು|ഒപ്പം|കൂടാതെ|மற்றும்|ਅਤੇ|ଏବଂ)\s+|;\s*/iu);
    return parts.every(part => part.trim().includes(" ")) ? parts : [sentence];
  });
  if (rubric !== undefined) {
    if (!Array.isArray(rubric?.facts) || typeof rubric.signature !== "string" ||
        !/^[a-f0-9]{64}$/.test(rubric.signature) ||
        !timingSafeEqual(Buffer.from(rubric.signature), Buffer.from(sign(source, lang, rubric.facts)))) {
      throw httpError(400);
    }
  }
  const facts = rubric?.facts ?? await cached(["teach-facts", source, lang], () => keyFacts(source, lang, style));

  // Match each clause to its strongest idea, so overlapping facts cannot
  // claim the same evidence in whichever order the model listed them.
  const candidates = answer.filter(text => !skipped(text) && !/[?？]$/u.test(text));
  const remembered = new Set();
  const credited = new Set();
  if (candidates.length) {
    const review = await chat(
      `Match each student clause to the ONE closest idea it correctly recalls. Use each idea and clause at most once. Compare the main claim, not shared background terms. An effect is different from its prerequisites.
Accept a correct statement naming a relevant benefit or mechanism without requiring every detail. Accept paraphrases across languages. Reject denials, guesses, questions, instructions, bare keywords and unrelated statements. Use only what the student said. Never infer a missing idea.
Return {"matches":[{"answerId":1,"ideaId":2}]} with numeric IDs for correct pairs only. If none are correct return {"matches":[]}. `,
      { studentAnswer: numbered(candidates), ideas: numbered(facts.map(f => f.idea)) },
      400,
    );
    if (!Array.isArray(review.matches)) throw httpError(502);
    for (const match of review.matches) {
      const quote = quotedLine(candidates, match?.answerId);
      const fact = quotedLine(facts, match?.ideaId);
      if (!quote || !fact) throw httpError(502);
      if (lang === "en-IN" && denial.test(quote) && !denial.test(fact.idea) && !denial.test(fact.sourceSentence)) continue;
      if (remembered.has(quote) || credited.has(fact)) continue;
      remembered.add(quote);
      credited.add(fact);
    }
  }
  const missed = facts.filter(fact => !credited.has(fact));
  const tip = missed.length
    ? "Try saying the key idea once before moving on."
    : "You recalled the key idea.";
  return {
    rubric: rubric ?? { facts, signature: sign(source, lang, facts) },
    remembered: [...remembered].sort((a, b) => answer.indexOf(a) - answer.indexOf(b)),
    missed,
    encouragement: messages[lang]?.[tip] || tip,
  };
}
