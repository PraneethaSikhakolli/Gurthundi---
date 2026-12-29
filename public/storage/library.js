import { languages, date } from "../js/core.js";
import { validGoal } from "../domain/contracts.js";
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
export function exportBackup(data, extra = {}) {
  return JSON.stringify(
    {
      version: 1,
      type: "gurthundi-backup",
      exportedAt: new Date().toISOString(),
      reads: data.reads || [],
      cards: data.cards || [],
      days: data.days || [],
      log: data.log || {},
      position: data.position || null,
      ...(validGoal(extra.readGoal) ? { readGoal: extra.readGoal } : {}),
      ...(extra.gardenStyle ? { gardenStyle: extra.gardenStyle } : {}),
    },
    null,
    2,
  );
}
export function parseBackup(raw) {
  const data = JSON.parse(raw);
  if (
    data?.version !== 1 ||
    data?.type !== "gurthundi-backup" ||
    !Array.isArray(data.reads) ||
    !Array.isArray(data.cards) ||
    !Array.isArray(data.days) ||
    !data.log ||
    typeof data.log !== "object" ||
    Array.isArray(data.log)
  )
    throw Error("Choose a valid Gurthundi full backup JSON file.");
  if (data.reads.length > 500 || data.cards.length > 3000)
    throw Error("Backup exceeds supported limits.");
  const cards = importCards(
    JSON.stringify({ version: 1, cards: data.cards }),
    [],
  );
  if (cards.length !== data.cards.length) throw Error("Duplicate cards in backup.");
  const ids = new Set();
  cards.forEach((card, index) => {
    const { id, reviews } = data.cards[index];
    if (typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id) && !ids.has(id))
      card.id = id;
    ids.add(card.id);
    if (!Array.isArray(reviews)) return;
    card.reviews = reviews.slice(-30).filter((r) =>
      typeof r?.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.day) &&
      Number.isSafeInteger(r.total) && Number.isSafeInteger(r.right) &&
      r.right >= 0 && r.right <= r.total
    ).map(({ day, right, total }) => ({ day, right, total }));
  });
  const days = data.days.filter(
    (d) => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d),
  );
  const log = {};
  for (const [k, v] of Object.entries(data.log)) {
    if (
      /^\d{4}-\d\d-\d\d$/.test(k) &&
      v &&
      typeof v === "object" &&
      !Array.isArray(v)
    )
      log[k] = {
        ms: Number.isFinite(v.ms) ? Math.max(0, v.ms) : 0,
        finished: Number.isInteger(v.finished) ? Math.max(0, v.finished) : 0,
        right: Number.isInteger(v.right) ? Math.max(0, v.right) : 0,
        total: Number.isInteger(v.total) ? Math.max(0, v.total) : 0,
        ...(v.reached === true ? { reached: true } : {}),
        ...(Number.isFinite(v.spanMs) ? { spanMs: Math.max(0, v.spanMs) } : {}),
        ...(Number.isInteger(v.spans) ? { spans: Math.max(0, v.spans) } : {}),
        ...(Number.isInteger(v.words) ? { words: Math.max(0, v.words) } : {}),
      };
  }
  const reads = data.reads.filter(
    (r) => r && typeof r === "object" && typeof r.title === "string",
  );
  const gardenStyle =
    data.gardenStyle &&
    ["morning", "golden", "night"].includes(data.gardenStyle.sky) &&
    ["meadow", "orchard", "bamboo"].includes(data.gardenStyle.trees)
      ? { sky: data.gardenStyle.sky, trees: data.gardenStyle.trees }
      : null;
  return {
    reads,
    cards,
    days: [...new Set(days)],
    log,
    position: data.position && typeof data.position.id === "string" ? data.position : null,
    readGoal: validGoal(data.readGoal) ? data.readGoal : null,
    gardenStyle,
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
