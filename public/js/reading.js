import { validGoal } from "../domain/contracts.js";
import { mountBuddy } from "../ui/buddy.js";
import { db, newCard, saveCard } from "../storage/library.js";
import { metrics, readingBadges } from "../domain/study.js";
import { convertButton } from "./input.js";
import { date, languages, matchesScript } from "./core.js";
import { t } from "./i18n.js";
import { icon } from "./icons.js";

export function elapsed(start, end, lastActive, visible) {
  if (!visible || end - start > 5000) return 0;
  return Math.max(0, Math.min(end, lastActive + 60000) - start);
}
export function addReadingTime(day, ms, minutes) {
  day.ms += ms;
  if (!ms || day.reached || day.ms < minutes * 60000) return false;
  day.reached = true;
  return true;
}
const stats = () => db.data.log;
const goal = () =>
  validGoal(Number(localStorage.readGoal))
    ? Number(localStorage.readGoal)
    : 5;
const clock = (ms) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");
function update(change) {
  const log = {
    ...stats(),
    [date()]: stats()[date()] ? { ...stats()[date()] } : undefined,
  };
  const day = (log[date()] ??= { ms: 0, finished: 0, right: 0, total: 0 });
  change(day);

  db.patch({ log });
  return day;
}
let stop = () => {};
export function stopReading() {
  stop();
  stop = () => {};
}
export function watchReading(item) {
  const region = document.querySelector(".story,.prose");
  const meter = document.querySelector("#readingMeter");
  if (!region || !meter) return;
  const buddy = mountBuddy(meter);
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  let last = Date.now(),
    active = last,
    previousScroll,
    spanDay;
  const mark = () => {
    if (!document.hasFocus() || previousScroll === scrollY) return;
    previousScroll = scrollY;
    db.patch({
      position: {
        id: item.id,
        slide: item.slide || 0,
        scroll: Math.round(scrollY),
      },
    });
  };
  mark();
  const tick = () => {
    const now = Date.now(),
      rect = region.getBoundingClientRect();
    const visible =
      document.visibilityState === "visible" &&
      document.hasFocus() &&
      !document.querySelector("dialog[open]:not(.goalNotice)") &&
      rect.top < innerHeight &&
      rect.bottom > 0;
    const ms = elapsed(last, now, active, visible);
    last = now;
    if (!ms) spanDay = null;
    let celebrate = false;
    const day = ms
      ? update((d) => {
          celebrate = addReadingTime(d, ms, goal());
          d.spanMs = (d.spanMs || 0) + ms;
          if (spanDay !== date()) d.spans = (d.spans || 0) + 1;
          spanDay = date();
        })
      : stats()[date()];
    const total = day?.ms || 0;
    buddy(visible && now - active < 60000, celebrate);
    meter.textContent =
      clock(total) +
      " / " +
      goal() +
      " " +
      t("min") +
      (total >= goal() * 60000
        ? " ✓"
        : now - active >= 60000
          ? " · " + t("Reading paused")
          : "");
  };
  for (const event of ["pointerdown", "keydown", "scroll", "focus"])
    window.addEventListener(
      event,
      () => {
        if (Date.now() - active >= 60000) tick();
        active = Date.now();
      },
      options,
    );
  window.addEventListener("pagehide", mark, options);
  document.addEventListener(
    "visibilitychange",
    () => {
      last = Date.now();
      spanDay = null;
      if (!document.hidden) active = last;
    },
    options,
  );
  tick();
  const timer = setInterval(() => {
    try {
      tick();
      mark();
    } catch (e) {
      clearInterval(timer);
      controller.abort();
      buddy(false);
      meter.textContent = e.message;
      stop = () => {};
    }
  }, 1000);
  stop = () => {
    clearInterval(timer);
    controller.abort();
    tick();
    buddy(false);
    mark();
  };
}
export function recordAnswers(item, right, total) {
  update((d) => {
    d.right += right;
    d.total += total;
  });
  if (total)
    item.reviews = [
      ...(item.reviews || []),
      { day: date(), right, total },
    ].slice(-30);
  if (right) item.recalled = true;
}
export function finishReading(item) {
  stopReading();
  if (!item.finished) {
    item.finished = date();
    update((d) => d.finished++);
  }
  if (item.scenes) item.slide = 0;
  db.patch({ position: null });
}
export function readingBar(items, esc) {
  const mark = db.data.position,
    last = items.find((x) => x.id === mark?.id);
  const ms = stats()[date()]?.ms || 0;
  const suggested = metrics(stats()).suggested;
  return `<section class="daily">
 <div class="dailyGoal">${suggested > goal() ? `<small>Ready for ${suggested} min? Adjust your goal.</small>` : ""}<label>${t("Daily goal")} <input type="number" id="readGoal" min="1" max="180" step="1" required value="${goal()}" aria-label="${t("Daily goal")} (1–180 ${t("min")})"> ${t("min")}</label>
 <div><small>${t("Today")} · ${clock(ms)}</small><progress value="${ms}" max="${goal() * 60000}"></progress></div></div>
 ${last ? `<button class="continue" data-do="continueReading"><span>${t("Continue reading")}<b>${esc(last.title)} ${last.scenes ? " · " + (mark.slide + 1) + "/5" : ""}</b></span>${icon("right")}</button>` : ""}
 <button data-do="library" class="gardenLink">${garden(items)}<span>${t("Reading garden")}</span>${icon("right")}</button><button class="roomOpen secondary">${t("Study with friends")}</button></section>`;
}
export function readerTools(item, btn) {
  const atEnd = !item.scenes || item.slide === 4;
  return `<div class="readingTools"><small id="readingMeter"></small>
 ${btn("bookmark", item.bookmark === (item.slide || 0) ? "Remove bookmark" : "Bookmark", "book", "secondary")}
 ${btn("words", "Explain a word", "text", "secondary")}
 <select id="chapterSubject" aria-label="${t("Subject")}">${subjects.map((k) => `<option value="${k}" ${(item.subject || item.topic || "Other") === k ? "selected" : ""}>${t(k)}</option>`).join("")}</select> ${atEnd ? btn("finishReading", "Finish reading", "right", "primary") : ""}</div>`;
}
if (typeof document !== "undefined")
  document.addEventListener("change", (e) => {
    if (e.target.id !== "readGoal") return;
    if (!e.target.reportValidity() || !validGoal(e.target.valueAsNumber)) {
      e.target.value = goal();
      return;
    }
    localStorage.readGoal = String(e.target.valueAsNumber);
    document.querySelector(".daily progress").max = goal() * 60000;
  });

const subjects = [
  "Nature",
  "Biology",
  "Editorial",
  "History",
  "Computing",
  "Science",
  "Psychology",
  "Other",
];
const GARDEN_SKIES = ["morning", "golden", "night"];
const GARDEN_TREES = ["meadow", "orchard", "bamboo"];

export function getGardenStyle() {
  try {
    const raw = JSON.parse(localStorage.getItem("gardenStyle") || "{}");
    return {
      sky: GARDEN_SKIES.includes(raw.sky) ? raw.sky : "morning",
      trees: GARDEN_TREES.includes(raw.trees) ? raw.trees : "meadow",
    };
  } catch {
    return { sky: "morning", trees: "meadow" };
  }
}

export function setGardenStyle(next) {
  const safe = {
    sky: GARDEN_SKIES.includes(next?.sky) ? next.sky : "morning",
    trees: GARDEN_TREES.includes(next?.trees) ? next.trees : "meadow",
  };
  try {
    localStorage.setItem("gardenStyle", JSON.stringify(safe));
  } catch {}
  return safe;
}

// Compute each reading's plant stage strictly from real progress & reviews (never erases progress).
export function plantStage(item, cards = [], today = date()) {
  const linked = cards.filter((c) => c.readingId === item.id);
  const due =
    Boolean(item.days?.[0] && item.days[0] <= today) ||
    linked.some((c) => c.due && c.due <= today);
  const rounds = [
    ...(item.reviews || []),
    ...linked.flatMap((c) => c.reviews || []),
  ];
  const right = rounds.reduce((n, r) => n + (r.right || 0), 0);
  const total = rounds.reduce((n, r) => n + (r.total || 0), 0);
  const accuracy = total ? Math.round((100 * right) / total) : null;
  const passedAny =
    Boolean(item.recalled || item.plan?.done) ||
    right > 0 ||
    Boolean(item.history?.some((h) => h.correct));
  const mastered =
    item.plan?.done === 4 ||
    (item.days?.length === 0 && !item.scenes && item.recalled) ||
    (total >= 2 && accuracy >= 80);
  const stage = mastered
    ? "fruiting"
    : passedAny
      ? "blooming"
      : item.finished
        ? "sapling"
        : "seedling";
  return { stage, due, accuracy, right, total };
}

function tree(item, i, leaves, style = "meadow", info) {
  const state = info || plantStage(item, [], date());
  const grown = state.stage !== "seedling" || leaves;
  const bloom = state.stage === "blooming" || state.stage === "fruiting";
  const fruit = state.stage === "fruiting";
  const label = `${String(item.readTitle || item.title || "Reading").replaceAll("<", "&lt;").replaceAll("&", "&amp;")} · ${state.stage}${state.accuracy != null ? ` (${state.accuracy}%)` : ""}${state.due ? " · Review due" : ""}`;
  const lantern = state.due
    ? `<g class="dueLantern" transform="translate(22 72)"><line x1="0" y1="-10" x2="0" y2="0" stroke="#795033" stroke-width="1.5"/><circle r="6" fill="#ffcf6b" stroke="#b96d22" stroke-width="1.2"/><circle r="10" fill="#ffcf6b" opacity=".28"/></g>`
    : "";
  if (style === "bamboo") {
    const h = fruit ? 24 : bloom ? 38 : grown ? 50 : 76;
    return `<g class="sapling" style="animation-delay:${i * 80}ms"><title>${label}</title>
      <path d="M-4 104V${h}M4 104V${h + 14}" stroke="#3e7b56" stroke-width="5" stroke-linecap="round"/>
      <path d="M-7 86H7M-7 66H7M-7 48H7" stroke="#28583c" stroke-width="1.6"/>
      ${grown ? `<path d="M-4 ${h + 6}Q-24 ${h - 4} -28 ${h - 14}Q-10 ${h - 12} -4 ${h + 6}M4 ${h + 16}Q24 ${h + 6} 28 ${h - 4}Q10 ${h - 2} 4 ${h + 16}" fill="#6fa86f"/>` : ""}
      ${bloom ? `<circle cx="-18" cy="${h - 10}" r="${fruit ? 5 : 4}" fill="${fruit ? "#f89038" : "#fff5d6"}"/>` : ""}
      ${lantern}
    </g>`;
  }
  const palette =
    style === "orchard"
      ? ["#3f8d5b", "#64a46a", "#4b8c52", "#8cb65d"]
      : ["#40886c", "#74a776", "#367969", "#a3b65d"];
  const crown = Array.from({ length: leaves ? 8 : 5 }, (_, j) => {
    const x = 26 * Math.sin(j * 2.4),
      y = 42 + 18 * Math.cos(j * 2.4);
    return `<circle cx="${x}" cy="${y}" r="${j < 5 ? 22 : 15}" fill="${palette[(i + j) % 4]}"/>`;
  }).join("");
  return `<g class="sapling" style="animation-delay:${i * 80}ms"><title>${label}</title>
 ${grown ? crown : ""}<path d="M0 104V${grown ? 37 : 77}" stroke="#795033" stroke-width="6" stroke-linecap="round"/>
 ${grown ? '<path d="M0 79L-21 55M0 68L21 47" fill="none" stroke="#795033" stroke-width="4"/>' : '<path d="M0 85Q-28 84 -26 62Q-1 63 0 85Q0 60 30 57Q28 84 0 85" fill="#428763"/>'}
 ${
   bloom
     ? [
         [0, 27],
         [24, 48],
         [-24, 45],
       ]
         .map(
           ([x, y]) =>
             `<g transform="translate(${x} ${y})">${fruit ? `<circle r="9" fill="${style === "orchard" ? "#e95f46" : "#f89038"}"/><path d="M0 -8Q0 -19 10 -15Q10 -9 0 -8" fill="#184a35"/>` : '<path d="M0 -4C-9 -16 -15 4 -5 3Q0 15 5 3C17 3 8 -15 0 -4" fill="#fff5d6"/><circle r="3" fill="#ef9646"/>'}</g>`,
         )
         .join("")
     : ""
 }
 ${lantern}
 </g>`;
}
export function growth(day) {
  return {
    sprouts: Math.min(5, Math.floor((day?.ms || 0) / 60000)),
    flowers: Math.min(5, day?.right || 0),
  };
}

// Today's foreground grows independently of the permanent chapter trees.
function meadow(day) {
  const { sprouts, flowers } = growth(day);
  return Array.from(
    { length: Math.max(sprouts, flowers) },
    (_, i) =>
      `<g transform="translate(${52 + i * 101} 143)">
      ${i < sprouts ? '<path class="newLeaf" d="M0 0Q-19 0 -20 -15Q-4 -16 0 0Q4 -18 21 -16Q18 0 0 0" fill="#cbed91"/>' : ""}
      ${
        i < flowers
          ? `<g class="blossom">
        <path d="M0 0V-20" stroke="#205640" stroke-width="3"/>
        <path d="M0 -16C-19 -12 -14 -32 -5 -26C-6 -39 8 -37 6 -26C19 -31 16 -13 0 -16" fill="#fff1c5"/>
        <circle cy="-23" r="4" fill="#ec873e"/></g>`
          : ""
      }
    </g>`,
  ).join("");
}
function garden(items) {
  const group = items.slice(0, 5),
    leaves = Object.values(stats()).some((d) => d.reached);
  const style = getGardenStyle();
  const cards = db?.data?.cards || [];
  const today = date();
  const hills =
    style.sky === "night"
      ? ["#38545c", "#2d4c4e", "#1e3d3d"]
      : style.sky === "golden"
        ? ["#e2bfa1", "#c5a982", "#6e916a"]
        : ["#b9d8bb", "#96c593", "#649e7d"];
  const skyArt =
    style.sky === "night"
      ? `<circle cx="416" cy="36" r="19" fill="#fff3c9"/><circle cx="424" cy="32" r="17" fill="#233749"/>
        ${[[62,22],[138,44],[210,18],[285,36],[355,19],[468,52],[178,56]].map(([x,y],j)=>`<circle class="starTwinkle" style="animation-delay:${j * 0.45}s" cx="${x}" cy="${y}" r="${j % 2 ? 1.8 : 2.5}" fill="#fff4c4"/>`).join("")}`
      : `<circle class="gardenSun" cx="${style.sky === "golden" ? 410 : 414}" cy="${style.sky === "golden" ? 72 : 40}" r="28" fill="${style.sky === "golden" ? "#ff9f64" : "#ffcb78"}"/>
        <g class="gardenCloud" fill="#fffdf6" opacity=".78"><circle cx="108" cy="34" r="14"/><circle cx="124" cy="29" r="18"/><circle cx="142" cy="35" r="12"/><rect x="106" y="34" width="38" height="12" rx="6"/></g>
        <g class="gardenCloud" style="animation-delay:-9s" fill="#fffdf6" opacity=".62"><circle cx="310" cy="24" r="10"/><circle cx="322" cy="20" r="13"/><circle cx="334" cy="25" r="9"/></g>`;
  return `<svg class="gardenScene sky-${style.sky}" viewBox="0 0 510 152" role="img" aria-label="${t("Reading garden")}">${skyArt}
 <path d="M0 100Q125 26 275 85T510 62V152H0Z" fill="${hills[0]}"/>
 <path d="M0 98Q130 139 320 94T510 103V152H0Z" fill="${hills[1]}"/>
 <path d="M0 123Q244 90 510 125V152H0Z" fill="${hills[2]}"/>
 ${landscape(style.trees)}
 ${group.length ? group.map((item, i) => `<g transform="translate(${255 + (i - (group.length - 1) / 2) * 99} ${i % 2 ? 8 : 17})">${tree(item, i, leaves, style.trees, plantStage(item, cards, today))}</g>`).join("") : '<ellipse cx="256" cy="117" rx="16" ry="8" fill="#805e39"/>'}
 ${meadow(stats()[today])}
 </svg>`;
}
function gardenControls() {
  const { trees, sky } = getGardenStyle();
  return `<select id="gardenStyle" aria-label="${t("Reading garden")}">
    ${["meadow", "orchard", "bamboo"].map(tree =>
      ["morning", "golden", "night"].map(time =>
        `<option value="${tree}:${time}" ${tree === trees && time === sky ? "selected" : ""}>${tree[0].toUpperCase() + tree.slice(1)} · ${time}</option>`
      ).join("")
    ).join("")}
  </select>`;
}
function landscape(style) {
  if (style === "meadow") return "";
  const edge = style === "bamboo"
    ? '<path d="M10 133V30M22 128V54M33 127V16" stroke="#497d48" stroke-width="7"/><path fill="#80ab57" d="M10 65Q46 62 54 40Q22 39 10 65M33 88Q59 87 68 64Q48 65 33 88M32 43Q6 38 1 14Q23 21 32 43"/>'
    : '<path d="M20 126V71" stroke="#805132" stroke-width="9"/><path d="M0 108H65M0 118H65M45 98V127M62 98V127" stroke="#f8e1ba" stroke-width="5"/><circle cx="19" cy="63" r="36" fill="#396f47"/><g fill="#ff9160"><circle cx="9" cy="46" r="6"/><circle cx="37" cy="62" r="6"/><circle cx="15" cy="80" r="6"/></g>';
  return edge + `<g transform="translate(510 0) scale(-1 1)">${edge}</g>`;
}
export function week(log, today = new Date()) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = date(i - 6, today);
    return { day, ms: 0, finished: 0, total: 0, right: 0, ...log[day] };
  });
}
export function duration(ms, locale) {
  const seconds = Math.floor(ms / 1000);
  const unit = (n, unit) =>
    new Intl.NumberFormat(locale, {
      style: "unit",
      unit,
      unitDisplay: "short",
    }).format(n);
  return [
    seconds >= 3600 ? unit(Math.floor(seconds / 3600), "hour") : "",
    seconds >= 60 ? unit(Math.floor(seconds / 60) % 60, "minute") : "",
    unit(seconds % 60, "second"),
  ]
    .filter(Boolean)
    .join(" ");
}
function badges() {
  const earned = readingBadges(stats());
  if (!earned.length) return "";
  return `<section class="medals"><h3>${t("Reading badges")}</h3>${earned
    .map((days) => {
      const quote =
        days === 3
          ? t("One page today makes tomorrow’s book shorter.")
          : t("Close the book. Tell the idea in your own words.");
      return `<div><b>${days} ${t("day streak")}</b><span>${quote}</span>
      <button class="secondary" data-quote>${t("Listen")}</button></div>`;
    })
    .join("")}</section>`;
}

function gardenBadges() {
  const earned = readingBadges(stats());
  if (!earned.length) return "";
  return `<div class="gardenBadges" aria-label="${t("Reading badges")}">${earned
    .map(
      (days) =>
        `<span class="gardenMedal" title="${days} ${t("day streak")}">★ ${days} ${t("day streak")}</span>`,
    )
    .join("")}</div>`;
}
function report(items) {
  const locale = document.documentElement.lang;
  const format = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  });
  const days = week(stats());
  const sum = (key) => days.reduce((n, d) => n + d[key], 0);
  const high = Math.max(goal() * 60000, ...days.map((d) => d.ms));
  const info = metrics(stats());
  const measures = [
    ["Focus words completed", info.words],
    ["Average reading span", clock(info.average)],
    ["Reading time", clock(sum("ms"))],
    ["Chapters finished", sum("finished")],
    ["Correct answers", sum("right") + "/" + sum("total")],
    ["Reading days", days.filter((d) => d.ms >= 60000).length + "/7"],
  ];
  return `<section class="report"><div class="garden"><div class="gardenHead"><h3>${t("Reading garden")}</h3>${gardenControls()}</div><small>${t(items.length ? "Read to grow your garden. Recall to grow flowers." : "Read a chapter to plant a tree.")}</small>${gardenBadges()}${garden(items)}</div>
 <div class="week"><h3>${t("Last 7 days")}</h3><div class="bars">${days.map((d) => `<button class="dayBar" type="button" aria-label="${format.format(new Date(d.day + "T12:00:00"))} · ${duration(d.ms, locale)}"><i style="height:${d.ms ? Math.max(3, (d.ms / high) * 48) : 1}px"></i>${d.day.slice(8)}</button>`).join("")}</div>
 <div class="measures">${measures.map(([key, num]) => `<small>${t(key)} <b>${num}</b></small>`).join("")}</div></div></section>`;
}
function results(entry) {
  const cards = db.data.cards.filter((c) => c.readingId === entry.id);
  const rounds = [
    ...(entry.reviews || []),
    ...cards.flatMap((c) => c.reviews || []),
  ]
    .sort((a, b) => a.day.localeCompare(b.day))
    .slice(-10);
  if (!rounds.length) return "";
  const total = rounds.reduce((n, r) => n + r.total, 0);
  const score = rounds.reduce((n, r) => n + r.right, 0);
  const next = cards.map((c) => c.due).sort()[0];
  const points = rounds.map((r, i) => [
    5 + (i * 90) / Math.max(1, rounds.length - 1),
    25 - (20 * r.right) / r.total,
  ]);
  return `<small>${t("Correct answers")} · ${score}/${total} (${Math.round((100 * score) / total)}%) ${next ? " · " + t("Review") + " " + next : ""}</small>
 <svg class="resultsPlot" viewBox="0 0 100 30" aria-hidden="true"><polyline points="${points.join(" ")}" fill="none" stroke="currentColor" stroke-width="2"/>${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`).join("")}</svg>`;
}
export function libraryView(main, items, esc) {
  main.innerHTML = `<section class="reader"><h2>${t("Your library")}</h2>${report(items)}${badges()}
 <div class="shelfFilter"><input type="search" id="findBook" aria-label="${t("Search library")}" placeholder="${t("Search library")}"><select id="subjectFilter" aria-label="${t("Subject")}"><option value="">${t("All subjects")}</option>${subjects.map((k) => `<option value="${k}">${t(k)}</option>`).join("")}</select>
 <label><input id="onlyMarks" type="checkbox"> ${t("Bookmarks")}</label></div><div class="personalShelf"></div></section>`;
  const gardenBox = main.querySelector(".garden");
  gardenBox.querySelector("#gardenStyle").addEventListener("change", (e) => {
    const [trees, sky] = e.target.value.split(":");
    setGardenStyle({ trees, sky });
    gardenBox.querySelector(".gardenScene").outerHTML = garden(items);
  });
  for (const bar of main.querySelectorAll(".dayBar"))
    bar.onclick = () => bar.focus({ preventScroll: true });
  const filter = main.querySelector("#subjectFilter"),
    search = main.querySelector("#findBook"),
    marked = main.querySelector("#onlyMarks");
  const render = () => {
    main.querySelector(".personalShelf").innerHTML =
      items
        .map((entry, i) => {
          const subject = entry.subject || entry.topic || "Other";
          if (
            (search.value.trim() &&
              ![
                entry.title,
                entry.text,
                entry.readTitle,
                ...(entry.cast || []).map((c) => c.name),
              ]
                .join(" ")
                .toLocaleLowerCase()
                .includes(search.value.trim().toLocaleLowerCase())) ||
            (filter.value && filter.value !== subject) ||
            (marked.checked && entry.bookmark == null)
          )
            return "";
          return `<button data-do="shelf-${i}" class="volume storyTile"><span class="cover">${icon("book")}</span><span><small>${t(subject)} · ${languages[entry.readLang || entry.lang]}</small><b>${esc(entry.readTitle || entry.title)}</b><small>${entry.run ? t("Resume quiz") : entry.finished ? "✓ " + t("Finished") : entry.scenes ? t("Scene") + " " + ((entry.bookmark ?? entry.slide ?? 0) + 1) + "/5" : entry.focus ? "Focus Reader" : t("Quick Explain")}</small>${results(entry)}</span>${entry.bookmark != null ? '<i class="ribbon"></i>' : ""}</button>`;
        })
        .join("") ||
      `<p>${t(marked.checked ? "No bookmarks yet." : "Start with a page or a sample reading.")}</p>`;
  };
  search.oninput = filter.onchange = marked.onchange = render;
  render();
}
export function bindSubject(item, save) {
  const input = document.querySelector("#chapterSubject");
  input.onchange = () => {
    item.subject = input.value;
    save();
  };
}
export function readingAction(
  action,
  b,
  item,
  save,
  api,
  esc,
  live,
  view = item,
) {
  if (action === "bookmark") {
    const pos = item.slide || 0;
    item.bookmark = item.bookmark === pos ? null : pos;
    b.innerHTML =
      icon("book") + t(item.bookmark == null ? "Bookmark" : "Remove bookmark");
    save();
    return true;
  }
  if (action !== "words") return false;
  wordDialog(item, save, api, esc, live, view);
  return true;
}

export function vocabulary(text) {
  return [
    ...new Set(
      text
        .normalize("NFC")
        .match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c\u200d-]*/gu) || [],
    ),
  ].filter((s) => s.length <= 80);
}
function wordDialog(item, save, api, esc, live, view) {
  const scene = view.scenes?.[item.slide || 0];
  const context = (
    scene
      ? [scene.meaning || scene.excerpt, scene.body]
      : [item.explanation, item.text]
  )
    .filter(Boolean)
    .join("\n")
    .normalize("NFC")
    .trim();
  const words = [
    ...context.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c\u200d-]*/gu),
  ].filter((m) => m[0].length <= 80);
  const modal = document.querySelector("dialog");
  modal.innerHTML = `<h2>${t("Explain a word")}</h2><p>${t("Choose a word from the text.")}</p>
 <div class="wordSearch"><input type="text" maxlength="80" placeholder="${t("Explain a word")}" aria-label="${t("Explain a word")}">${convertButton(view.lang, live)}</div>
 <div class="wordPicker">${words.map(([w], i) => `<button data-word="${i}">${esc(w)}</button>`).join("")}</div>
 <p class="definition" role="status"></p><div class="actions"><button class="primary" hidden id="saveWord">${t("Save word")}</button><button data-do="close">${t("Got it")}</button></div>`;
  const status = modal.querySelector('[role="status"]'),
    add = modal.querySelector("#saveWord");
  modal.showModal();
  const picker = modal.querySelector(".wordPicker");
  const search = modal.querySelector(".wordSearch input");
  search.oninput = () => {
    const term = search.value.trim().normalize("NFC").toLowerCase();
    for (const button of picker.children)
      button.hidden = !button.textContent.toLowerCase().includes(term);
    status.textContent = picker.querySelector("button:not([hidden])")
      ? ""
      : t("Try another word.");
    add.hidden = true;
  };
  search.onkeydown = (e) => {
    if (e.key === "Enter")
      picker.querySelector("button:not([hidden])")?.click();
  };
  picker.onclick = async (e) => {
    const button = e.target.closest("[data-word]");
    if (!button || picker.inert) return;
    const match = words[Number(button.dataset.word)];
    const word = match[0],
      offset = match.index;
    const sentence = [
      ...new Intl.Segmenter(view.lang, { granularity: "sentence" }).segment(
        context,
      ),
    ]
      .find((s) => s.index <= offset && offset < s.index + s.segment.length)
      .segment.trim();
    const saved = db.data.cards.find(
      (w) =>
        w.kind !== "concept" &&
        w.word === word &&
        w.lang === view.lang &&
        w.sentence === sentence,
    );
    const known = matchesScript(saved?.meaning, view.lang) ? saved : null;
    add.hidden = true;
    if (!known && !live) {
      status.textContent = t("Connect Sarvam to look up words.");
      return;
    }
    picker.querySelector(".chosen")?.classList.remove("chosen");
    button.classList.add("chosen");
    picker.inert = true;
    search.disabled = true;
    status.textContent = t("Loading…");
    try {
      const { meaning } =
        known ||
        (await api("word", { lang: view.lang, word, context, offset }));
      if (!picker.isConnected || !modal.open) return;
      if (!matchesScript(meaning, view.lang)) throw Error();
      if (saved && !known) {
        saved.meaning = meaning;
        save();
      }
      status.textContent = word + " · " + meaning;
      add.hidden = false;
      add.disabled = Boolean(saved);
      add.textContent = t(saved ? "Saved" : "Save word");
      add.onclick = () => {
        try {
          db.patch({
            cards: saveCard(
              db.data.cards,
              newCard({
                word,
                meaning,
                lang: view.lang,
                sentence,
                source: item.title,
                ...(scene
                  ? { sceneIndex: item.slide || 0, readingId: item.id }
                  : {}),
              }),
            ),
          });
        } catch (error) {
          status.textContent = error.message;
          return;
        }
        add.disabled = true;
        add.textContent = t("Saved");
      };
    } catch (error) {
      status.textContent = error.message || t("Try another word.");
    } finally {
      picker.inert = false;
      search.disabled = false;
    }
  };
}
