import {
  call,
  models,
  requireResult,
  AppError,
} from "../providers/sarvam/client.js";
import { setTimeout as delay } from "node:timers/promises";

// Keep the job ID and all signed result URLs on the server.
export async function parseDocument(data, language, key) {
  const match =
    /^data:(application\/pdf|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      data,
    );
  if (!match || match[2].length > 4_000_000)
    throw new AppError(
      "INVALID_INPUT",
      400,
      "Choose a PDF or image up to 3 MB.",
    );
  const bytes = Buffer.from(match[2], "base64"),
    pdf = match[1] === "application/pdf";
  if (
    pdf
      ? !bytes.subarray(0, 5).equals(Buffer.from("%PDF-"))
      : !bytes.subarray(0, 2).equals(Buffer.from([255, 216]))
  )
    throw new AppError("INVALID_INPUT", 400, "Invalid document.");
  const form = new FormData();
  form.append(
    "file",
    new Blob([bytes], { type: match[1] }),
    pdf ? "chapter.pdf" : "page.jpg",
  );
  form.append("language", language);
  form.append("output_format", "json");
  const signal = AbortSignal.timeout(110000);
  form.append("model", models.vision);
  const request = (path, body) =>
    call("doc-ai/v1/job/" + path, body, { signal, token: key, retry: !body });
  const { job_id: id } = await request("parse", form);
  if (!/^[\w-]+$/.test(id || "")) throw Error("Invalid document job.");
  for (;;) {
    const { status } = await request(id + "/status");
    requireResult(typeof status === "string");
    if (status === "completed") break;
    if (["partially_completed", "failed", "rejected"].includes(status))
      throw new AppError(
        "UPSTREAM_UNAVAILABLE",
        502,
        "Some pages could not be read. Try a smaller excerpt.",
      );
    await delay(1800, undefined, { signal });
  }
  const { documents } = await request(id + "/results");
  requireResult(
    Array.isArray(documents?.[0]?.pages) && documents[0].pages.length > 0,
  );
  if (documents[0].pages.length > 50)
    throw new AppError(
      "INVALID_INPUT",
      400,
      "Choose a PDF of 50 pages or fewer.",
    );
  const pages = documents[0].pages.sort((a, b) => a.page_num - b.page_num);
  const sections = [];
  let part = [];
  for (const page of pages) {
    requireResult(
      Number.isInteger(page.page_num) && Array.isArray(page.blocks),
    );
    for (const block of page.blocks.sort(
      (a, b) => a.reading_order - b.reading_order,
    )) {
      requireResult(
        block && (block.text == null || typeof block.text === "string"),
      );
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
