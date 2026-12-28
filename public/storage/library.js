import { languages, date } from "../js/core.js";
import { evidence } from "../domain/study.js";
const name = "gurthundi.study";
const empty = () => ({
  version: 1,
  reads: [],
  days: [],
  log: {},
  position: null,
  cards: [],
});
const problem = "Cannot save changes. Check browser storage, then reload.";
function validText(x, max) {
  return typeof x === "string" && x.trim() && x.length <= max;
}
function validateCard(c) {
  if (
    !c ||
    !validText(c.word, 100) ||
    !validText(c.meaning, 12000) ||
    typeof c.lang !== "string" ||
    !Object.hasOwn(languages, c.lang) ||
    typeof c.sentence !== "string" ||
    c.sentence.length > 12000 ||
    (c.sentence && !c.sentence.includes(c.word))
  )
    throw Error("Invalid card. Check the word, language and source sentence.");
}
export function newCard(value, today = date()) {
  const card = {
    id: crypto.randomUUID(),
    kind: value.kind === "concept" ? "concept" : "word",
    word: value.word,
    lang: value.lang,
    english: value.english || "",
    meaning: value.meaning,
    sentence: value.sentence || "",
    source: value.source || "",
    ...(typeof value.readingId === "string" && value.readingId.length < 100
      ? { readingId: value.readingId }
      : {}),
    ...(Number.isInteger(value.sceneIndex) &&
    value.sceneIndex >= 0 &&
    value.sceneIndex < 5
      ? { sceneIndex: value.sceneIndex }
      : {}),
    due: today,
    created: today,
  };
  validateCard(card);
  if (
    typeof card.english !== "string" ||
    card.english.length > 12000 ||
    typeof card.source !== "string" ||
    card.source.length > 600
  )
    throw Error("Invalid card details.");
  return card;
}
export function saveCard(cards, card) {
  validateCard(card);
  return cards.some(
    (c) =>
      c.kind === card.kind &&
      c.lang === card.lang &&
      c.word === card.word &&
      c.sentence === card.sentence,
  )
    ? cards
    : [...cards, card];
}
export function removeCard(cards, id) {
  const at = cards.findIndex((c) => c.id === id);
  if (at < 0) throw Error("Word already removed.");
  const removed = cards[at];
  return {
    cards: cards.filter((c) => c.id !== id),
    undo(current) {
      const next = saveCard(current, removed);
      if (next === current) return current;
      return [...current.slice(0, at), removed, ...current.slice(at)];
    },
  };
}
export function importCards(raw, cards) {
  const data = JSON.parse(raw);
  if (
    data?.version !== 1 ||
    !Array.isArray(data.cards) ||
    data.cards.length > 3000
  )
    throw Error("Use a Gurthundi JSON deck with up to 3,000 cards.");
  let next = cards;
  for (const v of data.cards) {
    const card = newCard(v);
    for (const key of ["due", "created", "last"])
      if (v[key] !== undefined) {
        if (
          typeof v[key] !== "string" ||
          !/^\d{4}-\d\d-\d\d$/.test(v[key]) ||
          !Number.isFinite(Date.parse(v[key])) ||
          new Date(v[key]).toISOString().slice(0, 10) !== v[key]
        )
          throw Error("Invalid review date.");
        card[key] = v[key];
      }
    for (const k of ["ease", "reps", "failures", "interval"])
      if (v[k] != null) {
        if (
          !Number.isFinite(v[k]) ||
          v[k] < 0 ||
          v[k] > 100000 ||
          (k !== "ease" && !Number.isInteger(v[k]))
        )
          throw Error("Invalid review schedule.");
        card[k] = v[k];
      }
    if (v.analogy && validText(v.analogy, 2000)) card.analogy = v.analogy;
    next = saveCard(next, card);
  }
  return next;
}
export function csv(cards) {
  const fields = [
    "kind",
    "word",
    "english",
    "meaning",
    "lang",
    "sentence",
    "source",
    "due",
  ];
  const cell = (x) =>
    '"' +
    String(x || "")
      .replace(/^([\s]*[=+@-])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  return [
    fields.join(","),
    ...cards.map((c) => fields.map((k) => cell(c[k])).join(",")),
  ].join("\r\n");
}
export function migrate(store) {
  const parse = (key, fallback) =>
    JSON.parse(store.getItem(key) || "null") ?? fallback;
  const prior = parse(name, null);
  if (prior) {
    if (
      prior.version !== 1 ||
      !Array.isArray(prior.reads) ||
      !Array.isArray(prior.cards) ||
      !Array.isArray(prior.days) ||
      !prior.log
    )
      throw Error("Unrecognised library version. Original data retained.");
    prior.cards.forEach(validateCard);
    return prior;
  }
  const state = {
    ...empty(),
    reads: parse("reads", []),
    log: parse("readingLog", {}),
    days: parse("days", []),
    position: parse("readPosition", null),
  };
  for (const item of state.reads) {
    for (const w of item.words || []) {
      const text = [
        item.text,
        item.explanation,
        ...(item.scenes || []).flatMap((s) => [s.body, s.meaning, s.excerpt]),
      ]
        .filter(Boolean)
        .join("\n");
      state.cards = saveCard(
        state.cards,
        newCard({
          ...w,
          lang: w.lang || item.lang,
          source: item.title,
          sentence: w.sentence || evidence(text, w.word),
        }),
      );
    }
    delete item.words;
  }
  return state;
}
export function library(store) {
  let state = migrate(store);
  let snapshot = store.getItem(name);
  function write(next) {
    if (snapshot !== store.getItem(name))
      throw Error("Library updated in another tab. Reload before saving.");
    const data = JSON.stringify(next);
    try {
      store.setItem(name, data);
    } catch {
      throw Error(problem);
    }
    snapshot = data;
    state = next;
  }
  if (!store.getItem(name)) {
    write(state);
    for (const key of ["reads", "days", "readingLog", "readPosition"])
      store.removeItem(key);
  }
  return {
    get data() {
      return state;
    },
    patch(changes) {
      write({ ...state, ...changes });
    },
    clear() {
      write(empty());
    },
  };
}
export function openLibrary() {
  try {
    return library(window.localStorage);
  } catch {
    document.querySelector("main").innerHTML =
      '<section class="panel"><h2>Your library could not be opened</h2><p>Check browser storage access and free space. Your original data has not been overwritten.</p><button class="primary">Retry</button></section>';
    document.querySelector("main button").onclick = () => location.reload();
    return null;
  }
}
export const db = typeof window === "undefined" ? null : openLibrary();
