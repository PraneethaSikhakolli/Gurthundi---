// Shared wire guard. Reject incomplete content before it reaches storage or a view.
export const validGoal = (n) => Number.isInteger(n) && n >= 1 && n <= 180;
const text = (value) => typeof value === "string" && !!value.trim();
function cast(value) {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value.length <= 4 &&
    value.every((c) => text(c?.name) && text(c?.role))
  );
}
const prob = (v) => Number.isFinite(v) && v >= 0 && v <= 1;
const qualityValid = (q) =>
  q === undefined ||
  Boolean(
    q &&
      typeof q === "object" &&
      text(q.verifier) &&
      Array.isArray(q.scenes) &&
      q.scenes.length === 5 &&
      q.scenes.every(
        (s) =>
          s &&
          prob(s.grounded) &&
          prob(s.contradiction) &&
          prob(s.readability) &&
          typeof s.repaired === "boolean",
      ),
  );
const scene = (s) => text(s?.heading) && text(s?.body);
export function validResponse(action, r) {
  if (!r || typeof r !== "object" || Array.isArray(r)) return false;
  switch (action) {
    case "room":
      return (
        typeof r.code === "string" &&
        /^[A-F0-9]{12}$/.test(r.code) &&
        (r.token === undefined ||
          (typeof r.token === "string" && /^[a-f0-9]{64}$/.test(r.token))) &&
        (r.until === undefined || Number.isSafeInteger(r.until)) &&
        Array.isArray(r.members) &&
        r.members.length <= 8 &&
        r.members.every(
          (m) =>
            text(m?.name) &&
            (m.note === undefined ||
              (typeof m.note === "string" && m.note.length <= 240)) &&
            typeof m.id === "string" &&
            /^[a-f0-9]{24}$/.test(m.id) &&
            typeof m.self === "boolean" &&
            typeof m.cheered === "boolean" &&
            Number.isInteger(m.cheers) &&
            m.cheers >= 0 &&
            validGoal(m.goal) &&
            Number.isInteger(m.seconds) &&
            m.seconds >= 0 &&
            m.seconds <= m.goal * 60,
        )
      );
    case "status":
      return typeof r.live === "boolean";
    case "dictate":
      return (
        typeof r.text === "string" &&
        typeof r.transcript === "string" &&
        typeof r.degraded === "boolean"
      );
    case "voice":
      return typeof r.text === "string";
    case "transliterate":
    case "scan":
      return text(r.text);
    case "word":
      return text(r.meaning);
    case "sense":
      return text(r.english) && text(r.meaning);
    case "summary":
      return text(r.summary) && (r.anchor == null || text(r.anchor));
    case "simplify":
      return text(r.analogy);
    case "grade":
      return typeof r.correct === "boolean" && typeof r.feedback === "string";
    case "teach":
      return (
        Array.isArray(r.remembered) &&
        r.remembered.every(text) &&
        Array.isArray(r.missed) &&
        r.missed.every((m) => m && text(m.idea) && text(m.sourceSentence)) &&
        typeof r.encouragement === "string"
      );
    case "listen":
      return text(r.audio) && ["audio/mpeg", "audio/wav"].includes(r.mime);
    case "slide":
      return (
        text(r.title) && cast(r.cast) && scene(r.scene) && text(r.scene.meaning)
      );
    case "story":
      return (
        r.reference === true ||
        (text(r.title) &&
          cast(r.cast) &&
          Array.isArray(r.scenes) &&
          r.scenes.length === 5 &&
          r.scenes.every((s) => scene(s) && text(s.excerpt)) &&
          qualityValid(r.quality))
      );
    case "questions":
      return (
        Array.isArray(r.questions) &&
        r.questions.length >= 1 &&
        r.questions.length <= 5 &&
        r.questions.every((q) => text(q?.question) && text(q?.answer)) &&
        (r.facts === undefined ||
          (Array.isArray(r.facts) &&
            r.facts.length === 5 &&
            r.facts.every(text)))
      );
    case "lesson":
      return [r.title, r.explanation, r.question, r.answer].every(text);
    default:
      return false;
  }
}
