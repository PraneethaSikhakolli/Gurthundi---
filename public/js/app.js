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
  lang = localStorage.language || "en-IN",
  items = JSON.parse(localStorage.reads || "[]"),
  days = JSON.parse(localStorage.days || "[]"),
  item,
  tab = "home",
  mode = "photo",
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
  $("#toast").textContent = msg;
  $("#toast").hidden = false;
  timer = setTimeout(() => ($("#toast").hidden = true), 6000);
}
function stop() {
  audio?.pause();
  audio = null;
  window.speechSynthesis?.cancel();
  if (recording) recording.cancel();
  const b = $('[data-do="listen"]');
  if (b) b.innerHTML = icon("sound") + "Listen";
}
function frame() {
  stop();
  version++;
  let streak = 0,
    offset = days.includes(date()) ? 0 : -1;
  while (days.includes(date(offset--))) streak++;
  $("#streak").innerHTML = icon("fire") + streak + " day streak";
  $("#help").innerHTML = icon("help");
  const n = items.filter((i) => i.days?.[0] <= date()).length;
  $("nav").innerHTML = [
    ["home", "Read", "book"],
    ["library", "Library", "library"],
    ["recall", "Recall" + (n ? " (" + n + ")" : ""), "recall"],
  ]
    .map(([a, t, i]) => btn(a, t, i, tab === a ? "active" : ""))
    .join("");
  $("footer").innerHTML = btn(
    "help",
    live ? "Powered by Sarvam AI" : "Local practice · Connect Sarvam AI",
  );
}
function home() {
  tab = "home";
  frame();
  main.innerHTML =
    '<section class="hero"><div><h1>Read it,<br>remember it <em>forever.</em></h1><p>Turn a book page into a spoken explanation and practice recall in your own language.</p></div><img src="/assets/book.png" alt=""></section><section class="panel"><div class="row"><div class="tabs">' +
    btn("upload", "Upload page", "upload", mode === "photo" ? "active" : "") +
    btn("paste", "Paste text", "text", mode === "text" ? "active" : "") +
    '</div><label class="language">' +
    icon("lang") +
    '<span>Learn in</span><select aria-label="Learning language">' +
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
    '</select></label></div><div id="input"></div></section><section class="samples"><h2>Try a sample read</h2><div class="grid">' +
    samples
      .map((s, i) =>
        btn(
          "sample" + i,
          art(i) +
            '<span><div class="tag">' +
            s.category +
            "</div><b>" +
            s.title +
            "</b><small>1 min read</small></span>" +
            icon("right"),
          "",
          "sample",
        ),
      )
      .join("") +
    "</div></section>";
  $("select").onchange = (e) => {
    localStorage.language = lang = e.target.value;
    if (!live && lang !== "en-IN")
      notify("Connect Sarvam for translated lessons.");
  };
  $("#input").innerHTML =
    mode === "photo"
      ? '<div class="drop"><span class="big">' +
        icon("upload") +
        '</span><strong>Drop a photo of your page here</strong><small>JPG, PNG or WebP · Up to 10 MB</small><div class="actions">' +
        btn("browse", "Choose file", "file", "primary") +
        btn("snap", "Take photo", "camera", "secondary") +
        "</div></div>"
      : '<textarea placeholder="Paste a passage from your book…" aria-label="Book passage">' +
        esc(draft) +
        '</textarea><div class="row"><small>15–6,000 characters</small>' +
        btn("start", "Start reading", "right", "primary") +
        "</div>";
  if ($("textarea")) $("textarea").oninput = (e) => (draft = e.target.value);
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
      "Back to " + { home: "Read", library: "Library", recall: "Recall" }[tab],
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
      "Connect Sarvam for translation or choose English for local practice.",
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
function lesson() {
  source = item.explanation;
  reader(
    '<div class="tag">' +
      (item.ai
        ? "Explanation"
        : item.terms
          ? "Sample reading"
          : "Key excerpt") +
      "</div><h2>" +
      esc(item.title) +
      '</h2><p class="prose">' +
      esc(source) +
      "</p><details " +
      (item.terms ? "open" : "") +
      "><summary>Original page</summary><p>" +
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
  source = item.question;
  reader(
    '<div class="tag">Active recall</div><h2>' +
      esc(source) +
      "</h2>" +
      btn("listen", "Listen", "sound", "secondary") +
      '<textarea maxlength="6000" aria-label="Your answer" placeholder="Answer in your own words…"></textarea><div class="muted" role="status" id="micStatus">Speak for up to 90 seconds. Record again to add more.</div><div class="row">' +
      btn("speak", "Speak answer", "mic", "secondary") +
      btn("check", "Check answer", "right", "primary") +
      "</div>",
  );
}
function when(i) {
  return !i.days
    ? "Ready for a first recall"
    : !i.days.length
      ? "Reviews complete"
      : i.days[0] <= date()
        ? "Due now"
        : "Next recall · " +
          new Date(i.days[0] + "T12:00").toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          });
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
  const result = item.ai
    ? await api("grade", {
        lang: item.lang,
        question: item.question,
        answer: item.answer,
        reply,
      })
    : {
        correct: ok,
        feedback: ok
          ? "Your answer matches the key idea."
          : "Compare your answer with the passage below. Local practice checks key words only.",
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
    '<div class="tag">Recall feedback</div><h2>' +
      (result.correct ? "Well remembered!" : "Give it another go") +
      "</h2><p>" +
      esc(result.feedback) +
      '</p><p class="muted">Your answer · ' +
      esc(reply) +
      "</p>" +
      (previous
        ? "<details><summary>Compare with your last answer · " +
          esc(previous.day) +
          "</summary><p>" +
          esc(previous.reply) +
          "</p></details>"
        : "") +
      '<div class="result"><b>Model answer</b><p>' +
      esc(item.answer) +
      "</p>" +
      btn("listen", "Listen", "sound") +
      "</div>" +
      (result.correct
        ? "<p><b>" +
          when(item) +
          "</b></p><small>Review days 1, 3 and 7 · " +
          (3 - item.days.length) +
          " of 3 completed</small>" +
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
    (recall ? "Recall schedule" : "Your library") +
    '</h2><p class="muted">' +
    (recall
      ? "Come back 1, 3 and 7 days after your first successful recall. You can practice early without changing your dates."
      : "Your readings are saved in this browser.") +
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
                when(i) +
                "</small></span>" +
                icon("right"),
              "",
              "entry",
            ),
          )
          .join("")
      : '<div class="panel">' +
        (recall
          ? "No upcoming reviews. Complete a recall to schedule one."
          : "Start with a page or a sample reading.") +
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
  if (item.ai) {
    const data = await api("listen", { text: source, lang: item.lang });
    if (id !== version) return;
    audio = new Audio("data:audio/wav;base64," + data.audio);
    audio.onended = stop;
    audio.onerror = () => {
      stop();
      notify("Cannot play audio. Please retry.");
    };
    await audio.play();
  } else {
    if (!window.speechSynthesis)
      throw Error("Browser speech unavailable. Connect Sarvam for narration.");
    const u = new SpeechSynthesisUtterance(source);
    u.lang = item.lang;
    u.onend = stop;
    u.onerror = (e) => {
      if (!["interrupted", "canceled"].includes(e.error))
        notify("Browser voice unavailable.");
      stop();
    };
    speechSynthesis.speak(u);
  }
  b.innerHTML = icon("stop") + "Stop";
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
      icon("mic") + (area.value.trim() ? "Add speech" : "Speak answer");
    info.textContent = area.value.trim()
      ? "Check the transcript or add more before grading."
      : "No speech detected. Try again or type.";
    $('[data-do="check"]')?.removeAttribute("disabled");
  };
  if (!item.ai) {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech)
      throw Error(
        "Browser dictation unavailable. Type an answer or connect Sarvam.",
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
          "Dictation unavailable. Check microphone access or type your answer.",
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
      b.textContent = "Transcribing…";
      try {
        const ctx = new OfflineAudioContext(1, 16000, 16000);
        const decoded = await ctx.decodeAudioData(
          await new Blob(chunks).arrayBuffer(),
        );
        const clips = [...speechClips(decoded.getChannelData(0))];
        for (const [i, clip] of clips.entries()) {
          if (id !== version) return;
          info.textContent =
            "Transcribing part " + (i + 1) + " of " + clips.length;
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
  info.textContent = "Recording · 90 seconds left";
  tick = setInterval(() => {
    info.textContent =
      "Recording · " +
      Math.max(0, 90 - Math.floor((Date.now() - began) / 1000)) +
      " seconds left";
  }, 1000);
  timeout = setTimeout(() => recording?.finish(), 90000);
  $('[data-do="listen"]').disabled = true;
  $('[data-do="check"]').disabled = true;
  b.innerHTML = icon("stop") + "Stop recording";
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
    openDialog("<h2>Reading your page…</h2><p>Looking for printed text.</p>");
    const result = await api("scan", { image });
    modal.close();
    draft = result.text;
    mode = "text";
    home();
    $("#input").insertAdjacentHTML(
      "afterbegin",
      '<p class="muted">Check the extracted text before starting.</p>',
    );
    $("textarea").focus();
  } catch (e) {
    modal.close();
    notify(e.message);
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
      "<h2>Remove this page?</h2><p>This also deletes its review schedule.</p>" +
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
      '<h2>How Gurthundi works</h2><p>1. Photograph a page, paste a passage or pick a sample.</p><p>2. Listen, then explain the idea from memory. Speak or type your answer.</p><p>3. Return to Recall on days 1, 3 and 7. A successful recall counts toward your streak.</p><p class="muted">' +
        (live
          ? "Sarvam is connected. Pages, recordings and answers are sent to Sarvam for processing."
          : "Local practice uses sample explanations, fill-in-the-blank questions for pasted text and browser speech where available. Dictation may use your browser’s speech service. Add SARVAM_API_KEY to .env for multilingual AI features.") +
        " Your library stays in this browser.</p>" +
        btn("close", "Got it", "", "primary"),
    );
    $("footer").innerHTML = btn(
      "help",
      live ? "Powered by Sarvam AI" : "Local practice · Connect Sarvam AI",
    );
  },
};
document.onclick = async (e) => {
  const b = e.target.closest("[data-do]");
  if (!b || busy) return;
  const a = b.dataset.do,
    original = b.innerHTML;
  busy = true;
  if (
    [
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
      a === "check" ? "Checking…" : a === "listen" ? "Loading…" : "Preparing…";
  }
  try {
    if (a.startsWith("sample")) {
      const sample = samples[Number(a.slice(6))];
      await start(sample.text, sample);
    } else if (a.startsWith("open")) {
      item = items[Number(a.slice(4))];
      tab === "recall" ? quiz() : lesson();
    } else await handlers[a](b);
  } catch (err) {
    notify(err.message);
    b.innerHTML = original;
  } finally {
    busy = false;
    b.disabled = false;
  }
};
await status();
home();
