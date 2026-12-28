import test from "node:test";
import assert from "node:assert/strict";
import { cleanDocument, documentParts } from "../public/domain/document.js";
import { chunks } from "../public/domain/study.js";
import { splitSections } from "../public/js/input.js";

test("Keep math, literal comparisons, complex TeX and code examples", () => {
  const notes = String.raw`A < B > C <Assume dedicated link>
λ = c * T · 3 < 5 · $\frac{n}{2}$ · x_i & y
|a|+|b|`;
  assert.equal(cleanDocument(notes), notes);
  assert.deepEqual(documentParts(notes), [notes]);
  const code = ["```html", "<br/>", "```"].join("\n");
  assert.equal(cleanDocument(code), code);
  assert.equal(
    cleanDocument("H<sub>2</sub>O &amp; x<sup>12</sup>"),
    "H_2O & x^{12}",
  );
});

test("Clean only known standalone watermarks and arrow markup", () => {
  assert.equal(
    cleanDocument(
      "నెట్‌వర్క్<br>BW ≤ 12 $\\Downarrow\\Downarrow$\nScanned with OKEN Scanner\nScanned with OKEN Scanner",
    ),
    "నెట్‌వర్క్\nBW ≤ 12 ⇓⇓",
  );
  assert.equal(
    cleanDocument("Scanned with OKEN Scanner is a label"),
    "Scanned with OKEN Scanner is a label",
  );
});

test("Preserve merged cells, header, caption, inline breaks and empty cells", () => {
  const input =
    '<table><caption>Layers</caption><tr><th rowspan="2">OSI</th><th colspan="2">Host</th></tr><tr><td>TCP<br/>UDP</td><td></td></tr></table>';
  const expected = "Layers\n| OSI | Host |  |\n|  | TCP / UDP |  |";
  assert.equal(cleanDocument(input), expected);
  assert.equal(cleanDocument(expected), expected);
  assert.equal(
    cleanDocument("<table>damaged text</table>"),
    "<table>damaged text</table>",
  );
});

test("Keep Markdown rows together for section selection and focus reading", () => {
  const table = "| DW | CW |\n|---|---|\n| 00 | 00000 |\n| 01 | 01011 |";
  const notes = "Intro\n" + table + "\nNext";
  assert.equal(cleanDocument(notes), notes);
  for (const split of [chunks, splitSections])
    assert.deepEqual(split(notes), ["Intro", table, "Next"]);
});

test("Keep malformed tables and cell-local math instead of dropping data", () => {
  const damaged = "<table><tr><td>value</td><td>unfinished</tr></table>";
  assert.equal(cleanDocument(damaged), damaged);
  assert.equal(
    cleanDocument("<table><tr><td>λ</td><td>c * T</td></tr></table>"),
    "| λ | c * T |",
  );
});
