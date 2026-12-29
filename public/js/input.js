import { documentParts } from "../domain/document.js";
import { t } from "./i18n.js";
import { nativeNames, inputScript } from "./core.js";
export function progress(step) {
  if (step === 3)
    return `<div class="planning">${t("Sarvam is choosing a cast and writing five connected scenes…")}<div class="sceneDeal" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<i style="--i:${i}">${i + 1}</i>`).join("")}</div></div>`;
  return `<div class="progressNote"><span>${step} / 3 · ${t(["Reading your page…", "Check the extracted text before starting.", "Sarvam is choosing a cast and writing five connected scenes…"][step - 1])}</span><div aria-hidden="true">${[1, 2, 3].map((n) => `<i class="${n < step ? "done" : n === step ? "working" : ""}"></i>`).join("")}</div></div>`;
}
export async function readFile(file, sourceLang, api) {
  if (!file.size || file.size > 10485760)
    throw Error(t("Choose a smaller file."));
  if (/\.(txt|md)$/i.test(file.name) || file.type === "text/plain") {
    const text = await file.text();
    if (!text.trim() || text.length > 300000 || text.includes("\0"))
      throw Error(t("Choose a smaller file."));
    return text.trim();
  }
  let image;
  const img = await createImageBitmap(file),
    canvas = document.createElement("canvas"),
    ratio = Math.min(1, 2000 / Math.max(img.width, img.height));
  canvas.width = img.width * ratio;
  canvas.height = img.height * ratio;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  image = canvas.toDataURL("image/jpeg", 0.85);
  if (image.length > 4000023) image = canvas.toDataURL("image/jpeg", 0.65);
  if (image.length > 4000023) throw Error(t("Choose a smaller file."));
  return (await api("scan", { image, sourceLang })).text;
}

// Slice the original, never regenerate or paraphrase evidence.
export function splitSections(text) {
  const parts = [];
  const blocks = documentParts(text).flatMap((part, i) =>
    i % 2
      ? part
      : part.split(
          /\n[ \t\r]*\n|\n(?=[ \t]*(?:#{1,5}\s|chapter\s|section\s|[^\n.!?।]{2,75}\n))/iu,
        ),
  );
  for (let block of blocks) {
    block = block.trim();
    while (block.length > 6000) {
      const head = block.slice(0, 6000);
      let cut = block.startsWith("|")
        ? head.lastIndexOf("\n")
        : head.search(/\s+\S*$/);
      if (cut < 1 || (!block.startsWith("|") && cut < 3000))
        cut =
          block.charCodeAt(5999) >= 0xd800 && block.charCodeAt(5999) <= 0xdbff
            ? 5999
            : 6000;
      parts.push(block.slice(0, cut).trim());
      block = block.slice(cut).trim();
    }
    if (block) parts.push(block);
  }
  return parts;
}
export function sectionPicker(area, original, remember) {
  const select = document.querySelector("#sections"),
    excerpt = document.querySelector("#excerpt");
  let offset = Math.max(0, original.indexOf(area.value)),
    previous = area.value;
  function refresh() {
    if (!select) return;
    const parts = splitSections(original);
    select.hidden = parts.length < 2 && area.value === original;
    const options = [new Option(t("Full text"), original)];
    let cursor = 0;
    if (parts.length > 1) {
      for (const [i, part] of parts.entries()) {
        const option = new Option(i + 1 + " · " + part.slice(0, 55), part);
        const start = original.indexOf(part, cursor);
        option.dataset.offset = start;
        cursor = start + part.length;
        options.push(option);
      }
    }
    select.replaceChildren(...options);
    select.value = area.value;
    if (select.selectedIndex < 0)
      select.add(new Option(t("Selected excerpt"), area.value, false, true));
  }
  function apply(text, start) {
    offset = start;
    previous = area.value = text;
    area.dispatchEvent(new Event("input"));
    area.focus();
  }
  if (select) select.onchange = () =>
    apply(select.value, Number(select.selectedOptions[0].dataset.offset || 0));
  excerpt.onclick = () => {
    const text = area.value
      .slice(area.selectionStart, area.selectionEnd)
      .trim();
    if (text) {
      if (select) select.selectedIndex = -1;
      apply(text, offset + area.value.indexOf(text, area.selectionStart));
      refresh();
    }
  };
  const update = () =>
    (excerpt.disabled =
      area.readOnly || area.selectionEnd <= area.selectionStart);
  area.onselect = area.onkeyup = area.onpointerup = update;
  area.addEventListener("input", (e) => {
    update();
    if (area.value === previous) return;
    if (
      area.id === "documentDraft" &&
      previous &&
      original.slice(offset, offset + previous.length) === previous
    ) {
      original =
        original.slice(0, offset) +
        area.value +
        original.slice(offset + previous.length);
      remember(original);
    } else if (
      !select || select.selectedIndex === 0 ||
      !area.value ||
      (e.inputType === "insertFromPaste" && area.value === e.data)
    ) {
      offset = 0;
      original = area.value;
      remember(original);
    }
    previous = area.value;
    refresh();
  });
  update();
  refresh();
}

export function convertButton(lang, live) {
  return live
    ? `<button type="button" class="convert" data-do="convert" data-lang="${lang}">${t("Transliterate")} → ${nativeNames[lang] || "ABC"}</button>`
    : "";
}
export async function convert(button, api) {
  const area =
    button.closest("dialog")?.querySelector("input") ||
    document.querySelector("main textarea");
  const { value, selectionStart: start, selectionEnd: end } = area;
  const lang = button.dataset.lang;
  const selected = start !== end;
  const input = selected ? value.slice(start, end) : value;
  if (!input.trim() || input.length > 1000)
    throw Error(t("Select up to 1,000 characters."));
  const sourceLang = lang === "en-IN" ? inputScript(input) : "en-IN";
  if (sourceLang === lang || (lang !== "en-IN" && !/[a-z]/i.test(input)))
    return area.focus();
  button.setAttribute("aria-busy", "true");
  button.disabled = true;
  try {
    const { text } = await api("transliterate", {
      text: input.trim(),
      lang,
      sourceLang,
    });
    if (!area.isConnected || area.value !== value) return;
    const replacement = input.replace(input.trim(), () => text);
    if (
      area.maxLength > 0 &&
      value.length - input.length + replacement.length > area.maxLength
    )
      throw Error(t("Select up to 1,000 characters."));
    area.setRangeText(
      replacement,
      selected ? start : 0,
      selected ? end : value.length,
      "end",
    );
    area.dispatchEvent(new Event("input"));
    area.focus();
  } finally {
    button.removeAttribute("aria-busy");
    button.disabled = false;
  }
}
