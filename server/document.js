import { setTimeout as delay } from "node:timers/promises";

// Keep the job ID and all signed result URLs on the server.
export async function parseDocument(data, language, key) {
  const match =
    /^data:(application\/pdf|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      data,
    );
  if (!match || match[2].length > 4_000_000)
    throw Error("Choose a PDF or image up to 3 MB.");
  const bytes = Buffer.from(match[2], "base64"),
    pdf = match[1] === "application/pdf";
  if (
    pdf
      ? !bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))
      : !bytes.subarray(0, 2).equals(Buffer.from([255, 216]))
  )
    throw Error("Invalid document.");
  const form = new FormData();
  form.append(
    "file",
    new Blob([bytes], { type: match[1] }),
    pdf ? "chapter.pdf" : "page.jpg",
  );
  form.append("language", language);
  form.append("output_format", "json");
  const signal = AbortSignal.timeout(110000);
  async function request(path, body) {
    const response = await fetch(
      "https://api.sarvam.ai/doc-ai/v1/job/" + path,
      {
        method: body ? "POST" : "GET",
        body,
        signal,
        headers: { "api-subscription-key": key },
      },
    );
    if (!response.ok)
      throw Error(
        "Document AI could not read this file. Try a smaller excerpt.",
      );
    return response.json();
  }
  const { job_id: id } = await request("parse", form);
  if (!/^[\w-]+$/.test(id || "")) throw Error("Invalid document job.");
  for (;;) {
    const { status } = await request(id + "/status");
    if (status === "completed") break;
    if (["partially_completed", "failed", "rejected"].includes(status))
      throw Error("Some pages could not be read. Try a smaller excerpt.");
    await delay(1800, undefined, { signal });
  }
  const { documents } = await request(id + "/results");
  const pages = documents[0].pages.sort((a, b) => a.page_num - b.page_num);
  const sections = [];
  let part = [];
  for (const page of pages) {
    for (const block of page.blocks.sort(
      (a, b) => a.reading_order - b.reading_order,
    )) {
      const text = block.text?.trim();
      if (
        !text ||
        ["page-header", "page-footer", "page-number"].includes(block.layout_tag)
      )
        continue;
      if (
        ["section-title", "document-title", "title"].includes(
          block.layout_tag,
        ) &&
        part.length
      ) {
        sections.push(part.join("\n"));
        part = [];
      }
      part.push(text);
    }
  }
  if (part.length) sections.push(part.join("\n"));
  return sections.join("\n\n");
}
