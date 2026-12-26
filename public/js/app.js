import { bodyville } from "./bodyville.js";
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
  localGrade,
  spellingHint,
  blanks,
} from "./study.js";
import { examples } from "./examples.js";
import { storyPage, storyShelf, narration } from "./story.js";
import { wav, speechClips, appendSpeech } from "./audio.js";
import { samples, art } from "./samples.js";
import { icon, btn } from "./icons.js";
import { date, languages, nativeNames, schedule, local } from "./core.js";
const $ = (s) => document.querySelector(s),
  main = $("main"),
  modal = $("dialog");
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
let live = false,
  lang = Object.hasOwn(languages, localStorage.language)
    ? localStorage.language
    : "en-IN",
  items = JSON.parse(localStorage.reads || "[]"),
  days = JSON.parse(localStorage.days || "[]"),
  item,
  tab = "home",
  mode = "text",
  draft = "",
  recording,
  audio,
  timer,
  version = 0,
  source = "",
  reply = "",
  busy = false;
async function status() {
  live = (await (await fetch("/api/status")).json()).live;
}
async function api(action, data) {
  const r = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lang, ...data }),
  });
  const json = await r.json();
  if (!r.ok) throw Error(json.error);
  return json;
}
function notify(msg) {
  clearTimeout(timer);
  $("#toast").textContent = t(msg);
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 6000);
}
function stop() {
  audio?.pause();
  audio = null;
  window.speechSynthesis?.cancel();
  if (recording) recording.cancel();
  const b = $('[data-do="listen"]');
  if (b) b.innerHTML = icon("sound") + t("Listen");
}
function frame() {
  stop();
  version++;
  let streak = 0,
    offset = days.includes(date()) ? 0 : -1;
  while (days.includes(date(offset--))) streak++;
  $("#streak").innerHTML = icon("fire") + streak + " " + t("day streak");
  $("#help").ariaLabel = t("How it works");
  $("#help").innerHTML = icon("help");
  const n = items.filter((i) => i.days?.[0] <= date()).length;
  $("nav").innerHTML = [
    ["home", t("Read"), "book"],
    ["library", t("Library"), "library"],
    ["recall", t("Recall") + (n ? " (" + n + ")" : ""), "recall"],
  ]
    .map(([a, t, i]) => btn(a, t, i, tab === a ? "active" : ""))
    .join("");
  $("footer").innerHTML = btn(
    "help",
    live ? t("Powered by Sarvam AI") : t("Local practice · Connect Sarvam AI"),
  );
}
function home() {
  tab = "home";
  setLanguage(lang);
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
      "Turn your textbook into a five-scene story with characters inspired by what you read.",
    ) +
    '</p><div class="demoLink">' +
    demoButton(btn) +
    '</div></div><img src="/assets/book.png" alt=""></section><section class="panel"><div class="row"><div class="tabs">' +
    btn("paste", "Paste text", "text", mode === "text" ? "active" : "") +
    btn("upload", "Upload page", "upload", mode === "photo" ? "active" : "") +
    '</div><label class="language">' +
    icon("lang") +
    "<span>" +
    t("Learn in") +
    '</span><select aria-label="' +
    t("Learn in") +
    '">' +
    Object.entries(languages)
      .map(
        ([k, v]) =>
          '<option value="' +
          k +
          '" ' +
          (k === lang ? "selected" : "") +
          ">" +
          (nativeNames[k] ? v + " · " + nativeNames[k] : v) +
          "</option>",
      )
      .join("") +
    '</select></label></div><div id="input"></div></section>' +
    storyShelf(examples, btn, icon, lang) +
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
    "</div></section>";
  $("select").onchange = (e) => {
    localStorage.language = lang = e.target.value;
    home();
  };
  $("#input").innerHTML =
    mode === "photo"
      ? '<div class="drop"><span class="big">' +
        icon("upload") +
        "</span><strong>" +
        t("Drop a photo of your page here") +
        "</strong><small>" +
        t("JPG, PNG or WebP · Up to 10 MB") +
        '</small><div class="actions">' +
        btn("browse", "Choose file", "file", "primary") +
        btn("snap", "Take photo", "camera", "secondary") +
        "</div></div>"
      : '<textarea placeholder="' +
        t(
          "Paste a passage here, or open a story below to explore its source…",
        ) +
        '" aria-label="' +
        t("Book passage") +
        '">' +
        esc(draft) +
        '</textarea><div id="outlineOption" hidden><label><input type="checkbox" id="outline">' +
        t("Use the sample story’s plot") +
        '</label></div><div class="row controls"><small id="count"></small><div class="choices">' +
        btn("start", "Quick Explain", "", "secondary") +
        btn("generate", "Create story", "book", "primary") +
        '</div></div><div id="storyStatus" role="status" hidden></div>';
  if ($("textarea")) {
    const area = $("textarea");
    area.oninput = () => {
      draft = area.value;
      const known = examples.some((e) => e.text === draft.trim());
      $("#outlineOption").hidden = !known;
      if (!known) $("#outline").checked = false;
      $("#count").textContent =
        draft.trim().length + " / 6,000 · " + t("80+ for a story");
    };
    area.oninput();
  }
  if ($(".drop")) {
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
function openDialog(html) {
  modal.innerHTML = html;
  modal.showModal();
}
function reader(html) {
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
    languages[item.lang] +
    '</small></div><article class="panel">' +
    html +
    "</article></section>";
  scrollTo(0, 0);
}
function save() {
  const next = [item, ...items.filter((i) => i.id !== item.id)];
  localStorage.reads = JSON.stringify(next);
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
  const result = live
    ? await api("lesson", { text, lang: selected })
    : sample || local(text);
  item = {
    ...result,
    id: crypto.randomUUID(),
    lang: selected,
    text,
    created: date(),
    ai: live,
    conversational: selected === "te-IN",
  };
  save();
  draft = "";
  mode = "photo";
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
  note.textContent = t(
    "Sarvam is choosing a cast and writing five connected scenes…",
  );
  area.readOnly = true;
  $("select").disabled = true;
  try {
    const useOutline = $("#outline").checked;
    const story = await api("story", { lang: selected, text, useOutline });
    item = {
      ...story,
      useOutline,
      text,
      lang: selected,
      id: crypto.randomUUID(),
      created: date(),
    };
    showStory();
    draft = "";
  } catch {
    note.innerHTML =
      t("We couldn’t create a story this time. Your passage is still here.") +
      " " +
      t("Try again or open a sample chapter.") +
      demoButton(btn);
  } finally {
    area.readOnly = false;
    const select = $("select");
    if (select) select.disabled = false;
  }
}
function prepareStudy() {
  item.plan ??= studyPlan(item.created || date());
  syncDates(item);
}
function scheduleView() {
  return schedulePanel(item, btn, esc, date());
}
async function beginQuiz(demo = false) {
  prepareStudy();
  if (item.run) return showQuestion();
  if (!item.questions?.length) {
    if (item.sample) item.questions = sampleQuestions(item);
    else {
      try {
        const facts = item.scenes.map((s) => s.meaning || s.excerpt);
        item.questions = (
          await api("questions", { lang: item.lang, facts })
        ).questions;
      } catch {
        item.questions = blanks(item);
      }
    }
  }
  if (!item.questions.length) {
    delete item.questions;
    throw Error(t("Please try again."));
  }
  if (demo) item.demo ??= structuredClone(item.plan);
  const plan = demo ? item.demo : item.plan;
  item.run = {
    ...startRound(plan, item.questions.length, demo ? due(plan) : date()),
    demo,
  };
  save();
  showQuestion();
}
function answerField() {
  return `<textarea aria-label="${t("Your answer")}" maxlength="6000" placeholder="${t("Type here or speak your answer…")}"></textarea>
 <div class="row voiceBar">${btn("speak", "Speak answer", "mic", "secondary")}<small id="micStatus" role="status">${t("Speak for up to 90 seconds or type. Edit before submitting.")}</small></div>`;
}
function retell() {
  source =
    item.lang === "te-IN"
      ? "కథ గుర్తు తెచ్చుకోండి. నేర్చుకున్న విషయాన్ని మీ మాటల్లో చెప్పండి."
      : t("Tell the main idea in your own words.");
  reader(`<div class="tag">${t("From memory")}</div><h2>${esc(source)}</h2>
 ${btn("listen", "Listen", "sound")}${answerField()}
 <div class="actions">${btn("compare", "Compare with chapter", "right", "primary")}${btn("returnStory", "Back to story", "book")}</div>`);
}
function compare() {
  const text = $("textarea").value.trim();
  if (!text) throw Error("Speak or type an explanation first.");
  reader(`<div class="tag">${t("Self-check")}</div><h2>${t("What did you remember?")}</h2><p>${esc(text)}</p>
 <h3>${t("Key points")}</h3>${item.scenes.map((s) => `<aside class="meaning">${esc(s.meaning || s.excerpt)}</aside>`).join("")}
 <div class="actions">${btn("retell", "Try again", "mic", "secondary")}${btn("beginQuiz", "Take quiz", "right", "primary")}${btn("returnStory", "Back to story", "book")}</div>`);
}
function showQuestion() {
  setLanguage(item.lang);
  const run = item.run,
    q = item.questions[run.queue[run.index]];
  source = q.question;
  reader(`<div class="tag">${run.demo ? t("Demo") + " · " + run.today : run.scheduled ? t("Scheduled review") : t("Recall")} · ${run.index + 1} of ${run.queue.length}</div>
 <h2 lang="${item.lang}">${esc(q.question)}</h2>
 <p class="muted">${q.blank ? t("Say or type the missing word.") : t("Answer from memory.")}</p>
 ${btn("listen", "Listen", "sound")}${answerField()}
 <div class="actions">${btn("checkStory", "Check answer", "right", "primary")}${btn("passQuestion", "I don’t know", "", "secondary")}</div>`);
}
async function checkStoryAnswer(skip = false) {
  const run = item.run,
    index = run.queue[run.index],
    q = item.questions[index];
  const reply = skip ? "" : $("textarea").value.trim();
  if (!skip && !reply) throw Error("Enter your answer or choose I don’t know.");
  let correct = false,
    feedback = "";
  const close = reply && spellingHint(reply, q.answer);
  if (close) {
    correct = true;
    feedback =
      item.lang === "te-IN"
        ? "చాలా దగ్గరగా చెప్పారు! చిన్న స్పెల్లింగ్ పొరపాటే. పాయింట్ మీకే."
        : t("Just a spelling slip. You get the point.");
  } else if (reply) {
    if (q.blank) correct = reply.toLowerCase() === q.answer.toLowerCase();
    else if (item.sample) correct = localGrade(item, index, reply);
    else
      ({ correct, feedback } = await api("grade", {
        question: q.question,
        answer: q.answer,
        lang: item.lang,
        reply,
      }));
  }
  if (!correct) run.missed.push(index);
  run.index++;
  const last = run.index === run.queue.length;
  if (last) finishRound();
  save();
  reader(`<div class="tag">${close ? t("You were close!") : correct ? t("Got it") : t("Worth another look")}</div>
 <h2>${esc(q.question)}</h2>
 ${reply ? `<p>${t("Your answer")} · ${esc(reply)}</p>` : ""}
 <aside class="meaning"><strong>${close ? t("Correct spelling") : t("Key idea")}</strong>${esc(q.answer)}</aside>
 <p>${esc(feedback || (correct ? t("You recalled the key idea.") : t("Try saying the key idea once before moving on.")))}</p>
 ${item.sample ? "<small>" + t("Local practice checks keywords.") + "</small>" : ""}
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
    syncDates(item);
    if (!run.missed.length) {
      days = [...new Set([...days, date()])];
      localStorage.days = JSON.stringify(days);
    }
  }
  delete item.run;
}
function roundResult() {
  const { total, missed } = item.latest;
  reader(
    `<h2>${total - missed.length} / ${total} · ${t("Correct")}</h2><p>${missed.length ? t("Missed questions come back tomorrow.") : item.latest.earned ? t("Review complete!") : t("Practice complete.")}</p>${scheduleView()}<div class="actions">${btn("readAgain", "Read again", "book", "secondary")}${btn("library", "Open library", "library", "secondary")}</div>`,
  );
}

function moveSlide(delta) {
  item.slide = Math.max(0, Math.min(4, (item.slide || 0) + delta));
  showStory();
}
function showStory() {
  setLanguage(item.lang);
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
  reader(storyPage(item, btn, esc) + scheduleView());
}
function lesson() {
  setLanguage(item.lang);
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
      btn("remove", "Remove from library", "", "muted"),
  );
}
function quiz() {
  setLanguage(item.lang);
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
      '"></textarea><div class="muted" role="status" id="micStatus">' +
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
  const previous = item.history?.at(-1);
  item.history = [
    ...(item.history || []),
    { reply, day: date(), correct: result.correct },
  ].slice(-10);
  if (result.correct) {
    schedule(item);
    days = [...new Set([...days, date()])];
    localStorage.days = JSON.stringify(days);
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
}
function list(page) {
  setLanguage(lang);
  tab = page;
  frame();
  const recall = page === "recall",
    rows = recall
      ? items
          .filter((i) => i.days?.length)
          .sort((a, b) => a.days[0].localeCompare(b.days[0]))
      : items;
  main.innerHTML =
    '<section class="reader"><h2>' +
    (recall ? t("Recall schedule") : t("Your library")) +
    '</h2><p class="muted">' +
    (recall
      ? t(
          "Story reviews are scheduled for days 1, 3, 7 and 14. Quick Explain uses days 1, 3 and 7.",
        )
      : t("Your readings are saved in this browser.")) +
    "</p>" +
    (rows.length
      ? rows
          .map((i) =>
            btn(
              "open" + items.indexOf(i),
              "<span><b>" +
                esc(i.title) +
                "</b><small>" +
                languages[i.lang] +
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
        (recall
          ? t("No upcoming reviews. Complete a recall to schedule one.")
          : t("Start with a page or a sample reading.")) +
        '<div class="actions">' +
        btn("home", "Read a page", "book", "primary") +
        "</div></div>") +
    "</section>";
}
async function listen(b) {
  if (audio || window.speechSynthesis?.speaking) {
    stop();
    return;
  }
  const id = version;
  if (live && (item.ai || item.scenes)) {
    const data = await api("listen", { text: source, lang: item.lang });
    if (id !== version) return;
    audio = new Audio("data:audio/wav;base64," + data.audio);
    audio.onended = stop;
    audio.onerror = () => {
      stop();
      notify("Cannot play audio. Please retry.");
    };
    try {
      await audio.play();
    } catch {
      stop();
      throw Error(t("Cannot play audio. Please retry."));
    }
  } else {
    if (!window.speechSynthesis)
      throw Error(
        "Browser speech unavailable. Use a browser with speech support.",
      );
    const u = new SpeechSynthesisUtterance(source);
    u.lang = item.lang;
    u.onend = () => {
      if (id === version) stop();
    };
    u.onerror = (e) => {
      if (id !== version) return;
      if (!["interrupted", "canceled"].includes(e.error))
        notify("Browser voice unavailable.");
      stop();
    };
    speechSynthesis.speak(u);
  }
  b.innerHTML = icon("stop") + t("Stop");
}
async function speak(b) {
  if (recording) {
    recording.finish();
    return;
  }
  stop();
  const area = $("textarea"),
    id = version;
  const info = $("#micStatus");
  const lockAnswer = (disabled) =>
    document
      .querySelectorAll(
        '[data-do="check"],[data-do="compare"],[data-do="checkStory"],[data-do="passQuestion"]',
      )
      .forEach((el) => (el.disabled = disabled));
  let tick, timeout;
  const clearTimers = () => {
    clearTimeout(timeout);
    clearInterval(tick);
  };
  const reset = () => {
    clearTimers();
    if (id !== version) return;
    recording = null;
    $('[data-do="listen"]').disabled = false;
    b.innerHTML =
      icon("mic") + (area.value.trim() ? t("Add speech") : t("Speak answer"));
    info.textContent = area.value.trim()
      ? t("Check the transcript or add more before grading.")
      : t("No speech detected. Try again or type.");
    lockAnswer(false);
  };
  if (!item.ai && !(item.scenes && live)) {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech)
      throw Error(
        t("Browser dictation unavailable. Type an answer or connect Sarvam."),
      );
    const rec = new Speech();
    rec.lang = item.lang;
    rec.continuous = true;
    rec.onresult = (e) => {
      if (id !== version) return;
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i].isFinal)
          area.value = appendSpeech(area.value, e.results[i][0].transcript);
    };
    rec.onend = reset;
    rec.onerror = (e) => {
      if (e.error !== "aborted")
        notify(
          t(
            "Dictation unavailable. Check microphone access or type your answer.",
          ),
        );
    };
    rec.start();
    recording = {
      cancel: () => {
        recording = null;
        clearTimers();
        rec.abort();
      },
      finish: () => rec.stop(),
    };
  } else {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const close = () => stream.getTracks().forEach((t) => t.stop());
    if (id !== version) {
      close();
      return;
    }
    const chunks = [];
    let rec;
    try {
      rec = new MediaRecorder(stream);
    } catch (error) {
      close();
      throw error;
    }
    rec.ondataavailable = (e) => chunks.push(e.data);

    rec.onstop = async () => {
      close();
      clearTimers();
      if (id !== version) return;
      b.disabled = true;
      b.textContent = t("Transcribing…");
      try {
        const ctx = new OfflineAudioContext(1, 16000, 16000);
        const decoded = await ctx.decodeAudioData(
          await new Blob(chunks).arrayBuffer(),
        );
        const clips = [...speechClips(decoded.getChannelData(0))];
        for (const [i, clip] of clips.entries()) {
          if (id !== version) return;
          info.textContent =
            t("Transcribing part") + " " + (i + 1) + "/" + clips.length;
          const result = await api("voice", {
            audio: wav(clip),
            lang: item.lang,
          });
          area.value = appendSpeech(area.value, result.text);
        }
      } catch (e) {
        notify(e.message);
      } finally {
        b.disabled = false;
        if (id === version) reset();
      }
    };
    try {
      rec.start();
    } catch (error) {
      close();
      throw error;
    }
    recording = {
      cancel: () => {
        recording = null;
        clearTimers();
        close();
        if (rec.state === "recording") rec.stop();
      },
      finish: () => {
        if (rec.state === "recording") rec.stop();
      },
    };
  }
  const began = Date.now();
  info.textContent = t("Recording") + " · 90 " + t("seconds left");
  tick = setInterval(() => {
    info.textContent =
      t("Recording") +
      " · " +
      Math.max(0, 90 - Math.floor((Date.now() - began) / 1000)) +
      " " +
      t("seconds left");
  }, 1000);
  timeout = setTimeout(() => recording?.finish(), 90000);
  $('[data-do="listen"]').disabled = true;
  lockAnswer(true);
  b.innerHTML = icon("stop") + t("Stop recording");
}
async function scan(file) {
  if (!file || busy) return;
  busy = true;
  try {
    if (file.size > 10485760) throw Error("Choose a photo smaller than 10 MB.");
    const img = await createImageBitmap(file),
      canvas = document.createElement("canvas"),
      ratio = Math.min(1, 2000 / Math.max(img.width, img.height));
    canvas.width = img.width * ratio;
    canvas.height = img.height * ratio;
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    img.close();
    const image = canvas.toDataURL("image/jpeg", 0.85);
    openDialog(
      "<h2>" +
        t("Reading your page…") +
        "</h2><p>" +
        t("Looking for printed text.") +
        "</p>",
    );
    const result = await api("scan", { image });
    modal.close();
    draft = result.text;
    mode = "text";
    home();
    $("#input").insertAdjacentHTML(
      "afterbegin",
      '<p class="muted">' +
        t("Check the extracted text before starting.") +
        "</p>",
    );
    $("textarea").focus();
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
const handlers = {
  retell,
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
  resumeQuiz: showQuestion,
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
  replay: () => {
    const svg = $(".panorama");
    svg.setCurrentTime(0);
  },
  generate,
  rewrite: () => {
    draft = item.text;
    lang = localStorage.language = item.lang;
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
  recall: () => list("recall"),
  lesson,
  quiz,
  listen,
  speak,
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
    items = items.filter((i) => i.id !== item.id);
    localStorage.reads = JSON.stringify(items);
    list("library");
  },
  close: () => modal.close(),
  help: async () => {
    await status();
    openDialog(
      "<h2>" +
        t("How Gurthundi works") +
        "</h2><p>" +
        t("1. Photograph a page, paste a passage or pick a sample.") +
        "</p><p>" +
        t(
          "2. Listen, then explain the idea from memory or take a quiz. Speak or type your answer.",
        ) +
        "</p><p>" +
        t(
          "3. Return to Recall on days 1, 3, 7 and 14 for stories. A successful recall counts toward your streak.",
        ) +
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
        btn("close", "Got it", "", "primary"),
    );
    $("footer").innerHTML = btn(
      "help",
      live
        ? t("Powered by Sarvam AI")
        : t("Local practice · Connect Sarvam AI"),
    );
  },
};
document.onclick = async (e) => {
  const b = e.target.closest("[data-do]");
  if (!b || busy) return;
  const a = b.dataset.do,
    original = b.innerHTML;
  busy = true;
  if (a === "generate") {
    b.disabled = true;
    b.textContent = t("Writing…");
  }
  if (
    [
      "beginQuiz",
      "skipReview",
      "checkStory",
      "start",
      "refreshTelugu",
      "check",
      "sample0",
      "sample1",
      "sample2",
      "listen",
    ].includes(a)
  ) {
    b.disabled = true;
    b.textContent =
      a === "check"
        ? t("Checking…")
        : a === "listen"
          ? t("Loading…")
          : t("Preparing…");
  }
  try {
    if (a.startsWith("story-")) {
      const chapter = examples[Number(a.slice(6))];
      if (chapter.lang === lang) {
        item = chapter;
        showStory();
      } else if (chapter.topic === "Biology") {
        handlers.bodyville();
      } else {
        if (
          draft.trim() &&
          draft !== chapter.text &&
          !confirm(t("Try this passage") + "?")
        )
          return;
        draft = chapter.text;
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
        if (item.run) showQuestion();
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
await status();
const sampleIndex = [
  "history",
  "telugu",
  "biology",
  "networks",
  "blood-te",
  "packets-te",
].indexOf(location.hash.slice(1));
if (location.hash === "#bodyville") {
  handlers.bodyville();
} else if (sampleIndex >= 0) {
  item = examples[sampleIndex];
  showStory();
} else home();
