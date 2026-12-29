import test from "node:test";
import assert from "node:assert/strict";
import { localQuestionIssue, curateQuiz } from "../server/evidence.js";

const source =
  "Trees cool city streets by shading pavement. Leaves also release water vapour through evaporation, absorbing heat from the surrounding air.";

test("localQuestionIssue catches answer leaks, random blanks, and missing question marks", () => {
  assert.match(
    localQuestionIssue(
      {
        question: "Why does evaporation cool the air?",
        answer: "evaporation",
      },
      source,
      "en-IN",
    ),
    /reveals/,
  );
  assert.match(
    localQuestionIssue(
      {
        question: "Trees cool _____ streets.",
        answer: "the",
        blank: true,
      },
      source,
      "en-IN",
    ),
    /substantive key term/,
  );
  assert.match(
    localQuestionIssue(
      {
        question: "Trees release water vapour",
        answer: "Through evaporation",
      },
      source,
      "en-IN",
    ),
    /question mark/,
  );
  assert.equal(
    localQuestionIssue(
      {
        question: "How do tree leaves cool the surrounding air besides shading?",
        answer: "By releasing water vapour that absorbs heat.",
      },
      source,
      "en-IN",
    ),
    "",
  );
});

test("curateQuiz regenerates weak questions once and drops any still weak instead of failing the batch", async () => {
  const initial = [
    {
      question: "How do tree leaves cool the surrounding air besides shading?",
      answer: "By releasing water vapour that absorbs heat.",
    },
    {
      question: "Trees cool city _____ by shading.",
      answer: "the",
      blank: true,
    },
    {
      question: "What happens if pavement stays shaded by trees?",
      answer: "The street stays cooler.",
    },
  ];
  let regenCalls = 0;
  const chat = async (_, input) => ({
    checks: input.questions.map((q) => ({
      strong: !q.question.includes("bad"),
      supported: !q.question.includes("bad"),
      quote: "Trees cool city streets",
      reason: q.question.includes("bad") ? "Too vague." : "",
    })),
  });
  const result = await curateQuiz(
    initial,
    [source],
    "en-IN",
    chat,
    async (weak) => {
      regenCalls++;
      assert.equal(weak.length, 1);
      // Still weak -> should be silently dropped, leaving 2 strong questions!
      return [{ question: "A bad vague question?", answer: "Cooler." }];
    },
  );
  assert.equal(regenCalls, 1);
  assert.equal(result.length, 2);
  assert.ok(result.every((q) => q.question.endsWith("?")));
});

test("curateQuiz accepts a strong regenerated Telugu question", async () => {
  const teFact =
    "ఎర్ర రక్తకణాలలో న్యూక్లియస్ ఉండదు. అందువల్ల హీమోగ్లోబిన్‌కి ఎక్కువ చోటు ఉంటుంది.";
  const result = await curateQuiz(
    [{ question: "రక్తం గురించి చెప్పండి?", answer: "ఎరుపు" }],
    [teFact],
    "te-IN",
    async (_, input) => ({
      checks: input.questions.map((q) => ({
        strong: q.question.includes("ఎందుకు"),
        supported: q.question.includes("ఎందుకు"),
        quote: "న్యూక్లియస్ ఉండదు",
        reason: "Not specific.",
      })),
    }),
    async () => [
      {
        question: "పూర్తిగా ఎదిగిన ఎర్ర రక్తకణంలో న్యూక్లియస్ ఎందుకు ఉండదు?",
        answer: "హీమోగ్లోబిన్‌కి ఎక్కువ చోటు ఉండటానికి.",
      },
    ],
  );
  assert.equal(result.length, 1);
  assert.match(result[0].question, /ఎందుకు/);
});
