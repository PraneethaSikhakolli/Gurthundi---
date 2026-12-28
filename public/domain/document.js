// Interpret only known document markup. Never mount extracted HTML in the DOM.
const arrows = {
  Downarrow: "⇓",
  Uparrow: "⇑",
  downarrow: "↓",
  uparrow: "↑",
  Rightarrow: "⇒",
  Leftarrow: "⇐",
  rightarrow: "→",
  leftarrow: "←",
};
const entities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function inline(text) {
  return text
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(
      /<(su[bp])>([^<\n]+)<\/\1>/gi,
      (_, tag, value) =>
        (tag.toLowerCase() === "sup" ? "^" : "_") +
        (value.length === 1 ? value : "{" + value + "}"),
    )
    .replace(/<\/?(?:strong|em|b|i|u)>/gi, "")
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, key) => entities[key])
    .replace(/\$((?:\\[a-zA-Z]+)+)\$/g, (raw, body) => {
      const names = body.slice(1).split("\\");
      return names.every((name) => Object.hasOwn(arrows, name))
        ? names.map((name) => arrows[name]).join("")
        : raw;
    });
}

// Keep empty columns, including those occupied by a merged cell from a prior row.
function table(block) {
  // Keep a damaged or nested table verbatim rather than silently losing cells.
  if (
    (block.match(/<table\b/gi) || []).length !== 1 ||
    (block.match(/<tr\b/gi) || []).length !==
      (block.match(/<\/tr\s*>/gi) || []).length ||
    (block.match(/<t[dh]\b/gi) || []).length !==
      (block.match(/<\/t[dh]\s*>/gi) || []).length
  )
    return block;
  const rows = [];
  const spans = [];
  for (const [, row] of block.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)) {
    const cells = [];
    const skip = () => {
      while (spans[cells.length] > 0) {
        spans[cells.length]--;
        cells.push("");
      }
    };
    for (const [, attrs, body] of row.matchAll(
      /<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]\s*>/gi,
    )) {
      skip();
      const width =
        Number(attrs.match(/\bcolspan\s*=\s*["']?(\d+)/i)?.[1]) || 1;
      const height =
        Number(attrs.match(/\browspan\s*=\s*["']?(\d+)/i)?.[1]) || 1;
      if (cells.length + width > 128 || height > 1000) return block;
      const value = inline(body)
        .trim()
        .split(/\n+/)
        .map((s) => s.trim())
        .join(" / ")
        .replaceAll("|", "\\|");
      for (let i = 0; i < width; i++) {
        spans[cells.length] = height - 1;
        cells.push(i ? "" : value);
      }
    }
    skip();
    if (!cells.length) return block;
    rows.push("| " + cells.join(" | ") + " |");
  }
  if (!rows.length) return block;
  const caption = block.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i);
  if (caption) rows.unshift(inline(caption[1]).trim());
  return "\n\n" + rows.join("\n") + "\n\n";
}

export function cleanDocument(source) {
  const text = source.replace(/\r\n?/g, "\n");
  // Leave fenced code examples, Markdown tables and complex TeX intact.
  return text
    .split(/(^```[^\n]*\n[\s\S]*?^```[ \t]*$)/gm)
    .map((part, i) => {
      if (i % 2) return part;
      return part
        .split(/(<table\b[^>]*>[\s\S]*?<\/table\s*>)/gi)
        .map((block, index) => (index % 2 ? table(block) : inline(block)))
        .join("")
        .replace(
          /^[ \t]*(?:scanned (?:with|by) (?:OKEN Scanner|CamScanner|Adobe Scan)|sent from CamScanner)[ \t]*$/gim,
          "",
        )
        .replace(/\n{3,}/g, "\n\n");
    })
    .join("")
    .trim();
}

// Alternating prose and table blocks. Keep consecutive rows together in both readers.
export function documentParts(text) {
  const parts = [""];
  for (const line of text.split("\n")) {
    const row =
      /^\|[ \t][^\n]*\|.*\|[ \t]*$/.test(line) ||
      /^\|:?-+:?\|[-:|]+\|$/.test(line);
    if (row !== (parts.length % 2 === 0)) parts.push("");
    parts[parts.length - 1] += line + "\n";
  }
  return parts.map((part) => part.trimEnd());
}
