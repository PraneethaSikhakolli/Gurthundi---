import { t } from "../js/i18n.js";
import { saveBook, allBooks, deleteBook } from "../storage/books.js";

function parse(text) {
  const xml = new DOMParser().parseFromString(text, "application/xml");
  if (xml.querySelector("parsererror")) throw Error("Invalid EPUB XML");
  return xml;
}

export async function importBook(file) {
  if (!file.size || file.size > 50 * 1024 * 1024)
    throw Error(t("Choose a smaller file."));
  const { unzipSync } = await import("/pdf/unzip.js");
  let total = 0;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter(f) {
      if (!/\.(?:xml|opf|x?html?)$/i.test(f.name)) return false;
      total += f.originalSize;
      if (total > 25e6 || f.originalSize > 3e6)
        throw Error(t("Choose a smaller file."));
      return true;
    },
  });
  const read = (path) => parse(new TextDecoder().decode(files[path]));
  const path = read("META-INF/container.xml")
    .querySelector("rootfile")
    ?.getAttribute("full-path");
  const opf = read(path);
  const manifest = new Map(
    [...opf.querySelectorAll("manifest item")].map((el) => [
      el.id,
      el.getAttribute("href"),
    ]),
  );
  const chapters = [];
  const seen = new Set();
  for (const ref of opf.querySelectorAll("spine itemref")) {
    const href = manifest.get(ref.getAttribute("idref"));
    if (!href) continue;
    const entry = decodeURIComponent(
      new URL(href, "https://book.invalid/" + path).pathname.slice(1),
    );
    if (!files[entry] || seen.has(entry)) continue;
    seen.add(entry);
    const doc = read(entry);
    const title =
      doc.querySelector("h1,h2")?.textContent.trim() ||
      doc.querySelector("title")?.textContent.trim() ||
      String(chapters.length + 1);
    const body = doc.querySelector("body");
    if (!body) continue;
    body
      .querySelectorAll("script,style,nav,iframe,object")
      .forEach((el) => el.remove());
    body
      .querySelectorAll("p,h1,h2,h3,li,br,tr")
      .forEach((el) => el.after("\n\n"));
    body.querySelectorAll("td,th").forEach((el) => el.after(" | "));
    const text = body.textContent.trim().replace(/\n{3,}/g, "\n\n");
    if (text.length >= 15) chapters.push({ title, text });
  }
  if (!chapters.length) throw Error(t("Try another file."));
  const book = {
    id: crypto.randomUUID(),
    title:
      opf.getElementsByTagNameNS("*", "title")[0]?.textContent || file.name,
    chapters,
    mark: 0,
  };
  await saveBook(book);
  return book;
}

export function chapterShelf(root, book, open, notify) {
  const box = document.createElement("details");
  box.className = "bookShelf";
  box.innerHTML = `<summary></summary><input type="search" placeholder="${t("Search library")}"><div></div><button class="secondary">${t("Remove")}</button>`;
  root.append(box);
  const title = box.querySelector("summary"),
    list = box.querySelector("div"),
    input = box.querySelector("input");
  // A local term index lets students trace repeated concepts and names.
  const map = document.createElement("details");
  map.innerHTML = `<summary>${t("Across chapters")}</summary><small>${t("Tap a term to see its chapters")}</small>`;
  input.after(map);
  map.ontoggle = () => {
    if (!map.open || map.querySelector("button")) return;
    const hits = new Map();
    for (const { text } of book.chapters) {
      const tokens = new Set(
        text.toLowerCase().match(/[\p{L}][\p{L}\p{M}]{3,30}/gu) || [],
      );
      for (const term of tokens) {
        if (!hits.has(term) && hits.size >= 20000) continue;
        hits.set(term, (hits.get(term) || 0) + 1);
      }
    }
    for (const [term, count] of [...hits]
      .filter(
        ([word, n]) =>
          n > 1 &&
          !/^(this|that|with|have|there|they|when|what|their|from|were|then|would|chapter|which|into|also|been|more|some|your|than|only|will|said|about|could)$/.test(
            word,
          ),
      )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)) {
      const chip = document.createElement("button");
      chip.className = "secondary";
      chip.textContent = term + " · " + count;
      chip.onclick = () => {
        input.value = term;
        render();
      };
      map.append(chip);
    }
  };
  const render = () => {
    title.textContent =
      book.title + " · " + (book.mark + 1) + "/" + book.chapters.length;
    list.replaceChildren();
    const query = input.value.trim().toLowerCase();
    book.chapters.forEach(({ title, text }, i) => {
      if (query && !text.toLowerCase().includes(query)) return;
      const row = document.createElement("button");
      row.textContent =
        (book.mark === i ? "🔖 " : "") + (i + 1) + " · " + title;
      row.onclick = async () => {
        try {
          book.mark = i;
          await saveBook(book);
          open(text);
        } catch (e) {
          notify(e.message);
        }
      };
      list.append(row);
    });
  };
  input.oninput = render;
  box.querySelector(":scope > button").onclick = async () => {
    if (!confirm(t("Remove") + " " + book.title + "?")) return;
    try {
      await deleteBook(book.id);
      box.remove();
    } catch (e) {
      notify(e.message);
    }
  };
  render();
  return box;
}

export async function booksInLibrary(root, open, notify) {
  const list = await allBooks();
  for (const book of list) chapterShelf(root, book, open, notify);
  return list.length;
}
