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

function selectPages(dialog, count) {
  dialog.innerHTML = `<form class="pagePick">
    <h2>PDF · ${count}</h2>
    <p>${t("Select up to 20 pages")}</p>
    <div><label>${t("First page")}<input type="number" required min="1" max="${count}" value="1"></label>
    <label>${t("Last page")}<input type="number" required min="1" max="${count}" value="${Math.min(count, 20)}"></label></div>
    <small>${t("Scanned pages are sent for text recognition.")}</small>
    <div><button type="button" class="secondary">${t("Cancel")}</button>
    <button class="primary">${t("Start")}</button></div></form>`;
  const form = dialog.querySelector("form");
  const [a, b, cancel, start] = form.elements;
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
      });
    };
  });
}

// A scan can have a selectable page number or scanner footer. Look for a
// substantial image before uploading a sparsely typeset page.
export function needsRecognition(text, image) {
  const body = text.replace(
    /scanned (?:by|with) (?:OKEN Scanner|CamScanner|Adobe Scan)/gi,
    "",
  );
  const letters = body.match(/[\p{L}\p{N}]/gu)?.length || 0;
  return (
    !letters || /[\uFFFD\p{Co}]{2,}/u.test(body) || (image && letters < 35)
  );
}
export function pageText(items) {
  let previous,
    output = "";
  for (const item of items) {
    if (typeof item.str !== "string") continue;
    if (
      previous &&
      !previous.hasEOL &&
      item.transform &&
      previous.transform &&
      item.dir === "ltr"
    ) {
      const gap = item.transform[4] - previous.transform[4] - previous.width;
      if (gap > Math.max(1, item.height * 0.15) && !/\s$/.test(output))
        output += " ";
    }
    output += item.str + (item.hasEOL ? "\n" : "");
    previous = item;
  }
  return output.trim();
}
async function extractPage(page, pdf, api, language, signal, live) {
  const { items } = await page.getTextContent();
  const local = pageText(items);
  if (!needsRecognition(local, true)) return local;
  const ops = await page.getOperatorList();
  const minPixels = local ? 60000 : 0;
  const image = ops.fnArray.some((op, i) => {
    const args = ops.argsArray[i];
    if (op === pdf.OPS.paintImageXObject) return args[1] * args[2] > minPixels;
    return (
      op === pdf.OPS.paintInlineImageXObject &&
      args[0]?.width * args[0]?.height > minPixels
    );
  });
  if (!needsRecognition(local, image)) return local;
  if (!local && !image && !ops.fnArray.includes(pdf.OPS.constructPath))
    return "";
  if (!live) throw Error(t("Text recognition unavailable. Try again later."));
  signal.throwIfAborted();
  try {
    return await scanPage(page, api, language, signal);
  } catch (e) {
    if (signal.aborted) throw e;
    throw Error(t("Text recognition unavailable. Try again later."));
  }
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
    const range = await selectPages(dialog, doc.numPages);
    if (!range) return;
    const { first, last } = range;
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
        const part = await extractPage(
          page,
          pdf,
          api,
          sourceLang,
          controller.signal,
          live,
        );
        if (part.trim()) text += part.trim() + "\n\n";
        if (text.length > 300002) throw Error(t("Choose a smaller file."));
        dialog.querySelector("progress").value++;
      } finally {
        page.cleanup();
      }
    }
    if (!text.trim())
      throw Error(t("Use a clearer photo or paste the passage."));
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
