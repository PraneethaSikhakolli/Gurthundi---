import { readings } from "../domain/samples.js";
import { chunks, sentences, wordCount } from "../domain/study.js";
import { date, languages } from "../js/core.js";
import { newCard, saveCard } from "../storage/library.js";
import { play, silence } from "./client.js";

export const starters = () =>
  `<section class="starters"><h2>Start a two-minute read</h2><div>${readings.map((r, i) => `<button data-do="focusSample" data-i="${i}"><small>${r.subject} · ${wordCount(r.text)} words</small><b>${r.title} →</b></button>`).join("")}</div></section>`;

export function makeReading(text, lang, sample) {
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 300000 ||
    !wordCount(text)
  )
    throw Error("Choose a passage with up to 300,000 characters.");
  const preset = readings[sample];
  return {
    focus: true,
    id: preset ? "focus-" + sample : crypto.randomUUID(),
    preset: sample,
    lang,
    text,
    created: date(),
    title:
      preset?.title ||
      text.trim().split(/\s+/).slice(0, 9).join(" ").slice(0, 150),
    subject: preset?.subject || "Other",
    part: 0,
    completed: [],
  };
}

export function focusView(item, env) {
  const {
    reader,
    watchReading,
    db,
    save,
    api,
    modal,
    openDialog,
    esc,
    notify,
    speed,
    choices,
    finish,
    live,
  } = env;
  const parts = chunks(item.text),
    n = item.part,
    part = parts[n],
    preset = readings[item.preset];
  const tokens = (sentence) =>
    sentence
      .split(/([\p{L}\p{N}][\p{L}\p{M}\p{N}’'-]*)/gu)
      .map((w, i) =>
        i % 2
          ? `<button class="token${w === preset?.term ? " hint" : ""}">${esc(w)}</button>`
          : esc(w),
      )
      .join("");
  const markup = sentences(part)
    .map((sentence) => `<span class="sentence">${tokens(sentence)}</span>`)
    .join("");
  reader(`<div class="focusHead"><span class="tag">Focus reader · ${n + 1} / ${parts.length}</span><span id="readingMeter"></span></div>
 <progress class="chunkProgress" aria-label="Completed sections" value="${item.completed.length}" max="${parts.length}"></progress>
 <h2>${esc(item.title)}</h2>
 <div class="focusHead"><small>Tap a word or select a phrase · ${wordCount(part)} words</small><label>Explain in <select id="explainLang">${choices(item.lang)}</select></label></div>
 <div class="prose focusText">${markup}</div>
 <button hidden id="phrase">Explain selection</button>
 <div class="actions"><button id="idea" class="secondary">Save key idea</button><button id="recap" class="secondary">Listen to recap</button>
 ${n ? '<button id="earlier">← Previous</button>' : ""}
 <button class="primary" id="advance">${n === parts.length - 1 ? "Finish & recall" : "Next section →"}</button></div>
 <p role="status" id="recapText"></p>`);
  watchReading(item);
  const $ = (s) => document.querySelector(s);
  const region = $(".focusText");
  $("#explainLang").onchange = (e) => {
    item.lang = e.target.value;
    save();
    silence();
    focusView(item, env);
  };
  const move = (delta) => {
    item.part += delta;
    save();
    focusView(item, env);
  };
  if (n) $("#earlier").onclick = () => move(-1);
  $("#advance").onclick = () => {
    try {
      if (!item.completed.includes(n)) {
        const log = structuredClone(db.data.log);
        const d = (log[date()] ??= { ms: 0, finished: 0, right: 0, total: 0 });
        d.words = (d.words || 0) + wordCount(part);
        item.completed.push(n);
        try {
          save({ log });
        } catch (e) {
          item.completed.pop();
          throw e;
        }
      }
      if (n === parts.length - 1) finish();
      else move(1);
    } catch (e) {
      notify(e.message);
    }
  };
  const idea = $("#idea");
  idea.onclick = async () => {
    const output = $("#recapText");
    idea.disabled = true;
    try {
      output.textContent = "Finding a key idea in this section…";
      const { summary, anchor } = await api("summary", {
        text: part,
        lang: item.lang,
      });
      if (!idea.isConnected) return;
      const sentence = sentences(part).find((s) => s.includes(anchor));
      if (!anchor || !sentence)
        throw Error("Choose a key phrase directly in the text and save it.");
      const card = newCard({
        word: anchor,
        sentence: sentence.trim(),
        meaning: summary,
        source: item.title,
        lang: item.lang,
        kind: "concept",
      });
      db.patch({ cards: saveCard(db.data.cards, card) });
      output.textContent = summary;
      idea.textContent = "Saved to Recall";
    } catch (e) {
      idea.disabled = false;
      output.textContent = e.message;
    }
  };
  const recap = $("#recap");
  recap.onclick = async () => {
    if (recap.dataset.playing) {
      silence();
      return;
    }
    const output = $("#recapText");
    try {
      recap.disabled = true;
      output.textContent = "Preparing recap…";
      const { summary } = await api("summary", { text: part, lang: item.lang });
      if (!recap.isConnected) return;
      output.textContent = summary;
      recap.disabled = false;
      await play(summary, item.lang, api, speed(), recap);
    } catch (e) {
      output.textContent = e.message + " Tap Listen to recap to retry.";
    } finally {
      recap.disabled = false;
    }
  };
  let phrase;
  const selectionChanged = () => {
    if (!region.isConnected) return;
    const sel = getSelection();
    const word = sel.rangeCount ? sel.getRangeAt(0).toString().trim() : "";
    const anchor = sel.anchorNode;
    const parent = (
      anchor?.nodeType === 1 ? anchor : anchor?.parentElement
    )?.closest(".sentence");
    if (
      parent &&
      region.contains(parent) &&
      word &&
      parent.textContent.includes(word) &&
      word.length <= 100
    ) {
      phrase = [word, parent.textContent.trim()];
      $("#phrase").hidden = false;
    } else $("#phrase").hidden = true;
  };
  const listener = () => {
    if (!region.isConnected)
      return document.removeEventListener("selectionchange", listener);
    selectionChanged();
  };
  document.addEventListener("selectionchange", listener);
  $("#phrase").onpointerdown = (e) => e.preventDefault();
  $("#phrase").onclick = () => {
    if (phrase) lookup(...phrase);
  };
  region.onclick = (e) => {
    const token = e.target.closest(".token");
    if (!token || getSelection().toString().trim()) return;
    lookup(token.textContent, token.closest(".sentence").textContent.trim());
  };
  async function lookup(word, sentence) {
    silence();
    const lang = item.lang;
    const saved = db.data.cards.find(
      (c) =>
        c.kind !== "concept" &&
        c.word === word &&
        c.sentence === sentence &&
        c.lang === lang,
    );
    if (modal.open) modal.close();
    openDialog(`<div class="focusHead"><h2>${esc(word)}</h2><button data-do="close">Close</button></div>
  <p class="context">${esc(sentence)}</p><div class="deckTools"><button id="pronounce">▶ Pronounce</button><button id="sayLine">▶ Play sentence</button></div>
  <small class="audioError" role="alert"></small><div class="sense" role="status">Reading the context…</div>`);
    const sense = modal.querySelector(".sense");
    const sound = (node, value) =>
      (node.onclick = () =>
        play(
          value,
          /[a-z]/i.test(value) ? "en-IN" : lang,
          api,
          speed(),
          node,
        ).catch(
          (e) => (modal.querySelector(".audioError").textContent = e.message),
        ));
    sound($("#pronounce"), word);
    sound($("#sayLine"), sentence);
    try {
      const sample = preset?.term === word && ["en-IN", "te-IN"].includes(lang);
      const info =
        (saved?.english ? saved : null) ||
        (!live && sample
          ? {
              english: preset.english,
              meaning: lang === "te-IN" ? preset.te : preset.english,
            }
          : await api("sense", { word, sentence, lang }));
      if (!sense.isConnected || !modal.open) return;
      sense.innerHTML = `<b>In this sentence</b><p>${esc(info.english || info.meaning)}</p>${lang !== "en-IN" ? `<b>${languages[lang]}</b><p lang="${lang}">${esc(info.meaning)}</p>` : ""}
    ${!live && sample && !saved ? "<small>Offline sample definition</small>" : ""}<div class="actions"><button class="primary" id="saveSense" ${saved ? "disabled" : ""}>${saved ? "Saved" : "Save word"}</button><button data-do="recall">Recall →</button></div>`;
      $("#saveSense").onclick = (e) => {
        try {
          db.patch({
            cards: saveCard(
              db.data.cards,
              newCard({ ...info, word, sentence, lang, source: item.title }),
            ),
          });
          e.target.disabled = true;
          e.target.textContent = "Saved";
          sense.querySelector("button[data-do=recall]").textContent =
            "Recall now →";
        } catch (error) {
          modal.querySelector(".audioError").textContent = error.message;
        }
      };
    } catch (e) {
      sense.innerHTML = `<p>${esc(e.message)}</p><button class="secondary">Retry</button>`;
      sense.querySelector("button").onclick = () => lookup(word, sentence);
    }
  }
}
