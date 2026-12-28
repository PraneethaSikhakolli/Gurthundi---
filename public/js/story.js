import { t, websiteLanguage } from "./i18n.js";
import { illustration } from "./scenes.js";
export function storyShelf(examples, btn, icon, lang) {
  return `<section class="samples"><h2>${t("Explore story chapters")}</h2>
    <p class="muted">${t("Read a chapter or try the same passage with a different plot.")}</p>
    <div class="shelf">${examples
      .map((s, i) => {
        if (s.lang !== (lang === "te-IN" ? "te-IN" : "en-IN")) return "";
        const local = s.lang === lang || s.topic === "Biology";
        return btn(
          s.topic === "Biology" ? "bodyville" : "story-" + i,
          `<span class="cover" aria-hidden="true">${["Ⅰ", "ఆ", "✚", "⇄", "✚", "⇄"][i]}</span><span><span class="tag">${t(s.topic)}</span><b>${t(s.label)}</b><small>${local ? t("5 scenes") : t("Try this passage")}</small></span>${icon("right")}`,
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
  return (
    btn(
      "pinFact",
      saved.includes(item.slide || 0) ? "Unpin fact" : "Pin this fact",
      "book",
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
export function storyPage(item, btn, esc) {
  return `<div class="story" data-scene="${(item.slide || 0) + 1}" lang="${item.lang === "od-IN" ? "or-IN" : item.lang}">${storyContent(item, btn, esc)}</div>`;
}
export function storyContent(item, btn, esc) {
  const i = item.slide || 0;
  const { excerpt, meaning } = item.scenes[i];
  const source = meaning || excerpt;
  return `<div class="tag">${item.sample || !item.id ? t("Sample chapter") : item.useOutline ? t("AI draft") + " · " + t("Sample plot") : t("AI draft")} · ${t("Scene")} ${i + 1}/5</div>
 <h2>${esc(item.title)}</h2>
 ${illustration(item, i)}
 <div class="steps">${item.scenes.map((_, j) => `<span class="${j <= i ? "filled" : ""}"></span>`).join("")}</div>
 <div class="row">${btn("listen", "Listen", "sound")}${btn("replay", "Replay scene", "recall")}</div>
 <div class="spread"><div>
 ${item.scenes.map((s, j) => `<section class="scene" ${i === j ? "" : "hidden"}><span class="num">0${j + 1}</span><div>${sceneText(s, item.lang, esc)}</div></section>`).join("")}
 ${i === 4 ? "<h3>" + t("Try it from memory") + "</h3>" + btn("retell", "Explain in your own words", "mic", "secondary retell") : ""}
 <div class="row">${i ? btn("prevSlide", "Back", "back", "secondary") : "<span></span>"}${i < 4 ? btn("nextSlide", "Next", "right", "primary") : btn("beginQuiz", "Take quiz", "recall", "primary")}</div>
 </div><aside class="evidence">
 <div class="tag">${t("Source")} · 0${i + 1}</div><blockquote>${esc(source)}</blockquote>
 <div class="pins">${pinControls(item, btn)}</div>
 <div class="tag">${t("Character key")}</div>
 ${item.cast.map((c) => `<p><b>${esc(c.name)}</b><br>${esc(c.role)}</p>`).join("")}
 </aside></div>
 <details><summary>${t("Original passage")}</summary>${source === excerpt ? "" : `<blockquote>${esc(excerpt)}</blockquote>`}<p>${esc(item.text)}</p></details>
 <details><summary>${t("Chapter options")}</summary><div class="actions">${btn("rewrite", "Try this passage", "text", "secondary")}${item.id ? btn("remove", "Remove from library", "", "muted") : ""}</div></details>`;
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
      ? `<aside class="meaning"><strong>${labels[websiteLanguage] || labels["en-IN"]}</strong> ${esc(fact)}</aside>`
      : "") + original
  );
}

export function narration(scene, lang) {
  const fact = scene.meaning || (lang === "en-IN" ? scene.excerpt : "");
  const parts = [scene.body];
  if (fact && fact !== scene.body) parts.push(labels[lang] + " " + fact);
  return parts.join("\n\n").slice(0, 1500);
}
