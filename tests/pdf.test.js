import test from "node:test";
import assert from "node:assert/strict";
import { readPdf, validPages, pdfLimit } from "../public/ui/pdf.js";

test("PDF range respects the document and 20-page selection limit", () => {
  assert.ok(validPages(31, 50, 50));
  for (const pair of [
    [0, 2],
    [1, 21],
    [3, 2],
    [1.5, 4],
    [49, 51],
    [NaN, 5],
  ])
    assert.equal(validPages(...pair, 50), false);
});
test("Reject empty and oversized PDFs before opening a worker", async () => {
  for (const size of [0, pdfLimit + 1])
    await assert.rejects(readPdf({ size }), /50 MB/);
});
