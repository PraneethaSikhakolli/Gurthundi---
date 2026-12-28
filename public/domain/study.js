import { documentParts } from "./document.js";
import { date } from "../js/core.js";

export function wordCount(text) {
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}’'-]*/gu)?.length || 0;
}
// Keep the original punctuation and exact offsets for phrase selection.
export function chunks(source) {
  const text = source.trim();
  if (!text) return [];
  return documentParts(text).flatMap((block, i) => {
    if (!block.trim()) return [];
    if (!(i % 2)) return proseChunks(block.trim());
    const tables = [];
    let section = "",
      count = 0;
    for (const row of block.split("\n")) {
      const size = wordCount(row);
      if (section && count + size > 300) {
        tables.push(section);
        section = "";
        count = 0;
      }
      section += (section ? "\n" : "") + row;
      count += size;
    }
    return [...tables, section];
  });
}
function proseChunks(text) {
  const words = [...text.matchAll(/\S+/gu)];
  const parts = [];
  let i = 0;
  while (i < words.length) {
    const remaining = words.length - i;
    let count = remaining;
    if (remaining > 300) {
      const target = Math.round(remaining / Math.ceil(remaining / 235));
      const low = Math.max(150, target - 40),
        high = Math.min(300, remaining - 150, target + 40);
      count = Math.min(high, Math.max(low, target));
      let distance = Infinity;
      for (let j = low; j <= high; j++) {
        if (
          /[.!?।]["”’)]?$/.test(words[i + j - 1][0]) &&
          Math.abs(j - target) < distance
        ) {
          count = j;
          distance = Math.abs(j - target);
        }
      }
    }
    parts.push(text.slice(words[i].index, words[i + count]?.index).trim());
    i += count;
  }
  return parts;
}
export function sentences(text) {
  return Array.from(
    new Intl.Segmenter("en", { granularity: "sentence" }).segment(text),
    (s) => s.segment,
  );
}
export function evidence(text, word) {
  return (
    sentences(text)
      .find((s) => s.includes(word))
      ?.trim() || ""
  );
}
// Include combining marks and Indic joiners in whole-word boundaries.
export function termParts(sentence, term) {
  const text = sentence.normalize("NFC");
  if (!term?.trim()) return [text];
  const needle = term
    .trim()
    .normalize("NFC")
    .split(/\s+/)
    .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  const edge = "[\\p{L}\\p{M}\\p{N}\\u200c\\u200d]";
  return text.split(
    new RegExp("(?<!" + edge + ")(" + needle + ")(?!" + edge + ")", "giu"),
  );
}
export function blank(sentence, word) {
  const parts = termParts(sentence, word);
  return parts.length === 1
    ? ""
    : parts.map((s, i) => (i % 2 ? "_____" : s)).join("");
}
export function sameAnswer(a, b) {
  const clean = (s) =>
    s
      .normalize("NFC")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/[.!?।]+$/, "");
  return clean(a) === clean(b);
}
export function shift(day, n) {
  return date(n, new Date(day + "T12:00:00"));
}
// SM-2 variant: fixed first three successful intervals, ease-driven thereafter.
export function scheduleCard(card, quality, today = date()) {
  if (!Number.isInteger(quality) || quality < 0 || quality > 5)
    throw RangeError("Invalid grade");
  const pass = quality >= 3;
  const reps = pass ? (card.reps || 0) + 1 : 0;
  const ease = Math.max(
    1.3,
    (card.ease ?? 2.5) + 0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02),
  );
  const interval = pass
    ? ([1, 3, 7][reps - 1] ?? Math.min(365, Math.round(card.interval * ease)))
    : 1;
  return {
    ...card,
    ease,
    interval,
    reps,
    failures: pass ? 0 : (card.failures || 0) + 1,
    due: shift(today, interval),
    last: today,
  };
}
export function dueCards(cards, today = date()) {
  return cards
    .filter((c) => c.due <= today)
    .sort((a, b) => a.due.localeCompare(b.due));
}
export function metrics(log, today = date()) {
  let streak = 0;
  const active = (day) => log[day]?.ms >= 60000;
  for (
    let d = active(today) ? today : shift(today, -1);
    active(d);
    d = shift(d, -1)
  )
    streak++;
  let spans = 0,
    ms = 0,
    words = 0;
  for (let i = 0; i < 7; i++) {
    const d = log[shift(today, -i)];
    if (!d) continue;
    spans += d.spans || 0;
    ms += d.spanMs || 0;
    words += d.words || 0;
  }
  return {
    streak,
    words,
    average: spans ? Math.round(ms / spans) : 0,
    suggested: streak >= 7 ? 15 : streak >= 3 ? 10 : 5,
  };
}

// Extra practice may trigger support without moving the next scheduled review.
export function reviewCard(card, correct, practice = false, today = date()) {
  const next = scheduleCard(card, correct ? 4 : 1, today);
  return practice ? { ...card, failures: next.failures } : next;
}

// Derive permanent achievements from the existing log, including pre-upgrade days.
export function readingBadges(log) {
  const earned = [];
  let previous,
    run = 0;
  for (const day of Object.keys(log).sort()) {
    if (!(log[day]?.ms >= 60000)) continue;
    run = previous && shift(previous, 1) === day ? run + 1 : 1;
    previous = day;
    if ((run === 3 || run === 7) && !earned.includes(run)) earned.push(run);
    if (earned.length === 2) break;
  }
  return earned;
}
