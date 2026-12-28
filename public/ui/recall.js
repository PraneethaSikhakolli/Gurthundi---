import { t } from "../js/i18n.js";
import { date } from "../js/core.js";
import { dueCards, blank, reviewCard, sameAnswer } from "../domain/study.js";

export function deckBanner(cards) {
  if (!cards.length)
    return `<div class="reviewDeck"><p>Save a word or key idea in Focus Reader to practise it here.</p><button class="secondary" data-do="focusSample">Try a short read</button></div>`;
  const due = dueCards(cards).length;
  return `<section class="reviewDeck"><div><div class="tag">Words & concepts</div><h3>${due ? due + " due today" : "Caught up"}</h3><small>${cards.length} saved · Next ${cards.map((c) => c.due).sort()[0]}</small></div><div class="actions">
 ${due ? '<button class="primary" data-do="dueWords">Review due cards</button>' : ""}
 <button class="secondary" data-do="practiceWords">Practice all</button></div></section>`;
}

export function deckRound(
  all,
  { db, api, reader, esc, choices, setCard, notify },
) {
  const queue = all ? [...db.data.cards] : dueCards(db.data.cards);
  const total = queue.length;
  let score = 0;
  function next() {
    const card = queue.shift();
    if (!card) {
      reader(
        `<h2>Session complete</h2><p>${score} of ${total} recalled.</p><button class="primary" data-do="recall">Back to Recall</button>`,
      );
      return;
    }
    setCard(card);
    const concept = card.kind === "concept";
    const question = blank(card.sentence, card.word);
    reader(`<div class="tag">${all ? "Practice · schedule unchanged" : "Due today"} · ${total - queue.length} / ${total}</div>
  <h2 id="cue"></h2><p id="instruction"></p>
  <div class="deckTools">${question ? '<button id="gap">Fill the blank</button>' : ""}<button id="explain">Explain aloud or type</button></div>
  <textarea aria-label="Your answer" maxlength="2000" placeholder="Your answer"></textarea>
  <div class="actions"><button class="primary" id="gradeWord">Check answer</button><button class="secondary" data-do="speak">Speak answer</button>
  <label>Speak in <select id="voiceLang">${choices(card.lang)}</select></label><button id="skipWord">Show answer</button></div>
  <small id="micStatus" role="status"></small><div id="wordResult" aria-live="polite"></div>`);
    const $ = (s) => document.querySelector(s);
    const area = $("textarea"),
      result = $("#wordResult");
    let gap;
    function switchMode(value) {
      gap = value;
      $("#cue").textContent = gap ? question : card.word;
      $("#instruction").textContent = gap
        ? "Which word or phrase is missing?"
        : concept
          ? "Summarize the idea in your own words. "
          : "Explain the meaning or use it in a new sentence. " +
            (card.sentence ? "Original · " + card.sentence : "");
      $("#gap")?.setAttribute("aria-pressed", String(gap));
      $("#explain").setAttribute("aria-pressed", String(!gap));
      $("#voiceLang").value =
        gap && /[a-z]/i.test(card.word) ? "en-IN" : card.lang;
    }
    switchMode(!!question && !concept);
    if (question) $("#gap").onclick = () => switchMode(true);
    $("#explain").onclick = () => switchMode(false);
    const buttons = [
      ...document.querySelectorAll(
        ".reader article button, .reader article select",
      ),
    ];
    async function mark(skip) {
      const reply = area.value.trim();
      if (!reply && !skip) return notify("Type or speak an answer first.");
      buttons.forEach((b) => (b.disabled = true));
      area.readOnly = true;
      result.textContent = "Checking…";
      try {
        const grade = skip
          ? { correct: false }
          : gap
            ? { correct: sameAnswer(reply, card.word) }
            : await api("grade", {
                question: (
                  (concept
                    ? "Summarize the section about "
                    : "Explain or use ") +
                  card.word +
                  " with this sense: " +
                  card.sentence
                ).slice(0, 900),
                answer: (card.english || card.meaning).slice(0, 900),
                reply,
                lang: card.lang,
              });
        if (!result.isConnected) return;
        if (typeof grade.correct !== "boolean")
          throw Error("Couldn't check your answer. Retry.");
        const updated = reviewCard(card, grade.correct, all);
        if (!all)
          updated.reviews = [
            ...(card.reviews || []),
            { day: date(), right: Number(grade.correct), total: 1 },
          ].slice(-30);
        const persist = (changes = {}) =>
          db.patch({
            ...changes,
            cards: db.data.cards.map((c) =>
              c.id === updated.id ? updated : c,
            ),
          });
        const today = date();
        const log = { ...db.data.log };
        const day = { ms: 0, finished: 0, right: 0, total: 0, ...log[today] };
        day.total++;
        if (grade.correct) day.right++;
        log[today] = day;
        persist({ log });
        if (grade.correct) score++;
        result.innerHTML = `<aside class="meaning"><strong>${grade.correct ? "Got it" : "Review this"} · ${esc(card.word)}</strong>${esc(card.meaning)}<p>${esc(grade.feedback || "")}</p></aside>
     <div id="analogy"></div><div class="actions"><button class="primary" id="nextWord">${queue.length ? "Next card" : "Finish session"}</button><small>Next review · ${updated.due}</small></div>`;
        if (!grade.correct && card.readingId) {
          const book = db.data.reads.find((r) => r.id === card.readingId);
          const scene = (
            card.lang === book?.lang
              ? book?.scenes
              : book?.readLang === card.lang
                ? book?.reading?.scenes
                : null
          )?.[card.sceneIndex];
          if (scene)
            $("#analogy").insertAdjacentHTML(
              "beforebegin",
              `<details class="memoryHook"><summary>${t("Memory hint")} · ${t("Scene")} ${card.sceneIndex + 1}</summary><b>${esc(scene.heading)}</b><p>${esc(scene.body)}</p></details>`,
            );
        }
        $("#nextWord").onclick = next;
        $("#nextWord").focus();
        const hint = $("#analogy");
        async function teach() {
          hint.textContent = "Finding a simpler comparison…";
          try {
            const { analogy } = await api("simplify", {
              word: card.word,
              sentence: card.sentence || card.word,
              meaning: card.meaning.slice(0, 900),
              lang: card.lang,
            });
            if (!hint.isConnected) return;
            updated.analogy = analogy;
            persist();
            hint.textContent = analogy;
          } catch (e) {
            hint.innerHTML =
              esc(e.message) + " <button>Retry explanation</button>";
            hint.querySelector("button").onclick = teach;
          }
        }
        if (updated.failures >= 2) {
          if (card.analogy) hint.textContent = card.analogy;
          else {
            const nextButton = $("#nextWord");
            nextButton.disabled = true;
            await teach();
            nextButton.disabled = false;
          }
        }
      } catch (e) {
        buttons.forEach((b) => (b.disabled = false));
        area.readOnly = false;
        result.textContent = e.message;
      }
    }
    $("#gradeWord").onclick = () => mark(false);
    $("#skipWord").onclick = () => mark(true);
  }
  next();
}
