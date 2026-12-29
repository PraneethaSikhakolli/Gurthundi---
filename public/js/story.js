import { t } from "./i18n.js";
import { illustration } from "./scenes.js";

function coverArt({ topic, lang }) {
  const designs = [
    // History: ancient pillars & warm sun
    `<rect width="56" height="70" fill="#f3dcb2"/><circle cx="37" cy="20" r="10" fill="#e69e4a" opacity=".8"/><path d="M0 49Q20 35 56 47V70H0Z" fill="#b99a74"/><path d="M12 52V32h5v20zm11 0V32h5v20zm11 0V32h5v20zm-24-21L26 22l16 9z" fill="#6f4b2c"/><path d="M9 52h34v3H9z" fill="#5b3a20"/>`,
    // Telugu story: crescent & quill
    `<rect width="56" height="70" fill="#c7e4d4"/><circle cx="28" cy="28" r="16" fill="#fff2ce"/><text x="28" y="34" text-anchor="middle" font-size="22" font-family="serif" fill="#135243">ఆ</text><path d="M0 53Q28 42 56 54V70H0Z" fill="#1f6653"/><path d="M14 60h28" stroke="#f0d592" stroke-width="1.6" stroke-linecap="round"/>`,
    // Biology: red blood cells & vessel
    `<rect width="56" height="70" fill="#f7d5ca"/><path d="M0 24Q28 12 56 26V48Q28 60 0 46Z" fill="#e89485"/><ellipse cx="22" cy="31" rx="11" ry="7" fill="#c33f3f" transform="rotate(-18 22 31)"/><ellipse cx="22" cy="31" rx="5" ry="2.5" fill="#912727" transform="rotate(-18 22 31)"/><ellipse cx="38" cy="40" rx="8" ry="5" fill="#d35045" transform="rotate(14 38 40)"/><circle cx="15" cy="18" r="4" fill="#84dce3"/>`,
    // Computing/Networks: glowing nodes & packets
    `<rect width="56" height="70" fill="#d2e3f2"/><path d="M12 20L30 34L44 18M30 34L17 52M30 34L44 50" stroke="#3c7399" stroke-width="2" fill="none"/><rect x="8" y="16" width="9" height="8" rx="1.5" fill="#efb24f" stroke="#244a69"/><rect x="39" y="14" width="9" height="8" rx="1.5" fill="#6cc2a7" stroke="#244a69"/><circle cx="30" cy="34" r="6" fill="#1e496e"/><circle cx="17" cy="52" r="4" fill="#4f99b8"/><circle cx="44" cy="50" r="4" fill="#e47c55"/>`,
    // Telugu Biology
    `<rect width="56" height="70" fill="#f7d5ca"/><ellipse cx="28" cy="27" rx="13" ry="8" fill="#c33f3f"/><ellipse cx="28" cy="27" rx="6" ry="3" fill="#912727"/><text x="28" y="57" text-anchor="middle" font-size="18" font-family="serif" fill="#7c2828">రక్తం</text>`,
    // Telugu Networks
    `<rect width="56" height="70" fill="#d2e3f2"/><path d="M12 24h32M28 16v18" stroke="#2a5a7f" stroke-width="2"/><circle cx="12" cy="24" r="5" fill="#efb24f"/><circle cx="44" cy="24" r="5" fill="#6cc2a7"/><circle cx="28" cy="16" r="5" fill="#e47c55"/><text x="28" y="56" text-anchor="middle" font-size="15" font-family="serif" fill="#1f4666">నెట్</text>`,
  ];
  const i =
    topic === "Biology"
      ? lang === "te-IN"
        ? 4
        : 2
      : topic === "Computing"
        ? lang === "te-IN"
          ? 5
          : 3
        : Number(lang === "te-IN");
  return `<svg viewBox="0 0 56 70" aria-hidden="true">${designs[i] || designs[0]}</svg>`;
}

export function storyShelf(examples, btn, icon, lang) {
  return `<section class="samples"><h2>${t("Explore story chapters")}</h2>
    <p class="muted">${t("Read a chapter or try the same passage with a different plot.")}</p>
    <div class="shelf">${examples
      .map((s, i) => {
        if (s.lang !== (lang === "te-IN" ? "te-IN" : "en-IN")) return "";
        const local = s.lang === lang || s.topic === "Biology";
        return btn(
          s.topic === "Biology" ? "bodyville" : "story-" + i,
          `<span class="cover" aria-hidden="true">${coverArt(s)}</span><span><span class="tag">${t(s.topic)}</span><b>${t(s.label)}</b><small>${local ? t("5 scenes") : t("Try this passage")}</small></span>${icon("right")}`,
          "",
          "storyTile",
        );
      })
      .join("")}</div></section>`;
}

function sceneText(s, lang, esc) {
  return `<h3>${esc(s.heading)}</h3><p>${esc(s.body)}</p>${meaningBlock(s, lang, esc, false)}`;
}
export function pinControls(item, btn) {
  const saved = item.pinned || [];
  const idx = item.slide || 0;
  const savedCards = item.deckSaved || [];
  return (
    btn(
      "pinFact",
      saved.includes(idx) ? "Unpin fact" : "Pin this fact",
      "book",
    ) +
    btn(
      "saveSceneCard",
      savedCards.includes(idx) ? "Saved to Recall deck ✓" : "Add to Recall deck",
      "recall",
    ) +
    (saved.length
      ? btn(
          "practisePins",
          t("Practise pinned facts") + " · " + saved.length,
          "recall",
        )
      : "")
  );
}
export function prismBadge(item, i) {
  const q = item.quality?.scenes?.[i];
  if (!q) return "";
  const pct = Math.round(q.grounded * 100);
  const clarity = Math.round(q.readability * 100);
  const strong = q.grounded >= 0.7 && q.contradiction < 0.4;
  return `<div class="prismBadge ${strong ? "strong" : "warn"}" title="Sarvam Prism · Grounding ${pct}% · Clarity ${clarity}% · Contradiction ${Math.round(q.contradiction * 100)}%">
    <span class="prismDot" aria-hidden="true"></span>
    <span><b>${strong ? "Prism verified" : "Check source"}</b> · ${pct}% grounded${q.repaired ? " · Auto-repaired" : ""}</span>
  </div>`;
}
export function storyPage(item, btn, esc) {
  return `<div class="story" data-scene="${(item.slide || 0) + 1}" lang="${item.lang === "od-IN" ? "or-IN" : item.lang}">${storyContent(item, btn, esc)}</div>`;
}
export function storyContent(item, btn, esc) {
  const i = item.slide || 0;
  const { excerpt, meaning } = item.scenes[i];
  const source = meaning || excerpt;
  const visited = new Set([...(item.visited || []), i]);
  const arcLabel =
    item.quality?.arc && item.quality.arc !== "auto"
      ? " · " +
        ({
          mystery: "Mystery",
          journey: "Journey",
          memory: "Memory palace",
        }[item.quality.arc] || item.quality.arc)
      : "";
  return `<div class="tag">${item.sample || !item.id ? t("Sample chapter") : item.useOutline ? t("AI draft") + " · " + t("Sample plot") : t("AI draft")}${arcLabel} · ${t("Scene")} ${i + 1}/5</div>
 <h2>${esc(item.title)}</h2>
 ${illustration(item, i)}
 <div class="steps storyNav" role="tablist" aria-label="${t("Scene")} 1–5">${item.scenes.map((s, j) => `<button type="button" role="tab" aria-selected="${i === j}" data-do="jumpSlide" data-slide="${j}" class="stepBtn ${j <= i ? "filled" : ""} ${i === j ? "current" : ""} ${visited.has(j) ? "seen" : ""}" title="${j + 1}. ${esc(s.heading)}" aria-label="${t("Scene")} ${j + 1}: ${esc(s.heading)}"><span>${j + 1}</span></button>`).join("")}</div>
 <div class="row storyAudioRow">${btn("listen", "Listen", "sound")}${btn("playAllScenes", item.autoPlaying ? "Stop full story" : "Play full story", item.autoPlaying ? "stop" : "sound", "secondary")}${btn("replay", "Replay scene", "recall")}</div>
 <div class="spread"><div>
 ${item.scenes.map((s, j) => `<section class="scene" ${i === j ? "" : "hidden"}><span class="num">0${j + 1}</span><div>${sceneText(s, item.lang, esc)}</div></section>`).join("")}
 ${i === 4 ? "<h3>" + t("Try it from memory") + "</h3><div class=\"actions\">" + btn("retell", "Explain in your own words", "mic", "secondary retell") + btn("teachOwl", "Teach the Owl", "recall", "secondary") + "</div>" : ""}
 <div class="row">${i ? btn("prevSlide", "Back", "back", "secondary") : "<span></span>"}${i < 4 ? btn("nextSlide", "Next", "right", "primary") : btn("beginQuiz", "Take quiz", "recall", "primary")}</div>
 </div><aside class="evidence">
 <div class="tag">${t("Source")} · 0${i + 1}</div>${prismBadge(item, i)}<blockquote>${esc(source)}</blockquote>
 <div class="pins">${pinControls(item, btn)}</div>
 <div class="tag">${t("Character key")}</div>
 ${item.cast.map((c) => `<p><b>${esc(c.name)}</b><br>${esc(c.role)}</p>`).join("")}
 </aside></div>
 <details><summary>${t("Original passage")}</summary>${source === excerpt ? "" : `<blockquote>${esc(excerpt)}</blockquote>`}<p>${esc(item.text)}</p></details>
 <details><summary>${t("Chapter options")}</summary><div class="actions">${btn("shareCards", "Share", "", "secondary")}${btn("rewrite", "Try this passage", "text", "secondary")}${item.id ? btn("remove", "Remove from library", "", "muted") : ""}</div></details>`;
}
const labels = {
  "en-IN": "That means",
  "te-IN": "అంటే…",
  "hi-IN": "यानी…",
  "ta-IN": "அதாவது…",
  "kn-IN": "ಅಂದರೆ…",
  "ml-IN": "അതായത്…",
  "mr-IN": "म्हणजे…",
  "bn-IN": "অর্থাৎ…",
  "gu-IN": "એટલે કે…",
  "pa-IN": "ਯਾਨੀ…",
  "od-IN": "ଅର୍ଥାତ୍…",
};
export function meaningBlock(scene, lang, esc, showExcerpt = true) {
  const { excerpt, meaning } = scene;
  const fact = meaning || (lang === "en-IN" ? excerpt : null);
  const original =
    !showExcerpt || fact === excerpt
      ? ""
      : `<details><summary>Source excerpt</summary><p>${esc(excerpt)}</p></details>`;
  return (
    (fact
      ? `<aside class="meaning"><strong>${labels[lang] || labels["en-IN"]}</strong> ${esc(fact)}</aside>`
      : "") + original
  );
}

export function narration(scene, lang) {
  const fact = scene.meaning || (lang === "en-IN" ? scene.excerpt : "");
  const parts = [scene.body];
  if (fact && fact !== scene.body) parts.push(labels[lang] + " " + fact);
  return parts.join("\n\n").slice(0, 1500);
}
