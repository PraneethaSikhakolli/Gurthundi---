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

import { needsRecognition, pageText } from "../public/ui/pdf.js";
test("Detect scanned and corrupt pages without uploading selectable headings", () => {
  assert.equal(needsRecognition("Network", false), false);
  assert.equal(needsRecognition("1 Scanned with OKEN Scanner", true), true);
  assert.equal(
    needsRecognition(
      "సమాచారాన్ని వేర్వేరు కంప్యూటర్ల మధ్య పంపడానికి నెట్‌వర్క్ ఉపయోగపడుతుంది",
      true,
    ),
    false,
  );
  assert.equal(needsRecognition("��".repeat(10), false), true);
  assert.equal(
    needsRecognition(
      "A digital page with an illustration and plenty of readable words",
      true,
    ),
    false,
  );
});
test("Avoid splitting font ligatures, preserve separated words and lines", () => {
  const token = (str, x) => ({
    str,
    transform: [1, 0, 0, 1, x, 0],
    width: str.length * 5,
    height: 10,
    dir: "ltr",
  });
  assert.equal(
    pageText([
      token("fi", 0),
      token("rst", 10),
      { ...token("word", 30), hasEOL: true },
      token("line", 0),
    ]),
    "first word\nline",
  );
});
