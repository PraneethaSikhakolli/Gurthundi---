import { t } from "../js/i18n.js";

export const pdfLimit = 50 * 1024 * 1024;
export function validPages(first, last, count) {
  return (
    Number.isInteger(first) &&
    Number.isInteger(last) &&
    first >= 1 &&
    first <= last &&
    last <= count &&
    last - first < 20
  );
}

function selectPages(dialog, count, live) {
  dialog.innerHTML = `<form class="pagePick">
    <h2>PDF · ${count}</h2>
    <p>${t("Select up to 20 pages")}</p>
    <div><label>${t("First page")}<input type="number" required min="1" max="${count}" value="1"></label>
    <label>${t("Last page")}<input type="number" required min="1" max="${count}" value="${Math.min(count, 20)}"></label></div>
    <label><input type="checkbox" ${live ? "" : "disabled"}> ${t("Scanned pages · Sarvam OCR uses credits")}</label>
    <div><button type="button" class="secondary">${t("Cancel")}</button>
    <button class="primary">${t("Start")}</button></div></form>`;
  const form = dialog.querySelector("form");
  const [a, b, ocr, cancel, start] = form.elements;
  cancel.onclick = () => dialog.close();
  form.oninput = () => {
    start.disabled = !validPages(a.valueAsNumber, b.valueAsNumber, count);
  };
  return new Promise((resolve) => {
    const close = () => resolve(null);
    dialog.addEventListener("close", close, { once: true });
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!validPages(a.valueAsNumber, b.valueAsNumber, count)) return;
      dialog.removeEventListener("close", close);
      resolve({
        first: a.valueAsNumber,
        last: b.valueAsNumber,
        ocr: ocr.checked,
      });
    };
  });
}

async function scanPage(page, api, sourceLang, signal) {
  const canvas = document.createElement("canvas");
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: 2000 / Math.max(base.width, base.height),
  });
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvas, viewport }).promise;
    signal.throwIfAborted();
    const image = canvas.toDataURL("image/jpeg", 0.8);
    if (image.length > 4000023) throw Error(t("Choose a smaller file."));
    return (await api("scan", { image, sourceLang }, signal)).text;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function readPdf(file, sourceLang, api, dialog, live) {
  if (!file.size || file.size > pdfLimit) throw Error("PDF ≤ 50 MB");
  const pdf = await import("/pdf/pdf.js");
  pdf.GlobalWorkerOptions.workerSrc = "/pdf/pdf.worker.js";
  if (!dialog.open) return;
  const task = pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  });
  const controller = new AbortController();
  const close = () => controller.abort();
  dialog.addEventListener("close", close);
  try {
    const doc = await task.promise;
    if (!dialog.open) return;
    const range = await selectPages(dialog, doc.numPages, live);
    if (!range) return;
    const { first, last, ocr } = range;
    dialog.innerHTML = `<p role="status"></p><progress max="${last - first + 1}" value="0"></progress>
      <button class="secondary">${t("Cancel")}</button>`;
    dialog.querySelector("button").onclick = () => dialog.close();
    let text = "";
    for (let i = first; i <= last; i++) {
      if (!dialog.open) return;
      dialog.querySelector("p").textContent =
        t("Reading your page…") + " " + i + " / " + last;
      const page = await doc.getPage(i);
      try {
        const part = ocr
          ? await scanPage(page, api, sourceLang, controller.signal)
          : (await page.getTextContent()).items
              .map((x) => (x.str || "") + (x.hasEOL ? "\n" : " "))
              .join("");
        if (!part.trim())
          throw Error(i + " · " + t("No text. Try OCR or change pages."));
        text += part.trim() + "\n\n";
        if (text.length > 300002) throw Error(t("Choose a smaller file."));
        dialog.querySelector("progress").value++;
      } finally {
        page.cleanup();
      }
    }
    return text.trim();
  } catch (error) {
    if (!dialog.open) return;
    if (["InvalidPDFException", "PasswordException"].includes(error.name))
      throw Error(t("Use an unlocked, valid PDF."));
    throw error;
  } finally {
    dialog.removeEventListener("close", close);
    await task.destroy();
  }
}
