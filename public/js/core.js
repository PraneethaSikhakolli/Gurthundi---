export const languages = {
  "en-IN": "English",
  "te-IN": "Telugu",
  "hi-IN": "Hindi",
  "ta-IN": "Tamil",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "pa-IN": "Punjabi",
  "od-IN": "Odia",
};
export const nativeNames = {
  "te-IN": "తెలుగు",
  "hi-IN": "हिन्दी",
  "ta-IN": "தமிழ்",
  "kn-IN": "ಕನ್ನಡ",
  "ml-IN": "മലയാളം",
  "mr-IN": "मराठी",
  "bn-IN": "বাংলা",
  "gu-IN": "ગુજરાતી",
  "pa-IN": "ਪੰਜਾਬੀ",
  "od-IN": "ଓଡ଼ିଆ",
};

export function date(offset = 0, base = new Date()) {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function schedule(item, today = date()) {
  if (!item.days)
    item.days = [1, 3, 7].map((n) => date(n, new Date(today + "T12:00:00")));
  else if (item.days[0] <= today) item.days.shift();
  // A missed review should never require two sessions on the same day.
  if (item.days[0] <= today)
    item.days = item.days.map((_, i) =>
      date(i ? 5 : 1, new Date(today + "T12:00:00")),
    );
  return item;
}
export function local(text) {
  const lines = (text.match(/[^.!?।]+[.!?।]*/gu) || [])
    .map((s) => s.trim())
    .filter(Boolean);
  const line = lines.find((s) => s.length > 35) || lines[0] || "";
  const word = line
    .match(/[\p{L}\p{M}\p{N}]+/gu)
    ?.sort((a, b) => b.length - a.length)[0];
  if (!word) throw Error("Paste a passage with words.");
  return {
    title: text.split(/\s+/).slice(0, 6).join(" "),
    explanation: lines.slice(0, 2).join(" ").slice(0, 800),
    question:
      "Which word completes this passage? " + line.replaceAll(word, "_____"),
    answer: word,
  };
}

// A script check catches language drift without rejecting Latin scientific terms.
const scripts = {
  "en-IN": /\p{Script=Latin}/u,
  "te-IN": /\p{Script=Telugu}/u,
  "hi-IN": /\p{Script=Devanagari}/u,
  "mr-IN": /\p{Script=Devanagari}/u,
  "ta-IN": /\p{Script=Tamil}/u,
  "kn-IN": /\p{Script=Kannada}/u,
  "ml-IN": /\p{Script=Malayalam}/u,
  "bn-IN": /\p{Script=Bengali}/u,
  "gu-IN": /\p{Script=Gujarati}/u,
  "pa-IN": /\p{Script=Gurmukhi}/u,
  "od-IN": /\p{Script=Oriya}/u,
};
export function matchesScript(text, lang) {
  const letters = typeof text === "string" && text.match(/\p{L}/gu);
  const script = scripts[lang];
  if (!letters || !script) return false;
  const native = letters.filter((letter) => script.test(letter)).length;
  return (
    native >= 0.5 * letters.length &&
    letters.every(
      (letter) => script.test(letter) || scripts["en-IN"].test(letter),
    )
  );
}

// Hindi and Marathi share Devanagari. Prefer the explicit source when available.
export function inputScript(text) {
  return (
    Object.keys(scripts).find(
      (code) => code !== "en-IN" && scripts[code].test(text),
    ) || "en-IN"
  );
}

// Require several independent facts before offering a five-scene story.
export function readingMode(text) {
  const headings =
    text.match(
      /(?:^|\n)[#*\s-]*(?:(?:professional|work|employment|relevant) experience|employment history|education|(?:technical |core )?skills|projects|certifications|internships|career objective|professional summary|qualifications|achievements|languages|references)\b/gi,
    ) || [];
  const contact =
    /[^\s@]{1,70}@[^\s@]{1,128}\.\S+|linkedin\.com\/in\/|github\.com\/|(?:\+?\d[ ()-]*){10,}/i.test(
      text,
    );
  if (
    /^\s*[#* ]*(?:r[eé]sum[eé]|curriculum vitae|cv|invoice|receipt|bank statement|tax invoice)\s*(?:$|[:#\n])/im.test(
      text,
    ) ||
    (contact &&
      /\b(?:experience|skills|education|internships|projects|employment|certifications|objective)\b/i.test(
        text,
      )) ||
    new Set(headings.map((s) => s.trim().toLowerCase())).size >= 3 ||
    /\b(?:invoice (?:no|number)|amount due|subtotal)\b[\s:#.-]*\d/i.test(text)
  )
    return "reference";
  const facts = text
    .split(/\n+|(?<!etc\.)(?<=[.!?।])\s+/u)
    .map((line) => line.trim())
    .filter((line) => line.length >= 12 && /\p{L}/u.test(line));
  return text.trim().length >= 80 && new Set(facts).size >= 5
    ? "story"
    : "brief";
}
