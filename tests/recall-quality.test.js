import test from "node:test";
import assert from "node:assert/strict";
import {
  localQuestionIssue,
  curateQuiz,
  verifyEvidence,
  skipped,
} from "../server/evidence.js";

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
        question:
          "How do tree leaves cool the surrounding air besides shading?",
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
      sourceId: 1,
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
        sourceId: 2,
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

test("Cross-language review requires evidence from the correct row", async () => {
  const rows = [
    {
      source: "A message is divided into packets.",
      scene: { body: "మెసేజ్‌ని ప్యాకెట్లుగా విడగొట్టారు." },
    },
    {
      source: "Each packet contains the destination address.",
      scene: { body: "ప్రతి ప్యాకెట్‌లో అడ్రస్ ఉంది." },
    },
  ];
  const review = (checks) =>
    verifyEvidence(
      rows,
      "Telugu",
      async (_, data) => {
        assert.deepEqual(
          data.sources.map((s) => s.text),
          rows.map((r) => r.source),
        );
        return { checks };
      },
      "Check scenes.",
    );
  const first = { supported: true, sourceId: 1 };
  const last = { supported: true, sourceId: 2 };
  await review([first, last]);
  for (const invalid of [
    [last, first],
    [first],
    [first, last, last],
    [first, { ...last, supported: false }],
    [first, { supported: true, quote: rows[1].scene.body }],
  ])
    await assert.rejects(review(invalid), { code: "UNVERIFIED" });
});

test("A why question cannot cite a mere description of packets", async () => {
  const facts = ["A message is divided into smaller packets."];
  const audit = async () => ({
    checks: [{ sourceId: 1, strong: true, supported: true }],
  });
  const q = {
    question: "మెసేజ్‌ని ఎందుకు విడగొట్టారు?",
    answer: "ట్రాఫిక్ ఎక్కువగా ఉండటం వల్ల.",
  };
  await assert.rejects(curateQuiz([q], facts, "te-IN", audit), {
    code: "UNVERIFIED",
  });
  assert.ok(
    localQuestionIssue(
      { ...q, answer: "కారణం ఇక్కడ ఇవ్వబడలేదు." },
      facts[0],
      "te-IN",
    ),
  );
  assert.ok(
    localQuestionIssue(
      { ...q, answer: "కారణం ఇక్కడ చెప్పలేదు." },
      facts[0],
      "te-IN",
    ),
  );
});

test("Explicit skips in every reading language are distinct from a substantive reply", () => {
  for (const text of [
    "I don’t know.",
    "నాకు తెలియదు!",
    "मुझे नहीं पता",
    "தெரியாது",
    "ಗೊತ್ತಿಲ್ಲ",
    "അറിയില്ല",
    "मला माहीत नाही",
    "আমি জানি না",
    "મને ખબર નથી",
    "ਮੈਨੂੰ ਨਹੀਂ ਪਤਾ",
    "ମୁଁ ଜାଣିନି",
  ])
    assert.ok(skipped(text), text);
  assert.equal(
    skipped("I don't know the name, but each packet carries an address."),
    false,
  );
});

test("Kannada ಪ್ಯಾಕೆಟ್ contains the letters ಯಾಕೆ but does not ask why", async () => {
  const facts = ["Each packet contains the destination address."];
  const audit = async () => ({
    checks: [{ sourceId: 1, strong: true, supported: true }],
  });
  const q = {
    question: "ಪ್ರತಿಯೊಂದು ಪ್ಯಾಕೆಟ್‌ನಲ್ಲಿ ಯಾವ ವಿಳಾಸ ಇರುತ್ತದೆ?",
    answer: "ಗಮ್ಯಸ್ಥಾನದ ವಿಳಾಸ",
  };
  assert.deepEqual(await curateQuiz([q], facts, "kn-IN", audit), [q]);
  await assert.rejects(
    curateQuiz(
      [{ ...q, question: "ಯಾಕೆ ಪ್ಯಾಕೆಟ್ ಕಳುಹಿಸುತ್ತಾರೆ?" }],
      facts,
      "kn-IN",
      audit,
    ),
  );
});

test("A source sentence in English cannot be a Telugu quiz answer", () => {
  const answer = "Each packet contains the destination address.";
  const question = "ప్రతి ప్యాకెట్‌లో ఏముంటుంది?";
  assert.match(
    localQuestionIssue({ question, answer }, answer, "te-IN"),
    /script/,
  );
});
