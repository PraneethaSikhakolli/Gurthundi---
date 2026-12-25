import { illustration } from "./scenes.js";
export function storyShelf(examples, btn, icon) {
  return `<section class="samples"><h2>Explore story chapters</h2>
    <p class="muted">Read a chapter or try the same passage with a different plot.</p>
    <div class="shelf">${examples
      .map((s, i) =>
        btn(
          "story-" + i,
          `<span class="cover" aria-hidden="true">${["Ⅰ", "ఆ", "✚", "⇄", "✚", "⇄"][i]}</span><span><span class="tag">${s.topic}</span><b>${s.label}</b><small>${s.lang === "te-IN" ? "తెలుగు" : "English"} · 5 scenes</small></span>${icon("right")}`,
          "",
          "storyTile",
        ),
      )
      .join("")}</div></section>`;
}

export function storyPage(item, btn, esc) {
  const i = item.slide || 0;
  return `<div class="story" lang="${item.lang.slice(0, 2)}">
 <div class="tag">${item.sample || !item.id ? "Sample chapter" : item.useOutline ? "AI draft · Sample plot" : "AI draft"} · Scene ${i + 1} of 5</div>
 <h2>${esc(item.title)}</h2>
 ${illustration(item, i)}
 <div class="steps">${item.scenes.map((_, j) => `<span class="${j <= i ? "filled" : ""}"></span>`).join("")}</div>
 <div class="row">${btn("listen", "Listen", "sound")}${btn("replay", "Replay scene", "recall")}</div>
 <div class="spread"><div>
 ${item.scenes.map((s, j) => `<section class="scene" ${i === j ? "" : "hidden"}><span class="num">0${j + 1}</span><div><h3>${esc(s.heading)}</h3><p>${esc(s.body)}</p>${meaningBlock(s, item.lang, esc, false)}</div></section>`).join("")}
 ${i === 4 ? "<h3>Try it from memory</h3>" + btn("retell", "Explain in your own words", "mic", "secondary retell") : ""}
 <div class="row">${i ? btn("prevSlide", "Back", "back", "secondary") : "<span></span>"}${i < 4 ? btn("nextSlide", "Next", "right", "primary") : btn("beginQuiz", "Take quiz", "recall", "primary")}</div>
 </div><aside class="evidence">
 <div class="tag">Source · 0${i + 1}</div><blockquote>${esc(item.scenes[i].excerpt)}</blockquote>
 <div class="tag">Character key</div>
 ${item.cast.map((c) => `<p><b>${esc(c.name)}</b><br>${esc(c.role)}</p>`).join("")}
 </aside></div>
 <details><summary>Original passage</summary><p>${esc(item.text)}</p></details>
 <details><summary>Chapter options</summary><div class="actions">${btn("rewrite", "Try this passage", "text", "secondary")}${item.id ? btn("remove", "Remove from library", "", "muted") : ""}</div></details></div>`;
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
