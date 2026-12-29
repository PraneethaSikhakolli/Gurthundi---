import { skipped } from "./evidence.js";
import { chat, httpError } from "../providers/sarvam/client.js";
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

export async function teach(source, explanation, lang, style) {
  const passage = lines(source);
  const answer = lines(explanation);
  const numbered = (list) => list.map((text, i) => ({ id: i + 1, text }));
  const draft = await chat(
    `Choose up to three distinct key facts from the passage ALONE for a reading check.
Write each fact as ONE short, atomic main idea, without extra examples, details or lists. Each fact needs one supporting sentence. Resolve pronouns using context. Prefer the main mechanisms and their effects over minor details. Merge repetitions. Skip instructions, questions and scene setting.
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

  // Compare one idea at a time. Never give the reviewer other facts to borrow.
  const checks = await Promise.all(facts.map(async ({ idea }) => {
    const review = await chat(
      `Does the student's answer explicitly teach the main idea below?
Use only the student's words. Accept paraphrases across languages, pronouns resolved within the answer, and a correct mechanism even if a minor example is omitted.
Return {"answerId":0} if absent, contradicted, a question, an instruction, a mere keyword or only related by topic. Otherwise return {"answerId":1} using the actual ID of the strongest fully correct student sentence. Do not infer unstated mechanisms.`,
      { studentAnswer: numbered(answer), idea },
      120,
    );
    if (review.answerId === 0) return null;
    const quote = quotedLine(answer, review.answerId);
    if (!quote) throw httpError(502);
    return skipped(quote) || /[?？]$/u.test(quote) ? null : quote;
  }));
  const remembered = new Set(checks.filter(Boolean));
  const missed = facts.filter((_, i) => !checks[i]);
  const tip = missed.length
    ? "Try saying the key idea once before moving on."
    : "You recalled the key idea.";
  return { remembered: [...remembered], missed, encouragement: messages[lang]?.[tip] || tip };
}
