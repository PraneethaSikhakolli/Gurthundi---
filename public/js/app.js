import { cancelNotes, dictationBar, bindDictation } from "../ui/dictate.js";
import { shareLink, sharedCards } from "../ui/share.js";
import { importBook, chapterShelf, booksInLibrary } from "../ui/books.js";
import { readAlong } from "../ui/read-along.js";
import { cleanDocument } from "../domain/document.js";
import { setupRooms } from "../ui/rooms.js";
import { readPdf } from "../ui/pdf.js";
import { db, newCard, saveCard } from "../storage/library.js";
import { metrics, dueCards } from "../domain/study.js";
import { readings } from "../domain/samples.js";
import { starters, focusView, makeReading } from "../ui/focus.js";
import { deckBanner, deckRound } from "../ui/recall.js";
import { manage } from "../ui/library.js";
import {
  request,
  diagnostics,
  silence,
  play as playQuote,
} from "../ui/client.js";
import {
  progress,
  readFile,
  sectionPicker,
  convertButton,
  convert,
} from "./input.js";
import {
  bindSubject,
  readingBar,
  watchReading,
  stopReading,
  recordAnswers,
  finishReading,
  libraryView,
  readerTools,
  readingAction,
} from "./reading.js";
import { bodyville } from "./bodyville.js";
import { messages } from "./messages.js";
import { t, setLanguage } from "./i18n.js";
import {
  demoButton,
  studyPlan,
  due,
  startRound,
  complete,
  schedulePanel,
  syncDates,
  sampleQuestions,
  biologyPractice,
  localGrade,
  spellingHint,
  blanks,
} from "./study.js";
import { examples } from "./examples.js";
import {
  pinControls,
  storyPage,
  storyShelf,
  storyContent,
  narration,
} from "./story.js";
import { recordAnswer, cancelRecording } from "../ui/recorder.js";
import { narrationRate } from "./audio.js";
import { mountBook } from "./book.js";
import { mountAmbient, celebrate, isAmbientPaused } from "../ui/ambient.js";
import { openTeachOwl } from "../ui/teach.js";
import { samples, art } from "./samples.js";
import { icon, btn } from "./icons.js";
import {
  date,
  languages,
  nativeNames,
  schedule,
  local,
  readingMode,
  matchesScript,
} from "./core.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog");
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
let live = false,
  uiLang = Object.hasOwn(languages, localStorage.language)
    ? localStorage.language
    : "en-IN",
  lang = Object.hasOwn(languages, localStorage.chapterLanguage)
    ? localStorage.chapterLanguage
    : uiLang,
  items = db.data.reads,
  days = db.data.days,
  item,
  tab = "home",
  ocrHint = "indic",
  mode = "text",
  draft = "",
  originalText = "",
  extraction = "",
  audio,
  narrationRequest,
  autoStory = false,
  storyMode = ["mystery", "journey", "memory"].includes(localStorage.storyMode)
    ? localStorage.storyMode
    : "mystery",
  timer,
  version = 0,
  source = "",
  reply = "",
  busy = false;
async function status() {
  try {
    live =
      true ===
      (
        await (
          await fetch("/api/status", { signal: AbortSignal.timeout(5000) })
        ).json()
      ).live;
  } catch {
    live = false;
  }
}
async function api(action, data, signal) {
  return request(action, { lang, ...data }, signal);
}
function notify(msg) {
  clearTimeout(timer);
  $("#toast").textContent = t(msg);
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 6000);
}
let stopHighlight;
function stop() {
  autoStory = false;
  if (item?.autoPlaying) {
    delete item.autoPlaying;
    const allBtn = $('[data-do="playAllScenes"]');
    if (allBtn)
      allBtn.innerHTML = icon("sound") + t("Play full story");
  }
  stopHighlight?.();
  stopHighlight = null;
  silence();
  narrationRequest?.abort();
  narrationRequest = undefined;
  audio?.pause();
  audio = null;
  window.speechSynthesis?.cancel();
  cancelRecording();
  cancelNotes();
  const b = $('[data-do="listen"]');
  if (b) b.innerHTML = icon("sound") + t("Listen");
}
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const reveal = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries)
    if (isIntersecting) {
      target.classList.add("visible");
      reveal.unobserve(target);
    }
});
function choices(selected) {
  return Object.entries(languages)
    .map(
      ([key, name]) =>
        `<option value="${key}" ${key === selected ? "selected" : ""}>${nativeNames[key] || name}</option>`,
    )
    .join("");
}
let slideRequest;
function frame() {
  if (modal.open) modal.close();
  slideRequest?.abort();
  $("#siteLang")?.remove();
  reveal.disconnect();
  const previous = $("nav .active")?.getBoundingClientRect();

  stopReading();
  stop();
  version++;
  let recallStreak = 0,
    offset = days.includes(date()) ? 0 : -1;
  while (days.includes(date(offset--))) recallStreak++;
  const streak = metrics(db.data.log).streak;
  $("#streak").title =
    "Reading streak · 1 active minute per day. Recall streak · " + recallStreak;
  $("#streak").innerHTML = icon("fire") + streak + " " + t("day streak");
  $("#help").ariaLabel = t("How it works");
  $("#help").innerHTML = icon("help");
  const n =
    items.filter((i) => i.days?.[0] <= date()).length +
    dueCards(db.data.cards).length;
  $("nav").innerHTML = [
    ["home", t("Read"), "book"],
    ["library", t("Library"), "library"],
    ["recall", t("Recall") + (n ? " (" + n + ")" : ""), "recall"],
  ]
    .map(([a, t, i]) => btn(a, t, i, tab === a ? "active" : ""))
    .join("");
  const active = $("nav .active");
  active?.insertAdjacentHTML(
    "afterbegin",
    '<span class="pill" aria-hidden="true"></span>',
  );
  active?.setAttribute("aria-current", "page");
  if (previous && active && motion.matches) {
    const now = active.getBoundingClientRect();
    active.querySelector(".pill").animate(
      [
        {
          transform: `translateX(${previous.left - now.left}px) scaleX(${previous.width / now.width})`,
        },
        { transform: "none" },
      ],
      { duration: 360, easing: "cubic-bezier(.2,.8,.25,1)" },
    );
  }
  requestAnimationFrame(() => {
    main.querySelectorAll(".bars,.world").forEach((el) => reveal.observe(el));
  });
  $("footer").innerHTML =
    btn(
      "help",
      live
        ? t("Powered by Sarvam AI")
        : t("Local practice · Connect Sarvam AI"),
    ) + btn("health", "API health");
}

const steps = [
  "1. Photograph a page, paste a passage or pick a sample.",
  "2. Listen, then explain the idea from memory or take a quiz. Speak or type your answer.",
  "3. Return to Recall on days 1, 3, 7 and 14 for stories. A successful recall counts toward your streak.",
];
function guide() {
  const titles = ["Read", "Recall", "Review"];
  return `<ol class="guide">${steps.map((step, i) => `<li><h2>${t(titles[i])}</h2><p>${t(step).replace(/^\p{N}+[.।]\s*/u, "")}</p></li>`).join("")}</ol>`;
}

let sampleTab = 0;
function home() {
  tab = "home";
  frame();
  main.innerHTML =
    '<section class="hero"><div><div class="tag lab">' +
    t("Read & recall") +
    "</div><h1>" +
    t("Read it,") +
    "<br>" +
    t("remember it") +
    " <em>" +
    t("forever.") +
    "</em></h1><p>" +
    t(
      "Paste notes or upload a chapter. Read in your language, quiz yourself, then revisit what you forgot.",
    ) +
    '</p><div class="demoLink">' +
    btn("begin", "Upload PDF or photo", "upload", "primary") +
    btn(
      "focusSample",
      metrics(db.data.log).streak && !(db.data.log[date()]?.ms >= 60000)
        ? t("Rescue read") + " · 2 " + t("min")
        : "Try a 2-minute read",
      "book",
      "secondary",
    ) +
    "<small>" +
    t("10 Indian languages + English") +
    "</small></div></div>" +
    '<div class="bookArt"></div>' +
    "</section>" +
    (items.length ? readingBar(items, esc) : "") +
    '<section class="panel"><div class="row"><div class="tabs">' +
    btn("paste", "Paste text", "text", mode === "text" ? "active" : "") +
    btn(
      "upload",
      "Upload PDF or photo",
      "upload",
      mode === "photo" ? "active" : "",
    ) +
    '</div><label class="language">' +
    icon("lang") +
    "<span>" +
    t("Chapter language") +
    '</span><select aria-label="' +
    t("Chapter language") +
    '">' +
    choices(lang) +
    '</select></label></div><div id="input"></div></section>' +
    (items.length ? "" : readingBar(items, esc)) +
    `<section class="sampleHub"><h2>${t("Try a sample")}</h2><div class="sampleTabs">${["Stories", "2-min reads", "Quick Explain"].map((key) => `<button type="button">${t(key)}</button>`).join("")}</div>` +
    storyShelf(examples, btn, icon, lang) +
    starters() +
    '<section class="samples"><h2>' +
    t("Quick Explain samples") +
    '</h2><div class="grid">' +
    samples
      .map((s, i) =>
        btn(
          "sample" + i,
          art(i) +
            '<span><div class="tag">' +
            t(s.category) +
            "</div><b>" +
            t(s.title) +
            "</b><small>1 min</small></span>" +
            icon("right"),
          "",
          "sample",
        ),
      )
      .join("") +
    "</div></section></section>" +
    (items.length ? "" : guide());
  const tabs = [...main.querySelectorAll(".sampleTabs button")];
  const panels = main.querySelectorAll(".sampleHub > section");
  function chooseSample(index) {
    sampleTab = index;
    tabs.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(index === i));
      panels[i].hidden = i !== index;
    });
  }
  tabs.forEach((button, i) => (button.onclick = () => chooseSample(i)));
  chooseSample(sampleTab);
  $(".tools").insertAdjacentHTML(
    "afterbegin",
    `<label id="siteLang" title="${t("Website language")}">${icon("lang")}<select aria-label="${t("Website language")}">${choices(uiLang)}</select></label>`,
  );
  $("#siteLang select").onchange = (e) => {
    localStorage.chapterLanguage = lang;
    uiLang = localStorage.language = e.target.value;
    setLanguage(uiLang);
    home();
  };
  mountBook($(".bookArt"));
  $(".language select").onchange = (e) => {
    localStorage.chapterLanguage = lang = e.target.value;
    home();
  };
  $("#input").innerHTML =
    mode === "photo"
      ? '<div class="drop"><span class="big">' +
        icon("upload") +
        "</span><strong>" +
        t("Upload a document or image") +
        "</strong><small>" +
        "PDF / EPUB ≤ 50 MB · " +
        t("Select up to 20 pages") +
        " · JPG/PNG/TXT/MD ≤ 10 MB" +
        `</small><details class="ocrHint"><summary>${t("Document language")} · ${t("Automatic")}</summary><select aria-label="${t("Document language")}" id="sourceLang"><option value="indic">${t("Automatic")}</option>${choices("")}</select></details><div class="actions">` +
        btn("browse", "Choose file", "file", "primary") +
        btn("snap", "Take photo", "camera", "secondary") +
        "</div></div>"
      : `<div class="writing"><select id="sections" aria-label="${t("Selected excerpt")}"></select><button id="excerpt" disabled>${t("Use highlighted text")}</button></div><textarea placeholder="` +
        t(
          "Paste a passage here, or open a story below to explore its source…",
        ) +
        '" aria-label="' +
        t("Book passage") +
        '">' +
        esc(draft) +
        "</textarea>" +
        (live ? dictationBar() : "") +
        convertButton(lang, live) +
        '<div id="outlineOption" hidden><label><input type="checkbox" id="outline">' +
        t("Use the sample story’s plot") +
        '</label></div>' +
        '<div id="storyModeBar" class="storyModeBar" hidden role="group" aria-label="Story style">' +
        "<small>Story style</small>" +
        [
          ["mystery", "Mystery"],
          ["journey", "Journey"],
          ["memory", "Memory palace"],
        ]
          .map(
            ([id, label]) =>
              `<button type="button" data-story-mode="${id}" aria-pressed="${storyMode === id}">${label}</button>`,
          )
          .join("") +
        '</div>' +
        '<p id="routeHint" role="status"></p><div class="row controls"><small id="count"></small><div class="choices">' +
        btn("focusRead", "Focus Reader", "book", "primary") +
        btn("reference", "Read document", "book", "primary") +
        btn("start", "Quick Explain", "", "secondary") +
        btn("generate", "Create story", "book", "secondary") +
        '</div></div><div id="storyStatus" role="status" hidden></div>';
  if ($("textarea")) {
    const area = $("textarea");
    if (extraction) {
      area.id = "documentDraft";
      area.insertAdjacentHTML(
        "beforebegin",
        `<div class="documentReview">
        <label for="documentDraft">${t("Edit before reading")}</label>
        <details><summary>${t("Original extraction")}</summary><pre tabindex="0"></pre></details>
      </div>`,
      );
      $(".documentReview pre").textContent = extraction;
    }
    area.oninput = () => {
      draft = area.value;
      const known = examples.some((e) => e.text === draft.trim());
      if (!known) $("#outline").checked = false;
      const length = draft.trim().length;
      const kind = readingMode(draft);
      const reference = kind === "reference";
      const story = kind === "story";
      $("#count").textContent = reference ? "" : length + " / 6,000";
      $("#routeHint").textContent = !length
        ? ""
        : t(
            reference
              ? "This looks like a personal document. Read it without creating a story or saving it to your library."
              : length < 15
                ? "Use 15 to 6,000 characters for one reading."
                : length > 6000
                  ? "Use highlighted text"
                  : story
                    ? "Choose a five-scene story or a short explanation. Both end with recall."
                    : "Short notes work best with a quick explanation and one question.",
          );
      const actions = $(".choices");
      actions.hidden = !length;
      const focus = actions.querySelector('[data-do="focusRead"]');
      focus.hidden = reference || length < 15;
      focus.disabled = length > 300000;
      if (!reference && length >= 15 && uiLang === "en-IN") {
        $("#routeHint").textContent =
          length > 6000
            ? "Read the full document in short sections, or select up to 6,000 characters for an explanation."
            : "Focus Reader keeps the original text. Tap words to learn them and save them for recall.";
        $("#count").textContent = length.toLocaleString() + " characters";
      }
      actions.querySelector('[data-do="reference"]').hidden = !reference;
      const quick = actions.querySelector('[data-do="start"]');
      quick.hidden = reference || length > 6000;
      quick.className = "secondary";
      quick.disabled = length < 15 || length > 6000;
      const create = actions.querySelector('[data-do="generate"]');
      create.hidden = !story || length > 6000;
      create.disabled = length > 6000;
      $("#outlineOption").hidden = !known || !story;
      $("#storyModeBar").hidden = !story || length > 6000;
      $("#input .convert")?.toggleAttribute("hidden", reference || !length);
    };
    area.oninput();
    $("#storyModeBar").onclick = (e) => {
      const chip = e.target.closest("[data-story-mode]");
      if (!chip) return;
      storyMode = localStorage.storyMode = chip.dataset.storyMode;
      $("#storyModeBar")
        .querySelectorAll("button")
        .forEach((btn) =>
          btn.setAttribute("aria-pressed", String(btn === chip)),
        );
    };
    sectionPicker(area, originalText || draft, (text) => (originalText = text));
    bindDictation($("#input"), lang, api, stop);
  }
  if ($(".drop")) {
    const hint = $("#sourceLang");
    hint.value = ocrHint;
    hint.onchange = () => {
      ocrHint = hint.value;
      $(".ocrHint summary").textContent =
        t("Document language") + " · " + hint.selectedOptions[0].text;
    };
    hint.onchange();
    const drop = $(".drop");
    drop.ondragover = (e) => {
      e.preventDefault();
      drop.classList.add("over");
    };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      scan(e.dataTransfer.files[0]);
    };
  }
}
document.addEventListener("readinggoal", () => {
  const quote = t("One page today makes tomorrow’s book shorter.");
  modal.classList.add("goalNotice");
  openDialog(`<div class="goalHead"><h2>${t("Daily goal reached!")}</h2>
    <button data-do="close" aria-label="${t("Close")}">×</button></div>
    <p>${quote}</p><button class="secondary" id="hearGoal">${icon("sound")} ${t("Listen")}</button>
    <small role="status"></small><div class="actions">
    ${btn("goalRecall", "Quick recall", "", "primary")}
    ${btn("close", "Keep reading", "", "secondary")}</div>`);
  const listen = $("#hearGoal");
  listen.onclick = async () => {
    try {
      await playQuote(quote, uiLang, api, speed, listen);
    } catch {
      listen.nextElementSibling.textContent = t("Cannot play audio. Please retry.");
    }
  };
  modal.addEventListener("close", dismissGoal, { once: true });
});
function dismissGoal() {
  silence();
  modal.classList.remove("goalNotice");
}
function openDialog(html) {
  modal.innerHTML = html;
  modal.showModal();
}
let speed = narrationRate(localStorage.narrationRate);
function bindSpeed() {
  const listen = main.querySelector('[data-do="listen"]');
  if (!listen) return;
  const controls = document.createElement("div");
  controls.className = "playback";
  controls.lang = document.documentElement.lang;
  controls.innerHTML = `<div class="speed">
    <label>${t("Speed")} <input type="range" min="0.5" max="2" step="0.1" value="${speed}"></label>
    <button type="button" title="${t("Normal speed")}" aria-label="${t("Normal speed")}">${speed.toFixed(1)}×</button>
  </div>`;
  listen.before(controls);
  controls.prepend(listen);
  const slider = controls.querySelector("input");
  const reset = controls.querySelector(".speed button");
  slider.oninput = () => {
    speed = narrationRate(slider.value);
    reset.textContent = speed.toFixed(1) + "×";
    if (audio) audio.playbackRate = speed;
    localStorage.narrationRate = speed;
  };
  reset.onclick = () => {
    slider.value = 1;
    slider.oninput();
  };
}

function reader(html, story = false) {
  frame();
  main.innerHTML =
    '<section class="reader"><div class="row">' +
    btn(
      tab,
      t(
        {
          home: t("Back to Read"),
          library: t("Back to Library"),
          recall: t("Back to Recall"),
        }[tab],
      ),
      "back",
    ) +
    "<small>" +
    (story
      ? `<label class="slideChoice">${t("Slide text")} <select id="slideLang">${choices(item.lang)}</select></label>`
      : languages[practiceLang()]) +
    '</small></div><article class="panel">' +
    html +
    "</article></section>";
  bindSpeed();
  scrollTo(0, 0);
}
function save(extra = {}) {
  const next = [item, ...items.filter((i) => i.id !== item.id)];
  db.patch({ ...extra, reads: next });
  items = next;
}
async function start(text, sample, selected = lang) {
  if (text.trim().length < 15 || text.length > 6000)
    throw Error("Use 15 to 6,000 characters for one reading.");
  await status();
  if (!live && selected !== "en-IN")
    throw Error(
      t("Connect Sarvam for translation or choose English for local practice."),
    );
  if (!live)
    notify(
      "Offline practice uses a local excerpt and a fill-in-the-blank question.",
    );
  const result = live
    ? await api("lesson", { text, lang: selected })
    : sample || local(text);
  item = {
    ...result,
    subject: sample?.category,
    id: crypto.randomUUID(),
    lang: selected,
    text,
    created: date(),
    ai: live,
    conversational: selected === "te-IN",
  };
  save();
  extraction = draft = originalText = "";
  mode = "text";
  lesson();
}
async function generate() {
  const text = draft.trim(),
    selected = lang;
  const area = $("textarea"),
    note = $("#storyStatus");
  note.hidden = false;
  if (text.length < 80 || text.length > 6000) {
    note.textContent = t(
      "For a story, paste 80–6,000 characters. Shorter passages work with Quick Explain.",
    );
    area.focus();
    return;
  }

  note.innerHTML = progress(3);
  $("#sections").disabled = true;
  $("#excerpt").disabled = true;
  area.readOnly = true;
  $("#siteLang select").disabled = true;
  $(".language select").disabled = true;
  try {
    const useOutline = $("#outline").checked;
    const story = await api("story", {
      lang: selected,
      text,
      useOutline,
      storyMode,
    });
    if (story.reference) {
      handlers.reference();
      return;
    }
    if (!isAmbientPaused()) {
      note.innerHTML = `<div class="castDeal">${story.cast.map((c) => `<b>${esc(c.name)}</b>`).join("")}</div><div class="sceneDeal">${story.scenes.map((_, i) => `<i style="--i:${i}">${i + 1}</i>`).join("")}</div>`;
      await new Promise((resolve) => setTimeout(resolve, 880));
    }
    item = {
      ...story,
      useOutline,
      text,
      lang: selected,
      id: crypto.randomUUID(),
      created: date(),
    };
    showStory();
    extraction = draft = originalText = "";
  } catch (error) {
    note.innerHTML =
      (error.code === "UNVERIFIED"
        ? t(
            "We couldn’t verify all five scenes. Your text is still here. Try a shorter section or use Focus Reader.",
          )
        : esc(error.message)) +
      `<div class="storyRecovery">${
        error.code === "UNVERIFIED" && storyMode !== "memory"
          ? `<button type="button" class="secondary" id="retryMemoryMode">Try Memory palace mode</button>`
          : ""
      }${btn("focusRead", "Focus Reader", "book", "secondary")}</div>` +
      demoButton(btn);
    const retryBtn = $("#retryMemoryMode");
    if (retryBtn) {
      retryBtn.onclick = () => {
        storyMode = localStorage.storyMode = "memory";
        $("#storyModeBar")
          ?.querySelectorAll("button")
          .forEach((el) =>
            el.setAttribute("aria-pressed", String(el.dataset.storyMode === "memory")),
          );
        generate();
      };
    }
  } finally {
    area.readOnly = false;

    if ($("#sections")) $("#sections").disabled = false;
    area.onselect?.();
    const select = $(".language select");
    if (select) {
      select.disabled = false;
      $("#siteLang select").disabled = false;
    }
  }
}
function prepareStudy() {
  item.plan ??= studyPlan(item.created || date());
  syncDates(item);
}
function scheduleView() {
  return schedulePanel(item, btn, esc, date());
}
function practiceLang() {
  return item.readLang || item.lang;
}
function practiceText(key) {
  return messages[practiceLang()]?.[key] || key;
}
async function preparePractice() {
  const lang = practiceLang();
  if (item.sample && !item.practice?.verified) delete item.practice;
  if (
    !item.sample &&
    !item.quizVerified &&
    !item.questions?.every((q) => q.blank && q.question.includes("_____"))
  ) {
    delete item.practice;
    delete item.questions;
    delete item.run;
  }
  if (item.practice?.lang === lang) return item.practice;
  const facts = item.scenes.map((s) => s.meaning || s.excerpt);
  let material;
  if (item.sample && item.topic === "Biology") {
    material = biologyPractice(lang, item.questions?.length);
  } else {
    if (!item.questions?.length) {
      if (item.sample) item.questions = sampleQuestions(item);
      else {
        try {
          item.questions = (
            await api("questions", {
              lang: item.lang,
              facts: item.scenes.map((s) => s.excerpt),
            })
          ).questions;
          item.quizVerified = true;
        } catch (e) {
          notify(e.message + " Using local fill-in-the-blank practice.");
          item.questions = blanks(item);
        }
      }
    }
    if (!item.questions.length) throw Error(t("Please try again."));
    if (lang === item.lang) return { lang, facts, questions: item.questions };
    const translated = await api("questions", {
      lang,
      facts: item.scenes.map((s) => s.excerpt),
      questions: item.questions,
    });
    material = { lang, ...translated };
  }
  item.practice = { ...material, verified: true };
  save();
  return material;
}
function questionBank() {
  return item.practice?.lang === practiceLang()
    ? item.practice.questions
    : item.questions;
}
async function beginQuiz(demo = false) {
  prepareStudy();
  const { questions } = await preparePractice();
  if (item.run) return showQuestion();
  if (demo) item.demo ??= structuredClone(item.plan);
  const plan = demo ? item.demo : item.plan;
  item.run = {
    ...startRound(plan, questions.length, demo ? due(plan) : date()),
    demo,
  };
  save();
  showQuestion();
}
function usesLocalBank() {
  return (
    item.sample &&
    (item.topic === "Biology" || ["en-IN", "te-IN"].includes(practiceLang()))
  );
}
function answerField(notes = false) {
  if (notes && live)
    return `<textarea aria-label="${t("Your answer")}" maxlength="6000" placeholder="${practiceText("Type here or speak your answer…")}"></textarea>${convertButton(practiceLang(), live)}${dictationBar()}`;
  return `<textarea aria-label="${t("Your answer")}" maxlength="6000" placeholder="${practiceText("Type here or speak your answer…")}"></textarea>${convertButton(practiceLang(), live)}
 <div class="row voiceBar">${btn("speak", "Speak answer", "mic", "secondary")}<small id="micStatus" role="status">${practiceText("Speak for up to 90 seconds or type. Edit before submitting.")}</small></div>`;
}
// A personal practice round never advances the scheduled review dates.
function reviewPins(queue, facts) {
  const index = queue.shift();
  if (index == null) {
    reader(`<h2>${t("Review complete!")}</h2><div class="actions">
      ${item.pinned.length ? btn("practisePins", "Try again", "recall", "secondary") : ""}
      ${btn("returnStory", "Back to story", "book", "primary")}</div>`);
    return;
  }
  const fact = facts[index];
  const [card] = blanks({ scenes: [{ excerpt: fact }] });
  reader(`<div class="tag">${t("From memory")} · ${t("Scene")} ${index + 1}</div>
    <p class="prose" lang="${practiceLang()}">${esc(card?.question || practiceText("Tell the main idea in your own words."))}</p>
    <textarea aria-label="${t("Your answer")}" placeholder="${t("Your answer")}" maxlength="1000" rows="2"></textarea>
    <div class="actions"><button class="primary" id="revealFact">${t("Show answer")}</button>
    ${btn("returnStory", "Back to story", "back")}</div>`);
  $("#revealFact").onclick = () => {
    $("textarea").readOnly = true;
    $(".reader .actions").innerHTML =
      `<aside class="meaning" lang="${practiceLang()}">${
        card
          ? esc(fact)
              .split(esc(card.answer))
              .join("<strong>" + esc(card.answer) + "</strong>")
          : esc(fact)
      }</aside>
      <button class="primary" id="remembered">${t("Got it")}</button>
      <button class="secondary" id="keepFact">${t("Keep for review")}</button>`;
    $("#remembered").onclick = () => {
      item.pinned = item.pinned.filter((n) => n !== index);
      save();
      reviewPins(queue, facts);
    };
    $("#keepFact").onclick = () => reviewPins(queue, facts);
    $("#remembered").focus();
  };
}

function retell() {
  source = practiceText("Tell the main idea in your own words.");
  reader(`<div class="tag">${t("From memory")}</div><h2>${esc(source)}</h2>
 ${btn("listen", "Listen", "sound")}${answerField(true)}
 <div class="actions">${btn("compare", "Compare with chapter", "right", "primary")}${btn("returnStory", "Back to story", "book")}</div>`);
  bindDictation($(".reader"), practiceLang(), api, stop);
}
async function compare() {
  const text = $("textarea").value.trim();
  if (!text) throw Error("Speak or type an explanation first.");
  const { facts } = await preparePractice();
  reader(`<div class="tag">${t("Self-check")}</div><h2>${practiceText("What did you remember?")}</h2><p>${esc(text)}</p>
 <h3>${t("Key points")}</h3>${facts.map((fact) => `<aside class="meaning">${esc(fact)}</aside>`).join("")}
 <div class="actions">${btn("retell", "Try again", "mic", "secondary")}${btn("beginQuiz", "Take quiz", "right", "primary")}${btn("returnStory", "Back to story", "book")}</div>`);
}
function showQuestion() {
  const run = item.run,
    q = questionBank()[run.queue[run.index]];
  source = q.question;
  reader(`<div class="tag">${run.demo ? t("Demo") + " · " + run.today : run.scheduled ? t("Scheduled review") : t("Recall")} · ${run.index + 1} of ${run.queue.length}</div>
 <h2 lang="${practiceLang()}">${esc(q.question)}</h2>
 <p class="muted">${q.blank ? practiceText("Say or type the missing word.") : practiceText("Answer from memory.")}</p>
 ${btn("listen", "Listen", "sound")}${answerField()}
 <div class="actions">${btn("checkStory", "Check answer", "right", "primary")}${btn("passQuestion", "I don’t know", "", "secondary")}</div>`);
}
async function checkStoryAnswer(skip = false) {
  const run = item.run,
    index = run.queue[run.index],
    q = questionBank()[index];
  const reply = skip ? "" : $("textarea").value.trim();
  if (!skip && !reply) throw Error("Enter your answer or choose I don’t know.");
  let correct = false,
    feedback = "";
  const close = reply && spellingHint(reply, q.answer);
  if (close) {
    correct = true;
    feedback =
      practiceLang() === "te-IN"
        ? "చాలా దగ్గరగా చెప్పారు! చిన్న స్పెల్లింగ్ పొరపాటే. పాయింట్ మీకే."
        : practiceText("Just a spelling slip. You get the point.");
  } else if (reply) {
    if (q.blank) correct = reply.toLowerCase() === q.answer.toLowerCase();
    else if (usesLocalBank())
      correct = localGrade(
        { ...item, lang: practiceLang(), questions: questionBank() },
        index,
        reply,
      );
    else
      ({ correct, feedback } = await api("grade", {
        question: q.question,
        answer: q.answer,
        lang: practiceLang(),
        reply,
      }));
  }
  if (!correct) run.missed.push(index);
  run.index++;
  const last = run.index === run.queue.length;
  if (last) finishRound();
  save();
  reader(`<div class="tag">${close ? practiceText("You were close!") : correct ? practiceText("Got it") : practiceText("Worth another look")}</div>
 <h2>${esc(q.question)}</h2>
 ${reply ? `<p>${t("Your answer")} · ${esc(reply)}</p>` : ""}
 <aside class="meaning"><strong>${close ? t("Correct spelling") : t("Key idea")}</strong>${esc(q.answer)}</aside>
 <p>${esc(feedback || (correct ? practiceText("You recalled the key idea.") : practiceText("Try saying the key idea once before moving on.")))}</p>
 ${usesLocalBank() ? "<small>" + practiceText("Local practice checks keywords.") + "</small>" : ""}
 <div class="actions">${btn(last ? "roundResult" : "nextQuestion", last ? t("See progress") : t("Next question"), "right", "primary")}</div>`);
}
function finishRound() {
  const run = item.run,
    plan = run.demo ? item.demo : item.plan;
  const earned = complete(plan, run);
  item.latest = {
    total: run.queue.length,
    missed: run.missed,
    demo: run.demo,
    earned,
  };
  if (!run.demo) {
    recordAnswers(item, run.queue.length - run.missed.length, run.queue.length);
    syncDates(item);
    if (!run.missed.length) {
      days = [...new Set([...days, date()])];
      db.patch({ days });
    }
  }
  delete item.run;
}
function roundResult() {
  const { total, missed } = item.latest;
  reader(
    `<h2>${total - missed.length} / ${total} · ${t("Correct")}</h2><p>${missed.length ? practiceText("Missed questions come back tomorrow.") : item.latest.earned ? practiceText("Review complete!") : practiceText("Practice complete.")}</p>${scheduleView()}<div class="actions">${btn("readAgain", "Read again", "book", "secondary")}${btn("library", "Open library", "library", "secondary")}</div>`,
  );
  if (total - missed.length > 0)
    celebrate(innerWidth * 0.5, innerHeight * 0.3, 30);
}

function moveSlide(delta) {
  const next = Math.max(0, Math.min(4, (item.slide || 0) + delta));
  jumpToSlide(next, delta);
}
function jumpToSlide(target, direction = target - (item.slide || 0)) {
  const resumeAuto = autoStory;
  item.slide = Math.max(0, Math.min(4, target));
  item.visited = [...new Set([...(item.visited || []), item.slide])];
  showStory();
  if (resumeAuto) {
    autoStory = true;
    item.autoPlaying = true;
    const allBtn = $('[data-do="playAllScenes"]');
    if (allBtn)
      allBtn.innerHTML =
        '<span class="eqBars" aria-hidden="true"><i></i><i></i><i></i></span>' +
        t("Stop full story");
  }
  if (!isAmbientPaused()) {
    const story = $(".story");
    story?.animate(
      [
        {
          opacity: 0.72,
          transform: "translateX(" + (direction < 0 ? -22 : 22) + "px)",
        },
        { opacity: 1, transform: "translateX(0)" },
      ],
      { duration: 280, easing: "cubic-bezier(.2,.75,.28,1)" },
    );
  }
}
const slideCache = new WeakMap();
let displayedChapter;
function bindSlideLanguage() {
  displayedChapter = item;
  const chapter = item,
    index = chapter.slide || 0,
    original = chapter.scenes[index];
  const picker = $("#slideLang"),
    section = $(".story");
  const slideLang = practiceLang();
  const translations = slideCache.get(chapter) || new Map();
  if (chapter.reading && !translations.has(slideLang))
    translations.set(slideLang, chapter.reading);
  slideCache.set(chapter, translations);
  const bodySample =
    chapter.sample &&
    chapter.topic === "Biology" &&
    original.excerpt === bodyville("en-IN").scenes[index].excerpt;
  if (!live && !bodySample && !chapter.reading?.scenes[index]) {
    picker.value = chapter.lang;
    picker.disabled = true;
    return;
  }
  const panel = section.closest("article");
  function refreshSchedule() {
    panel.querySelector(".tracker").outerHTML = scheduleView();
    panel.querySelectorAll(".world").forEach((el) => reveal.observe(el));
  }
  const notice = document.createElement("div");
  notice.className = "slideNotice";
  notice.hidden = true;
  panel.before(notice);
  picker.value = slideLang;
  picker.onchange = async () => {
    const target = picker.value;
    const name = nativeNames[target] || languages[target];
    const previous = displayedChapter.lang;
    stop();
    notice.hidden = true;
    const request = new AbortController();
    slideRequest = request;
    picker.disabled = panel.inert = true;
    section.setAttribute("aria-busy", "true");
    try {
      let view = chapter,
        added = false;
      if (target !== chapter.lang) {
        let translation = translations.get(target);
        if (!translation && bodySample) translation = bodyville(target);
        if (!translation?.scenes[index]) {
          notice.innerHTML = `<span role="status" class="translating">${t("Loading…")} ${name}</span><button type="button">${t("Cancel")}</button>`;
          notice.querySelector("button").onclick = () => request.abort();
          notice.hidden = false;
          const result = await api(
            "slide",
            {
              lang: target,
              title: chapter.title,
              cast: chapter.cast,
              heading: original.heading,
              body: original.body,
              excerpt: original.excerpt,
              labels: original.visual?.slice(3),
              glossary: translation
                ? { title: translation.title, cast: translation.cast }
                : undefined,
            },
            AbortSignal.any([request.signal, AbortSignal.timeout(75000)]),
          );
          request.signal.throwIfAborted();
          if (!picker.isConnected) return;
          translation ??= {
            title: result.title,
            cast: result.cast,
            scenes: [],
          };
          translation.scenes[index] = result.scene;
          added = true;
        }
        translations.set(target, translation);
        const scene = translation.scenes[index];
        // Keep source evidence and progress on the saved chapter, separate from the display.
        const scenes = chapter.scenes.slice();
        scenes[index] = {
          ...original,
          heading: scene.heading,
          body: scene.body,
          meaning: scene.meaning || scene.excerpt,
          visual:
            scene.labels && original.visual
              ? [...original.visual.slice(0, 3), ...scene.labels]
              : undefined,
        };
        view = {
          ...chapter,
          lang: target,
          title: translation.title,
          cast: translation.cast,
          scenes,
        };
      }
      if (!picker.isConnected) return;
      if (target !== practiceLang() || added) {
        if (target !== practiceLang()) delete chapter.practice;
        chapter.readLang = target;
        chapter.readTitle = view.title;
        chapter.reading =
          bodySample || target === chapter.lang
            ? undefined
            : translations.get(target);
        save();
        refreshSchedule();
      }
      displayedChapter = view;
      section.lang = target === "od-IN" ? "or-IN" : target;
      section.innerHTML = storyContent(view, btn, esc);
      bindSpeed();
      notice.hidden = true;
      source = narration(view.scenes[index], target);
    } catch (error) {
      if (picker.isConnected) {
        picker.value = previous;
        // If the next scene could not load, keep recall aligned with the visible language.
        if (practiceLang() !== previous) {
          chapter.readLang = previous;
          chapter.readTitle = displayedChapter.title;
          delete chapter.reading;
          delete chapter.practice;
          save();
          refreshSchedule();
        }
        notice.hidden = request.signal.aborted;
        if (!notice.hidden) {
          notice.innerHTML = `<span role="alert">${t("Translation unavailable")} · ${name} ${error.code ? esc(error.message) : ""}</span>
            <button type="button">${t("Try again")}</button>
            <button type="button" aria-label="${t("Cancel")}">×</button>`;
          notice.querySelector("button").onclick = () => {
            picker.value = target;
            picker.onchange();
          };
          notice.lastElementChild.onclick = () => {
            notice.hidden = true;
          };
        }
      }
    } finally {
      section.removeAttribute("aria-busy");
      picker.disabled = panel.inert = false;
      if (slideRequest === request) slideRequest = undefined;
    }
  };
  if (slideLang !== chapter.lang) picker.onchange();
}
function showStory() {
  if (!item.id) {
    const id = item.questions
      ? "bodyville-" + item.lang
      : "example-" + examples.indexOf(item);
    item = items.find((x) => x.id === id) || {
      ...item,
      id,
      sample: true,
      created: date(),
    };
  }
  prepareStudy();
  save();
  const current = item.scenes[item.slide || 0];
  source = narration(current, item.lang);
  reader(
    storyPage(item, btn, esc) + readerTools(item, btn) + scheduleView(),
    true,
  );
  bindSlideLanguage();
  watchReading(item);
  bindSubject(item, save);
}
function lesson() {
  source = item.explanation;
  reader(
    '<div class="tag">' +
      (item.ai
        ? t("Explanation")
        : item.terms
          ? t("Sample reading")
          : t("Key excerpt")) +
      "</div><h2>" +
      esc(item.title) +
      '</h2><p class="prose">' +
      esc(source) +
      "</p><details " +
      (item.terms ? "open" : "") +
      "><summary>" +
      t("Original page") +
      "</summary><p>" +
      esc(item.text) +
      '</p></details><div class="actions">' +
      btn("listen", "Listen", "sound", "secondary") +
      btn("quiz", "Test my recall", "right", "primary") +
      "</div>" +
      (item.lang === "te-IN" && !item.conversational
        ? btn("refreshTelugu", "New conversational lesson", "book", "secondary")
        : "") +
      readerTools(item, btn) +
      btn("remove", "Remove from library", "", "muted"),
  );
  watchReading(item);
  bindSubject(item, save);
}
function quiz() {
  source = item.question;
  reader(
    '<div class="tag">' +
      t("Active recall") +
      "</div><h2>" +
      esc(source) +
      "</h2>" +
      btn("listen", "Listen", "sound", "secondary") +
      '<textarea maxlength="6000" aria-label="' +
      t("Your answer") +
      '" placeholder="' +
      t("Answer in your own words…") +
      '"></textarea>' +
      convertButton(item.lang, live) +
      '<div class="muted" role="status" id="micStatus">' +
      t("Speak for up to 90 seconds. Record again to add more.") +
      '</div><div class="row">' +
      btn("speak", "Speak answer", "mic", "secondary") +
      btn("check", "Check answer", "right", "primary") +
      "</div>",
  );
}
function when(i) {
  return !i.days
    ? t("Ready for a first recall")
    : !i.days.length
      ? t("Reviews complete")
      : i.days[0] <= date()
        ? t("Due now")
        : t("Next recall") +
          " · " +
          new Date(i.days[0] + "T12:00").toLocaleDateString(
            lang === "od-IN" ? "or-IN" : lang,
            {
              day: "numeric",
              month: "short",
            },
          );
}
async function grade() {
  reply = $("textarea").value.trim();
  if (!reply) throw Error("Type or speak your answer first.");
  if (reply.length > 6000)
    throw Error("Shorten your answer to 6,000 characters.");
  const clean = (s) =>
    s
      .trim()
      .toLowerCase()
      .replace(/[.!?।]+$/, "");
  const ok = item.terms
    ? item.terms.some((t) => clean(reply).includes(t))
    : clean(reply) === clean(item.answer);
  const result = spellingHint(reply, item.answer)
    ? {
        correct: true,
        feedback: "You were close! Just a spelling slip. You get the point.",
      }
    : item.ai
      ? await api("grade", {
          lang: item.lang,
          question: item.question,
          answer: item.answer,
          reply,
        })
      : {
          correct: ok,
          feedback: ok
            ? t("Your answer matches the key idea.")
            : t(
                "Compare your answer with the passage below. Local practice checks key words only.",
              ),
        };
  recordAnswers(item, Number(result.correct), 1);
  const previous = item.history?.at(-1);
  item.history = [
    ...(item.history || []),
    { reply, day: date(), correct: result.correct },
  ].slice(-10);
  if (result.correct) {
    schedule(item);
    days = [...new Set([...days, date()])];
    db.patch({ days });
  }
  save();
  source = item.answer;
  reader(
    '<div class="tag">' +
      t("Recall feedback") +
      "</div><h2>" +
      (result.correct ? t("Well remembered!") : t("Give it another go")) +
      "</h2><p>" +
      esc(result.feedback) +
      '</p><p class="muted">' +
      t("Your answer") +
      " · " +
      esc(reply) +
      "</p>" +
      (previous
        ? "<details><summary>" +
          t("Compare with your last answer") +
          " · " +
          esc(previous.day) +
          "</summary><p>" +
          esc(previous.reply) +
          "</p></details>"
        : "") +
      '<div class="result"><b>' +
      t("Model answer") +
      "</b><p>" +
      esc(item.answer) +
      "</p>" +
      btn("listen", "Listen", "sound") +
      "</div>" +
      (result.correct
        ? "<p><b>" +
          when(item) +
          "</b></p><small>" +
          t("Review days 1, 3 and 7") +
          " · " +
          (3 - item.days.length) +
          " " +
          t("of 3 completed") +
          "</small>" +
          (item.days.length
            ? "<div>" +
              btn("calendar", "Add reviews to calendar", "recall") +
              "</div>"
            : "")
        : "") +
      '<div class="actions">' +
      (result.correct
        ? btn("recall", "View reviews", "recall", "primary")
        : btn("quiz", "Try again", "recall", "primary")) +
      btn("lesson", "Read again", "book", "secondary") +
      "</div>",
  );
  if (result.correct) celebrate(innerWidth * 0.5, innerHeight * 0.3, 28);
}
function list(page) {
  tab = page;
  frame();
  if (page === "library") {
    libraryView(main, items, esc);
    const shelf = document.createElement("div");
    main.querySelector(".personalShelf").before(shelf);
    booksInLibrary(shelf, editDocument, notify)
      .then((count) => (shelf.dataset.count = count))
      .catch(() => {});
    for (const button of main.querySelectorAll("[data-quote]")) {
      button.onclick = async () => {
        try {
          await playQuote(
            button.previousElementSibling.textContent,
            uiLang,
            api,
            speed,
            button,
          );
        } catch {
          notify(t("Cannot play audio. Please retry."));
        }
      };
    }
    manage({
      db,
      api,
      speed: () => speed,
      esc,
      notify,
      modal,
      openDialog,
      refresh: () => {
        items = db.data.reads;
        days = db.data.days;
        item = undefined;
        list("library");
      },
    });
    scrollTo(0, 0);
    return;
  }
  const rows = items
    .filter((i) => i.days?.length)
    .sort((a, b) => a.days[0].localeCompare(b.days[0]));
  const hasPins = items.some((c) => c.pinned?.length);
  const recallSvg = `<svg class="emptyArt" viewBox="0 0 160 112" aria-hidden="true">
    <ellipse cx="80" cy="98" rx="52" ry="8" fill="#d9e7d9"/>
    <rect x="28" y="34" width="66" height="50" rx="10" transform="rotate(-10 61 59)" fill="#fcebc2" stroke="#d4b375" stroke-width="1.5"/>
    <rect x="54" y="26" width="70" height="54" rx="10" transform="rotate(6 89 53)" fill="#fffefa" stroke="#b9cebd" stroke-width="1.5"/>
    <path d="M69 44h38M69 54h30M69 64h20" stroke="#7aa38e" stroke-width="3" stroke-linecap="round"/>
    <circle cx="118" cy="24" r="14" fill="#126252"/>
    <path d="M112 24l4 4 8-8" fill="none" stroke="#fff3c8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M25 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#e69e4a"/>
    <circle cx="140" cy="70" r="3" fill="#e69e4a" opacity=".7"/>
  </svg>`;
  if (!db.data.cards.length && !rows.length && !hasPins) {
    main.innerHTML =
      '<section class="reader"><h2>' +
      t("Recall schedule") +
      '</h2><div class="recallEmpty">' +
      recallSvg +
      "<h3>" +
      t("Save a word or key idea to start") +
      "</h3><p>" +
      t(
        "Read a short passage, tap words to learn them, or complete a story quiz. Reviews return on days 1, 3, 7 and 14.",
      ) +
      '</p><div class="actions">' +
      btn("focusSample", "Try a 2-minute read", "book", "primary") +
      btn("bodyville", "Try Bodyville · Blood cells", "recall", "secondary") +
      "</div></div></section>";
    return;
  }
  main.innerHTML =
    '<section class="reader">' +
    deckBanner(db.data.cards) +
    "<h2>" +
    t("Recall schedule") +
    '</h2><p class="muted">' +
    t(
      "Story reviews are scheduled for days 1, 3, 7 and 14. Quick Explain uses days 1, 3 and 7.",
    ) +
    "</p>" +
    items
      .map((chapter, index) =>
        chapter.pinned?.length
          ? `<button class="entry pinnedEntry" data-do="practisePins" data-index="${index}">
      <span><b>${esc(chapter.readTitle || chapter.title)}</b><small>${t("Practise pinned facts")} · ${chapter.pinned.length}</small></span>${icon("recall")}</button>`
          : "",
      )
      .join("") +
    (rows.length
      ? rows
          .map((i) =>
            btn(
              "open" + items.indexOf(i),
              "<span><b>" +
                esc(i.readTitle || i.title) +
                "</b><small>" +
                languages[i.readLang || i.lang] +
                " · " +
                (i.plan
                  ? i.plan.done + " " + t("of 4 reviews done") + " · " + when(i)
                  : i.scenes
                    ? t("Story") + " · " + t("5 scenes")
                    : when(i)) +
                "</small></span>" +
                icon("right"),
              "",
              "entry",
            ),
          )
          .join("")
      : '<div class="panel">' +
        t("No upcoming reviews. Complete a recall to schedule one.") +
        '<div class="actions">' +
        btn("home", "Read a page", "book", "primary") +
        "</div></div>") +
    "</section>";
}
async function listen(b, onFinished) {
  if (
    !onFinished &&
    (narrationRequest || audio || window.speechSynthesis?.speaking)
  ) {
    stop();
    return;
  }
  const id = version;
  const speechLang = $("#slideLang")?.value || practiceLang();
  if (live && (item.ai || item.scenes)) {
    const request = new AbortController();
    narrationRequest = request;
    b.innerHTML = icon("stop") + t("Loading…") + " · " + t("Cancel");
    let data;
    try {
      data = await api(
        "listen",
        { text: source, lang: speechLang },
        AbortSignal.any([request.signal, AbortSignal.timeout(45000)]),
      );
    } catch {
      if (request.signal.aborted) return;
      throw Error(t("Cannot play audio. Please retry."));
    } finally {
      if (narrationRequest === request) narrationRequest = undefined;
    }
    if (
      request.signal.aborted ||
      id !== version ||
      speechLang !== ($("#slideLang")?.value || practiceLang())
    )
      return;
    const clip = new Audio(
      "data:" + (data.mime || "audio/wav") + ";base64," + data.audio,
    );
    audio = clip;
    stopHighlight = readAlong(source, speechLang, clip);
    clip.preservesPitch = true;
    clip.playbackRate = speed;
    clip.onended = () => {
      if (audio !== clip) return;
      const next = onFinished;
      if (next) {
        stopHighlight?.();
        stopHighlight = null;
        audio = null;
        b.innerHTML = icon("sound") + t("Listen");
        next();
      } else {
        stop();
      }
    };
    clip.onerror = () => {
      if (audio !== clip) return;
      stop();
      notify("Cannot play audio. Please retry.");
    };
    try {
      await clip.play();
      if (audio !== clip) return;
    } catch {
      if (audio !== clip) return;
      stop();
      throw Error(t("Cannot play audio. Please retry."));
    }
  } else {
    if (!window.speechSynthesis)
      throw Error(
        "Browser speech unavailable. Use a browser with speech support.",
      );
    const u = new SpeechSynthesisUtterance(source);
    u.lang = speechLang;
    stopHighlight = readAlong(source, speechLang, u);
    u.rate = speed;
    u.onend = () => {
      if (id !== version) return;
      const next = onFinished;
      if (next) {
        stopHighlight?.();
        stopHighlight = null;
        b.innerHTML = icon("sound") + t("Listen");
        next();
      } else {
        stop();
      }
    };
    u.onerror = (e) => {
      if (id !== version) return;
      if (!["interrupted", "canceled"].includes(e.error))
        notify("Browser voice unavailable.");
      stop();
    };
    speechSynthesis.speak(u);
  }
  b.innerHTML =
    '<span class="eqBars" aria-hidden="true"><i></i><i></i><i></i></span>' +
    t("Stop");
}
async function playAllScenesFromCurrent() {
  const listenBtn = $('[data-do="listen"]');
  if (!listenBtn || !item?.scenes) return;
  autoStory = true;
  item.autoPlaying = true;
  const allBtn = $('[data-do="playAllScenes"]');
  if (allBtn)
    allBtn.innerHTML =
      '<span class="eqBars" aria-hidden="true"><i></i><i></i><i></i></span>' +
      t("Stop full story");
  try {
    await listen(listenBtn, () => {
      if (!autoStory || !item?.scenes) return;
      if ((item.slide || 0) < 4) {
        jumpToSlide((item.slide || 0) + 1, 1);
        setTimeout(() => {
          if (autoStory && item?.scenes) playAllScenesFromCurrent();
        }, 420);
      } else {
        stop();
        notify("Story complete! Ready for recall?");
      }
    });
  } catch (err) {
    stop();
    notify(err.message);
  }
}
function editDocument(text) {
  if (modal.open) modal.close();
  extraction = text;
  draft = originalText = cleanDocument(text);
  mode = "text";
  home();
  $("#documentDraft").focus({ preventScroll: true });
  $("#input").scrollIntoView({ block: "start" });
}
async function scan(file) {
  if (!file || busy) return;
  busy = true;
  try {
    openDialog(progress(1));
    if (/\.epub$/i.test(file.name) || file.type === "application/epub+zip") {
      const book = await importBook(file);
      if (!modal.open) return;
      modal.innerHTML = `<button data-do="close" class="secondary">${t("Back")}</button>`;
      chapterShelf(modal, book, editDocument, notify).open = true;
      return;
    }
    const language = $("#sourceLang")?.value || "indic";
    const text =
      file.type === "application/pdf" || /\.pdf$/i.test(file.name)
        ? await readPdf(file, language, api, modal, live)
        : await readFile(file, language, api);
    if (!modal.open) return;
    editDocument(text);
  } catch (e) {
    modal.close();
    notify(
      e.name === "InvalidStateError"
        ? t("Use a clearer photo or paste the passage.")
        : e.message,
    );
  } finally {
    busy = false;
  }
}
for (const id of ["camera", "photo"])
  $("#" + id).onchange = (e) => {
    scan(e.target.files[0]);
    e.target.value = "";
  };
async function snap() {
  if (matchMedia("(pointer:coarse)").matches) return $("#camera").click();
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: { ideal: 1920 }, facingMode: { ideal: "environment" } },
  });
  openDialog(
    '<video autoplay muted playsinline style="width:100%"></video><div class="actions">' +
      btn("capture", "Capture", "camera", "primary") +
      btn("close", "Cancel") +
      "</div>",
  );
  $("video").srcObject = stream;
  modal.onclose = () => {
    stream.getTracks().forEach((t) => t.stop());
    modal.onclose = null;
  };
}
function calendar() {
  const stamp =
    new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gurthundi//Recall//EN",
  ];
  for (const day of item.days)
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + item.id + "-" + day + "@gurthundi",
      "DTSTAMP:" + stamp,
      "DTSTART;VALUE=DATE:" + day.replaceAll("-", ""),
      "SUMMARY:Gurthundi reading review",
      "DESCRIPTION:Open Recall in the browser where you saved your page.",
      "END:VEVENT",
    );
  lines.push("END:VCALENDAR", "");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([lines.join("\r\n")], { type: "text/calendar" }),
  );
  link.download = "gurthundi-reviews.ics";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
modal.addEventListener("close", silence);
function showFocus() {
  focusView(item, {
    reader,
    watchReading,
    db,
    save,
    api,
    modal,
    openDialog,
    esc,
    notify,
    speed: () => speed,
    choices,
    live,
    teach(opts) {
      openTeachOwl({
        ...opts,
        api,
        db,
        esc,
        notify,
        reader,
        celebrate: () => celebrate(innerWidth * 0.5, innerHeight * 0.3, 26),
        recordAnswer: (right, total) => {
          recordAnswers(item, right, total);
          save();
        },
        recordVoice: (b) =>
          recordAnswer(b, { stop, language: opts.lang, live, api, notify }),
      });
    },
    finish() {
      finishReading(item);
      save();
      celebrate(innerWidth * 0.5, innerHeight * 0.35, 32);
      list("recall");
    },
  });
}
function reviewWords(all) {
  tab = "recall";
  deckRound(all, {
    db,
    reader,
    api,
    esc,
    choices,
    notify,
    setCard: (card) => {
      item = { lang: card.lang };
    },
  });
}
const handlers = {
  shareCards: async () => {
    const link = shareLink(item);
    if (link.length > 60000) throw Error(t("Choose a smaller file."));
    openDialog(`<h2>${t("Share")} · ${t("5 scenes")}</h2><p>${t("Anyone with this link can read the five scenes.")}</p>
      <input readonly id="storyLink"><div class="actions"><button id="copyStory" class="primary">${t("Copy link")}</button><button data-do="close">${t("Back")}</button></div>`);
    $("#storyLink").value = link;
    $("#copyStory").onclick = async (e) => {
      try {
        await navigator.clipboard.writeText(link);
        e.target.textContent = "✓ " + t("Copy link");
      } catch {
        $("#storyLink").select();
      }
    };
  },
  focusRead: () => {
    item = makeReading(draft.trim(), lang);
    save();
    extraction = draft = originalText = "";
    showFocus();
  },
  focusSample: (b) => {
    const i = Number(
      b.dataset.i ??
        (metrics(db.data.log).streak && !(db.data.log[date()]?.ms >= 60000)
          ? Math.floor(Date.now() / 86400000) % readings.length
          : 0),
    );
    item =
      items.find((x) => x.id === "focus-" + i) ||
      makeReading(readings[i].text, lang, i);
    item.lang = lang;
    if (item.finished) item.part = 0;
    save();
    showFocus();
  },
  dueWords: () => reviewWords(false),
  practiceWords: () => reviewWords(true),
  health: async () => {
    await status();
    openDialog(diagnostics(live, esc));
  },
  probe: async (b) => {
    b.disabled = true;
    const out = modal.querySelector("[role=status]");
    out.textContent = "Testing…";
    try {
      await api("transliterate", { text: "namaskaram", lang: "te-IN" });
      live = true;
      modal.innerHTML = diagnostics(live, esc);
    } catch (e) {
      out.textContent = e.message;
    }
  },

  convert: async (button) => {
    try {
      await convert(button, api);
    } catch (error) {
      if (modal.open)
        modal.querySelector('[role="status"]').textContent = error.message;
      else throw error;
    }
  },
  begin: () => {
    mode = "photo";
    home();
    const target = $('#input [data-do="browse"]');
    target.focus({ preventScroll: true });
    $(".panel").scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  },
  reference: () => {
    frame();
    main.innerHTML = `<section class="reader">${btn("paste", "Back to Read", "back")}
      <article class="panel"><div class="tag">${t("Original page")}</div>
      <p class="documentText">${esc(draft)}</p></article></section>`;
    scrollTo(0, 0);
  },
  pinFact: () => {
    const index = item.slide || 0;
    const pinned = item.pinned || [];
    item.pinned = pinned.includes(index)
      ? pinned.filter((n) => n !== index)
      : [...pinned, index];
    save();
    $(".pins").innerHTML = pinControls(item, btn);
    $('[data-do="pinFact"]').focus({ preventScroll: true });
  },
  practisePins: async (button) => {
    if (button.dataset.index != null)
      item = items[Number(button.dataset.index)];
    const lang = practiceLang();
    const scenes = lang === item.lang ? item.scenes : item.reading?.scenes;
    let facts = scenes?.map((s) => s?.meaning || s?.excerpt);
    if (
      lang === "en-IN" &&
      item.scenes.every((s) => matchesScript(s.excerpt, lang))
    )
      facts = item.scenes.map((s) => s.excerpt);
    if (item.pinned.some((n) => !facts?.[n]))
      facts = (await preparePractice()).facts;
    reviewPins(item.pinned.slice(), facts);
  },
  retell,
  teachOwl: () => {
    const view = displayedChapter || item;
    const idx = item.slide || 0;
    const sceneSource = view.scenes
      ? (view.scenes[idx].meaning || view.scenes[idx].excerpt)
      : item.text;
    openTeachOwl({
      source: sceneSource,
      lang: practiceLang(),
      title: view.title,
      readingId: item.id,
      sceneIndex: view.scenes ? idx : undefined,
      api,
      db,
      esc,
      notify,
      reader,
      celebrate: () => celebrate(innerWidth * 0.5, innerHeight * 0.3, 26),
      recordAnswer: (right, total) => {
        recordAnswers(item, right, total);
        save();
      },
      recordVoice: (b) =>
        recordAnswer(b, { stop, language: practiceLang(), live, api, notify }),
      back: showStory,
    });
  },
  compare,
  returnStory: showStory,
  bodyville: () => {
    item = bodyville(lang);
    showStory();
  },
  beginQuiz: () => beginQuiz(false),
  skipReview: () => beginQuiz(true),
  resetDemo: () => {
    delete item.demo;
    if (item.run?.demo) delete item.run;
    save();
    showStory();
  },
  resumeQuiz: () => beginQuiz(false),
  checkStory: () => checkStoryAnswer(),
  passQuestion: () => checkStoryAnswer(true),
  nextQuestion: showQuestion,
  roundResult,
  readAgain: () => {
    item.slide = 0;
    showStory();
  },
  prevSlide: () => moveSlide(-1),
  nextSlide: () => moveSlide(1),
  jumpSlide: (button) => jumpToSlide(Number(button.dataset.slide || 0)),
  playAllScenes: () => {
    if (autoStory) stop();
    else playAllScenesFromCurrent();
  },
  saveSceneCard: (button) => {
    const idx = item.slide || 0;
    const view = displayedChapter || item;
    const scene = view.scenes[idx];
    const meaning = scene.meaning || scene.excerpt;
    const card = newCard({
      word: scene.heading.slice(0, 80),
      sentence: scene.excerpt.slice(0, 900),
      meaning: meaning.slice(0, 900),
      source: view.title,
      lang: practiceLang(),
      kind: "concept",
    });
    db.patch({ cards: saveCard(db.data.cards, card) });
    item.deckSaved = [...new Set([...(item.deckSaved || []), idx])];
    save();
    $(".pins").innerHTML = pinControls(item, btn);
    celebrate(button.getBoundingClientRect().left + 60, button.getBoundingClientRect().top, 16);
    notify("Added scene fact to your Recall deck!");
  },
  replay: () => {
    const svg = $(".panorama");
    svg.setCurrentTime(0);
  },
  generate,
  rewrite: () => {
    extraction = "";
    draft = originalText = item.text;
    lang = localStorage.chapterLanguage = item.lang;
    mode = "text";
    home();
    $("textarea").focus();
    scrollTo(0, 0);
  },
  calendar,
  home,
  upload: () => {
    mode = "photo";
    home();
  },
  paste: () => {
    mode = "text";
    home();
    $("textarea").focus();
  },
  start: () => start(draft.trim()),
  refreshTelugu: () => start(item.text, null, item.lang),
  browse: () => $("#photo").click(),
  snap,
  capture: () => {
    const v = $("video"),
      c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    if (!c.width) return;
    c.getContext("2d").drawImage(v, 0, 0);
    modal.close();
    c.toBlob(scan, "image/jpeg", 0.92);
  },
  library: () => list("library"),
  goalRecall: () => {
    const scene = item.scenes && displayedChapter.scenes[item.slide || 0];
    const passage = scene
      ? scene.meaning || scene.excerpt
      : $(".focusText .sentence")?.textContent || $(".prose")?.textContent || item.text || "";
    const [gap] = blanks({ scenes: [{ excerpt: passage }] });
    if (!gap) return list("recall");
    dismissGoal();
    openDialog(`<h2>${t("Quick recall")}</h2><p>${esc(gap.question)}</p>
      <textarea rows="2" aria-label="${t("Your answer")}"></textarea>
      <details><summary>${t("Show answer")}</summary><p>${esc(gap.answer)}</p></details>
      ${btn("close", "Keep reading", "", "primary")}`);
  },
  recall: () => list("recall"),
  lesson,
  quiz,
  speak: (b) =>
    recordAnswer(b, { stop, language: practiceLang(), live, api, notify }),
  check: grade,
  remove: () =>
    openDialog(
      "<h2>" +
        t("Remove this page?") +
        "</h2><p>" +
        t("This also deletes its review schedule.") +
        "</p>" +
        btn("delete", "Remove", "", "primary") +
        " " +
        btn("close", "Keep it"),
    ),
  delete: () => {
    modal.close();
    const remaining = items.filter((i) => i.id !== item.id);
    db.patch({
      reads: remaining,
      position: db.data.position?.id === item.id ? null : db.data.position,
    });
    items = remaining;
    list("library");
  },
  close: () => modal.close(),
  help: async () => {
    await status();
    openDialog(
      "<h2>" +
        t("How Gurthundi works") +
        "</h2><p>" +
        steps.map(t).join("</p><p>") +
        '</p><p class="muted">' +
        (live
          ? t(
              "Sarvam is connected. Pages, recordings and answers are sent to Sarvam for processing.",
            )
          : t(
              "Local practice uses sample explanations, fill-in-the-blank questions for pasted text and browser speech where available. Dictation may use your browser’s speech service. Add SARVAM_API_KEY to .env for multilingual AI features.",
            )) +
        " " +
        t("Your readings are saved in this browser.") +
        "</p>" +
        `<details class="privacyNote" open><summary><b>Privacy: what stays on your device vs Sarvam AI</b></summary>
          <p><b>Stays on this device:</b> Your library, saved cards, streaks, badges, reading logs, and garden style stay only in your browser.</p>
          <p><b>Sent to Sarvam AI (only when you click a live AI button):</b> The specific passage, page/PDF image, voice clip, or answer needed to generate stories, definitions, audio, or feedback. Server logs never store your text or recordings.</p>
        </details>` +
        '<div class="actions helpActions">' +
        btn("health", "API health") +
        btn("close", "Got it", "", "primary") +
        "</div>",
    );
  },
};
document.onclick = async (e) => {
  const b = e.target.closest("[data-do]");
  if (!b || busy) return;
  if (b.closest("[inert]")) return;
  const a = b.dataset.do,
    original = b.innerHTML;
  if (a === "listen") {
    try {
      await listen(b);
    } catch (error) {
      b.innerHTML = original;
      notify(error.message);
    }
    return;
  }
  if (a === "playAllScenes") {
    if (autoStory) stop();
    else await playAllScenesFromCurrent();
    return;
  }
  busy = true;
  if (a === "generate") {
    b.disabled = true;
    b.textContent = t("Writing…");
  }
  if (
    [
      "practisePins",
      "beginQuiz",
      "skipReview",
      "checkStory",
      "start",
      "refreshTelugu",
      "check",
      "sample0",
      "sample1",
      "sample2",
    ].includes(a)
  ) {
    b.disabled = true;
    b.textContent = a === "check" ? t("Checking…") : t("Preparing…");
  }
  try {
    if (a === "continueReading" || a.startsWith("shelf-")) {
      const mark = db.data.position;
      const resume = a === "continueReading";
      item = resume
        ? items.find((x) => x.id === mark?.id)
        : items[Number(a.slice(6))];
      if (!item) return home();
      if (item.focus) {
        showFocus();
        if (resume) scrollTo(0, mark.scroll || 0);
        return;
      }
      if (!resume && item.run) return await beginQuiz();
      if (item.scenes) {
        if (resume) item.slide = mark.slide;
        else if (item.bookmark != null) item.slide = item.bookmark;
        showStory();
      } else lesson();
      if (resume) scrollTo(0, mark.scroll || 0);
    } else if (a === "finishReading") {
      finishReading(item);
      save();
      home();
      scrollTo(0, 0);
    } else if (
      readingAction(
        a,
        b,
        item,
        save,
        api,
        esc,
        live,
        $("#slideLang") ? displayedChapter : item,
      )
    ) {
      return;
    } else if (a.startsWith("story-")) {
      const chapter = examples[Number(a.slice(6))];
      if (chapter.lang === lang) {
        item = chapter;
        showStory();
      } else {
        if (
          draft.trim() &&
          draft !== chapter.text &&
          !confirm(t("Try this passage") + "?")
        )
          return;
        extraction = "";
        draft = originalText = chapter.text;
        mode = "text";
        home();
        $("textarea").focus();
        $("#outline").checked = true;
      }
    } else if (a.startsWith("sample")) {
      const sample = samples[Number(a.slice(6))];
      await start(sample.text, sample);
    } else if (a.startsWith("open")) {
      item = items[Number(a.slice(4))];
      if (item.scenes) {
        if (item.run) await beginQuiz();
        else if (tab === "recall" && due(item.plan) <= date())
          await beginQuiz();
        else showStory();
      } else tab === "recall" ? quiz() : lesson();
    } else await handlers[a](b);
  } catch (err) {
    notify(
      err.name === "NotAllowedError" && a === "speak"
        ? t("Check microphone access or type your answer.")
        : err.message,
    );
    b.innerHTML = original;
  } finally {
    busy = false;
    if (a === "generate") b.innerHTML = original;
    b.disabled = false;
  }
};
setupRooms(notify, () => ({ stop, language: lang, live, api }));
mountAmbient();
setLanguage(uiLang);
document.addEventListener("keydown", (e) => {
  if (
    !item?.scenes ||
    !$(".story") ||
    modal.open ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || "") ||
    e.target?.isContentEditable
  )
    return;
  if (e.key === "ArrowLeft" && (item.slide || 0) > 0) {
    e.preventDefault();
    moveSlide(-1);
  } else if (e.key === "ArrowRight" && (item.slide || 0) < 4) {
    e.preventDefault();
    moveSlide(1);
  }
});
await status();
const sampleIndex = [
  "history",
  "telugu",
  "biology",
  "networks",
  "blood-te",
  "packets-te",
].indexOf(location.hash.slice(1));
if (location.hash.startsWith("#cards=")) {
  frame();
  sharedCards(location.hash, main, home);
} else if (location.hash === "#bodyville") {
  handlers.bodyville();
} else if (sampleIndex >= 0) {
  item = examples[sampleIndex];
  showStory();
} else home();
