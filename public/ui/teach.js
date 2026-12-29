import { owlArt } from "./buddy.js";
import { t } from "../js/i18n.js";
import { icon } from "../js/icons.js";
import { newCard, saveCard } from "../storage/library.js";

// Deduplicate missed ideas by word/sentence/lang/concept kind so repeat checks never clone cards.
export function saveMissedIdeas(existingCards, missed, { lang, title, readingId, sceneIndex }) {
  let next = existingCards;
  let added = 0;
  for (const m of missed) {
    const anchor = m.sourceSentence
      .trim()
      .split(/\s+/)
      .slice(0, 6)
      .join(" ")
      .replace(/[.,;:!?।]+$/u, "")
      .slice(0, 90);
    if (!anchor || !m.sourceSentence.includes(anchor)) continue;
    const card = newCard({
      kind: "concept",
      word: anchor,
      meaning: m.idea,
      sentence: m.sourceSentence,
      lang,
      source: title || "",
      ...(readingId ? { readingId } : {}),
      ...(Number.isInteger(sceneIndex) && sceneIndex >= 0 && sceneIndex < 5
        ? { sceneIndex }
        : {}),
    });
    const updated = saveCard(next, card);
    if (updated !== next) {
      next = updated;
      added++;
    }
  }
  return { cards: next, added };
}

export function openTeachOwl({
  source,
  lang,
  title,
  readingId,
  sceneIndex,
  api,
  db,
  esc,
  notify,
  recordAnswer,
  recordVoice,
  back,
  celebrate,
  reader,
}) {
  reader(`<section class="teachOwl" aria-labelledby="teachTitle">
    <div class="teachHead">
      <span class="teachAvatar" aria-hidden="true">${owlArt}</span>
      <div>
        <div class="tag">${t("Teach the Owl")}</div>
        <h2 id="teachTitle">${t("Explain this section in your own words")}</h2>
        <small>${t("Speak or type what you remember. Check the transcript before submitting.")}</small>
      </div>
    </div>
    <label class="srOnly" for="teachInput">${t("Your explanation")}</label>
    <textarea id="teachInput" maxlength="6000" rows="5" placeholder="${t("Type here or speak your answer…")}"></textarea>
    <div class="row voiceBar">
      <button type="button" id="teachSpeak" class="secondary">${icon("mic")}${t("Speak answer")}</button>
      <small id="micStatus" role="status">${t("You can edit the transcript before checking.")}</small>
    </div>
    <div class="actions">
      <button type="button" id="teachSubmit" class="primary">${icon("right")}${t("Check with the Owl")}</button>
      <button type="button" id="teachBack" class="secondary">${t("Keep reading")}</button>
    </div>
    <div id="teachResult" aria-live="polite"></div>
  </section>`);

  const $ = (s) => document.querySelector(s);
  const area = $("#teachInput");
  const submit = $("#teachSubmit");
  const speak = $("#teachSpeak");
  const result = $("#teachResult");

  $("#teachBack").onclick = back;
  speak.onclick = () => recordVoice(speak);

  let rubric;
  async function evaluate() {
    const explanation = area.value.trim();
    if (!explanation) {
      notify(t("Type or speak your explanation first."));
      area.focus();
      return;
    }
    submit.disabled = true;
    speak.disabled = true;
    area.readOnly = true;
    result.innerHTML = `<div class="teachStatus" role="status">${t("The Owl is comparing your explanation with the source…")}</div>`;
    try {
      const data = await api("teach", { source, explanation, lang, rubric });
      rubric = data.rubric;
      if (!result.isConnected) return;
      const total = data.remembered.length + data.missed.length;
      if (total > 0 && recordAnswer) recordAnswer(data.remembered.length, total);
      if (data.remembered.length && celebrate) celebrate();
      result.innerHTML = `<div class="teachReport">
        ${data.encouragement ? `<p class="teachNote">${esc(data.encouragement)}</p>` : ""}
        <div class="teachColumns">
          <div class="teachBox good">
            <h3>✓ ${t("You remembered")} (${data.remembered.length})</h3>
            ${data.remembered.length ? `<ul>${data.remembered.map((x) => `<li>“${esc(x)}”</li>`).join("")}</ul>` : `<p class="muted">${t("Add a bit more detail next time.")}</p>`}
          </div>
          <div class="teachBox miss">
            <h3>○ ${t("You missed")} (${data.missed.length})</h3>
            ${data.missed.length ? data.missed.map((m) => `<article class="missCard"><b>${esc(m.idea)}</b><blockquote>${esc(m.sourceSentence)}</blockquote></article>`).join("") : `<p class="muted">${t("You covered every key idea!")}</p>`}
          </div>
        </div>
        <div class="actions">
          ${data.missed.length ? `<button type="button" id="saveMissedBtn" class="primary">${t("Save missed ideas as review cards")}</button>` : ""}
          <button type="button" id="teachRetry" class="secondary">${t("Explain again")}</button>
          <button type="button" id="teachDone" class="secondary">${t("Back to reading")}</button>
        </div>
      </div>`;
      const saveBtn = $("#saveMissedBtn");
      if (saveBtn) {
        saveBtn.onclick = () => {
          const out = saveMissedIdeas(db.data.cards, data.missed, {
            lang,
            title,
            readingId,
            sceneIndex,
          });
          db.patch({ cards: out.cards });
          saveBtn.disabled = true;
          saveBtn.textContent = out.added
            ? t("Saved") + ` ${out.added} ` + t("review card(s)") + " ✓"
            : t("Already in your Recall deck ✓");
          notify(saveBtn.textContent);
        };
      }
      $("#teachRetry").onclick = () => {
        area.readOnly = false;
        submit.disabled = false;
        speak.disabled = false;
        area.focus();
      };
      $("#teachDone").onclick = back;
    } catch (e) {
      result.innerHTML = `<div class="teachError" role="alert"><p>${esc(e.message)}</p><button type="button" class="secondary" id="teachTryAgain">${t("Try again")}</button></div>`;
      $("#teachTryAgain").onclick = evaluate;
      submit.disabled = false;
      speak.disabled = false;
      area.readOnly = false;
    }
  }
  submit.onclick = evaluate;
}
