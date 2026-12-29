import { allBooks,clearBooks } from "../storage/books.js";
import {
  csv,
  importCards,
  removeCard,
  exportBackup,
  parseBackup,
} from "../storage/library.js";
import { getGardenStyle, setGardenStyle } from "../js/reading.js";
import { languages } from "../js/core.js";
import { play } from "./client.js";

export function manage({
  db,
  api,
  speed,
  esc,
  notify,
  modal,
  openDialog,
  refresh,
}) {
  const root = document.querySelector(".reader");
  const title = root.querySelector("h2");
  const head = document.createElement("div");
  head.className = "libraryHead";
  title.replaceWith(head);
  head.append(title);
  head.insertAdjacentHTML(
    "beforeend",
    '<div class="deckTools"><button id="backupAll">Backup all</button><button id="restoreAll">Restore backup</button><input id="restoreAllInput" type="file" accept=".json,application/json" hidden><button id="clearShelf">Clear Library</button></div>',
  );
  head.querySelector("#backupAll").onclick = () => {
    const link = document.createElement("a");
    const json = exportBackup(db.data, { gardenStyle: getGardenStyle(), readGoal: Number(localStorage.readGoal) || 5 });
    link.href = URL.createObjectURL(
      new Blob([json], { type: "application/json" }),
    );
    link.download = "gurthundi-backup.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    notify("Full backup downloaded (readings, cards, streaks & badges).");
  };
  const restoreInput = head.querySelector("#restoreAllInput");
  head.querySelector("#restoreAll").onclick = () => restoreInput.click();
  restoreInput.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 15000000) throw Error("Choose a backup under 15 MB.");
      const restored = parseBackup(await file.text());
      db.patch({
        reads: restored.reads,
        cards: restored.cards,
        days: restored.days,
        log: restored.log,
        position: restored.position,
      });
      if (restored.readGoal) localStorage.readGoal = String(restored.readGoal);
      if (restored.gardenStyle) setGardenStyle(restored.gardenStyle);
      refresh();
      notify(
        `Restored ${restored.reads.length} readings and ${restored.cards.length} cards.`,
      );
    } catch (err) {
      notify(
        err instanceof SyntaxError
          ? "Invalid backup JSON. Your library is unchanged."
          : err.message,
      );
    } finally {
      e.target.value = "";
    }
  };
  const box = document.createElement("section");
  box.className = "deck";
  root.querySelector(".report").after(box);
  const render = (cards) => {
    box.innerHTML = `<div class="row"><h3>Saved words & concepts · ${cards.length}</h3>
 <div class="deckTools">${cards.length ? '<button data-format="csv">Export CSV</button><button data-format="json">Export JSON</button>' : ""}<button id="restoreDeck">Import JSON</button><input type="file" accept=".json,application/json" hidden></div></div>
 ${cards.length ? "<details><summary>View saved cards</summary>" + cards.map((c, i) => `<article><b>${esc(c.word)}</b> · ${languages[c.lang]}<p>${esc(c.meaning)}</p><small>${esc(c.sentence)}</small><div class="deckTools"><button data-hear="${i}">Pronounce</button><button data-remove="${i}" aria-label="Remove card ${i + 1}">Remove</button></div></article>`).join("") + "</details>" : "<p>Tap a word in Focus Reader to save its meaning and sentence.</p>"}`;
  };
  render(db.data.cards);
  function rerender(cards) {
    const open = box.querySelector("details")?.open;
    render(cards);
    if (open) box.querySelector("details")?.setAttribute("open", "");
  }
  box.onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 6000000) throw Error("Choose a deck under 6 MB.");
      const raw = await file.text();
      if (!box.isConnected) return;
      const before = db.data.cards,
        next = importCards(raw, before);
      db.patch({ cards: next });
      rerender(next);
      notify("Added " + (next.length - before.length) + " cards.");
    } catch (e) {
      notify(
        e instanceof SyntaxError
          ? "Invalid JSON. Your deck is unchanged."
          : e.message,
      );
    } finally {
      e.target.value = "";
    }
  };
  box.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const cards = db.data.cards;
    try {
      if (b.id === "restoreDeck") return box.querySelector("input").click();
      if (b.dataset.format) {
        const format = b.dataset.format,
          link = document.createElement("a");
        const data =
          format === "csv"
            ? csv(cards)
            : JSON.stringify({ version: 1, cards }, null, 2);
        link.href = URL.createObjectURL(
          new Blob([data], {
            type:
              format === "csv" ? "text/csv;charset=utf-8" : "application/json",
          }),
        );
        link.download = "gurthundi-words." + format;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        return;
      }
      if (b.dataset.hear != null) {
        const c = cards[b.dataset.hear];
        return await play(
          c.word,
          /[a-z]/i.test(c.word) ? "en-IN" : c.lang,
          api,
          speed(),
          b,
        );
      }
      const c = cards[b.dataset.remove];
      const changes = removeCard(cards, c.id);
      rerender(changes.cards);
      try {
        db.patch({ cards: changes.cards });
      } catch (error) {
        rerender(cards);
        throw error;
      }
      notify("Card removed.");
      const undo = document.createElement("button");
      undo.textContent = "Undo";
      document.querySelector("#toast").append(undo);
      undo.onclick = () => {
        try {
          db.patch({ cards: changes.undo(db.data.cards) });
          if (box.isConnected) rerender(db.data.cards);
          else refresh();
          notify("Restored.");
        } catch (error) {
          notify(error.message);
        }
      };
    } catch (error) {
      notify(error.message);
    }
  };
  root.querySelector("#clearShelf").onclick = async () => {
    const books=await allBooks().catch(()=>[]);
    openDialog(
      `<h2>Clear Library?</h2><p>Are you sure? This will delete ${db.data.reads.length + books.length} saved articles/books and ${db.data.cards.length} saved words or concepts. All reading progress, streaks and review schedules on this device will reset. Export your words first to keep them.</p><div class="actions"><button data-do="close" class="secondary">Cancel</button><button class="primary" id="confirmClear">Clear Library</button></div><p role="alert"></p>`,
    );
    modal.querySelector("#confirmClear").onclick = async () => {
      try {
        db.clear();
        if(books.length)await clearBooks();
        modal.close();
        refresh();
        notify("Library cleared.");
      } catch (e) {
        modal.querySelector("[role=alert]").textContent = e.message;
      }
    };
  };
}
