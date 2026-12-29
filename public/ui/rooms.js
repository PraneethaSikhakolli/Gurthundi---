import { validGoal } from "../domain/contracts.js";
import { recordAnswer, cancelRecording } from "./recorder.js";
import { request } from "./client.js";
import { owlArt } from "./buddy.js";
import { t } from "../js/i18n.js";
import { db } from "../storage/library.js";
import { date } from "../js/core.js";

export function setupRooms(notify, voice) {
  const key = "gurthundi.room";
  const panel = document.createElement("dialog");
  panel.className = "roomPanel";
  const strip = document.createElement("button");
  strip.className = "roomOpen roomStrip";
  strip.hidden = true;
  document.querySelector("header").after(strip);
  document.body.append(panel);
  let until = 0,
    roundClock,
    draft = "";
  function secondsLeft() {
    return Math.max(0, Math.ceil((until - Date.now()) / 1000));
  }
  function countdown() {
    const left = secondsLeft();
    if (!left) {
      clearInterval(roundClock);
      const form = panel.querySelector(".round");
      if (form) {
        cancelRecording();
        form.remove();
      }
      if (session) sync();
      return;
    }
    strip.textContent = t("Group recall") + " · " + left;
    const clock = panel.querySelector("time");
    if (clock) clock.textContent = String(left);
  }
  panel.addEventListener("close", () => {
    if (panel.querySelector(".round")) {
      draft = panel.querySelector(".round textarea").value;
      cancelRecording();
      panel.querySelector(".round").remove();
      sync();
    }
  });
  let session,
    members = [],
    busy = false,
    message = "",
    timer;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (
      typeof saved?.code === "string" &&
      /^[A-F0-9]{12}$/.test(saved.code) &&
      typeof saved.token === "string" &&
      /^[a-f0-9]{64}$/.test(saved.token)
    )
      session = { code: saved.code, token: saved.token };
  } catch {
    session = null;
  }

  function save(next) {
    if (!next) {
      draft = "";
      until = 0;
      clearInterval(roundClock);
    }
    session = next;
    try {
      if (next) sessionStorage.setItem(key, JSON.stringify(next));
      else sessionStorage.removeItem(key);
    } catch {
      notify(t("Cannot save changes. Check browser storage, then reload."));
    }
  }
  function show() {
    strip.hidden = !session;
    strip.textContent =
      t("Study with friends") +
      " · " +
      members.length +
      "  " +
      (message ? "!" : "→");
    if (!panel.open) return;
    panel.innerHTML = `<div class="focusHead"><h2>${t("Study with friends")}</h2>
      <button class="secondary" data-room="close">${t("Back")}</button></div>
      <small>${t("Share your nickname and goal progress for 24 hours.")}</small>
      <p role="status"></p>`;
    panel.querySelector("p").textContent = message;
    if (!session) {
      panel.insertAdjacentHTML(
        "beforeend",
        `<form class="roomForm">
        <label>${t("Nickname")}<input name="nickname" required maxlength="24" autocomplete="off"></label>
        <button class="primary" value="create" type="submit">${t("Create room")}</button>
        <label>${t("Room code")}<input name="code" maxlength="12" autocomplete="off"></label>
        <button class="secondary" value="join" type="submit">${t("Join room")}</button></form>`,
      );
      panel.querySelector("form").onsubmit = (e) => {
        e.preventDefault();
        const fields = e.currentTarget.elements;
        send(e.submitter?.value || "create", {
          name: fields.nickname.value.trim(),
          code: fields.code.value.trim().toUpperCase(),
        });
      };
      return;
    }
    panel.insertAdjacentHTML(
      "beforeend",
      `<div class="invite">${t("Room code")} <code></code>
      <button class="secondary" data-room="copy">${t("Copy code")}</button></div><div class="friends"></div>
      <button class="secondary" data-room="leave">${t("Leave room")}</button>`,
    );
    panel.querySelector("code").textContent = session.code;
    for (const member of members) {
      const row = document.createElement("div");
      row.className = "friend";
      row.innerHTML =
        owlArt +
        `<div><b></b><small>${Math.floor(member.seconds / 60)}:${String(member.seconds % 60).padStart(2, "0")} / ${member.goal} ${t("min")} · 👏 ${member.cheers}</small>
      <progress max="${member.goal * 60}" value="${member.seconds}"></progress></div>`;
      row.querySelector("b").textContent = member.name;
      if (!member.self)
        row.insertAdjacentHTML(
          "beforeend",
          `<button class="secondary" data-room="cheer" data-id="${member.id}" ${member.cheered ? "disabled" : ""}>${member.cheered ? "👏 ✓" : t("Cheer")}</button>`,
        );
      if (member.note) {
        const note = document.createElement("p");
        note.textContent = member.note;
        row.append(note);
      }
      panel.querySelector(".friends").append(row);
    }
    if (secondsLeft() && !members.find((m) => m.self)?.note) {
      panel.insertAdjacentHTML(
        "beforeend",
        `<section class="round"><b>${t("Group recall")} · <time>${secondsLeft()}</time></b>
        <textarea maxlength="240" placeholder="${t("One takeaway")}" aria-label="${t("One takeaway")}"></textarea>
        <small>${t("Shared with the room")}</small><small data-mic-status></small><div class="actions"><button class="secondary" id="roundMic">${t("Speak answer")}</button>
        <button class="primary" data-room="takeaway">${t("Share")}</button></div></section>`,
      );
      const input = panel.querySelector("textarea");
      input.value = draft;
      input.oninput = () => {
        draft = input.value;
      };
      panel.querySelector("#roundMic").onclick = async (e) => {
        try {
          await recordAnswer(e.currentTarget, {
            ...voice(),
            root: panel,
            notify,
          });
        } catch (error) {
          panel.querySelector("[role=status]").textContent = error.message;
        }
      };
    }
  }

  async function send(op, extra = {}) {
    if (busy) {
      if (op !== "sync") panel.querySelector("p").textContent = t("Loading…");
      return;
    }
    busy = true;
    panel
      .querySelectorAll(
        "[data-room=leave],[data-room=cheer]:not(:disabled),button[type=submit]",
      )
      .forEach((button) => (button.disabled = true));
    clearTimeout(timer);
    const goal = validGoal(+localStorage.readGoal)
      ? +localStorage.readGoal
      : 5;
    const seconds = Math.min(
      goal * 60,
      Math.floor((db.data.log[date()]?.ms || 0) / 1000),
    );
    const prior = members.find((m) => m.self)?.cheers;
    const status = panel.querySelector('[role="status"]');
    if (status && op !== "sync") status.textContent = t("Loading…");
    try {
      const data = await request(
        "room",
        { op, ...session, ...extra, goal, seconds },
        AbortSignal.timeout(15000),
      );
      if (op === "leave") save(null);
      else if (data.token) save({ code: data.code, token: data.token });
      const received = data.members.filter(
        (m) =>
          m.cheers >
          (members.find((old) => old.id === m.id)?.cheers ?? m.cheers),
      );
      if (data.until !== until) {
        until = data.until || 0;
        clearInterval(roundClock);
        draft = "";
        if (secondsLeft()) {
          roundClock = setInterval(countdown, 1000);
          notify(t("Group recall") + " · " + t("One takeaway"));
        }
      }
      members = data.members;
      message = "";
      if (prior !== undefined && members.find((m) => m.self)?.cheers > prior)
        notify("👏 " + t("Study with friends"));
      const focus = panel.querySelector(":focus")?.dataset;
      show();
      for (const person of received) {
        const row = panel.querySelectorAll(".friend")[members.indexOf(person)];
        const buddy = person.self ? document.querySelector(".bookOwl") : null;
        for (const node of [panel.open ? row : null, buddy].filter(Boolean)) {
          const spark = document.createElement("span");
          spark.className = "clap";
          spark.textContent = "👏";
          node.append(spark);
          setTimeout(() => spark.remove(), 1100);
        }
      }
      if (focus?.room)
        panel
          .querySelector(
            focus.id
              ? '[data-id="' + focus.id + '"]'
              : '[data-room="' + focus.room + '"]',
          )
          ?.focus({ preventScroll: true });
    } catch (error) {
      message = t(
        error.code === "ROOM_EXPIRED"
          ? "Check the code or start a new room."
          : error.code === "ROOM_FULL"
            ? "Room full"
            : error.code === "INVALID_INPUT"
              ? "Check nickname and room code."
              : "Room unavailable. Try again.",
      );
      if (session && error.code === "ROOM_EXPIRED") {
        save(null);
        members = [];
        notify(message);
        show();
      } else if (session) show();
      else if (status) status.textContent = message;
    } finally {
      panel
        .querySelectorAll("button[type=submit]")
        .forEach((button) => (button.disabled = false));
      busy = false;
      if (session) timer = setTimeout(sync, secondsLeft() ? 5000 : 15000);
    }
  }
  function sync() {
    if (panel.open && panel.querySelector(".round") && secondsLeft()) return;
    if (session && !document.hidden) send("sync");
  }
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".roomOpen")) return;
    voice().stop();
    panel.showModal();
    show();
    if (busy) panel.querySelector("p").textContent = t("Loading…");
    if (!members.length) sync();
  });
  panel.onclick = async (e) => {
    const action = e.target.closest("[data-room]")?.dataset;
    if (!action) return;
    if (panel.querySelector(".round")) {
      draft = panel.querySelector(".round textarea").value.slice(0, 240);
      cancelRecording();
      if (action.room === "takeaway" && draft.trim())
        send("takeaway", { note: draft });
    }
    if (action.room === "close") panel.close();
    if (action.room === "leave") send("leave");
    if (action.room === "cheer") send("cheer", { target: action.id });
    if (action.room === "copy") {
      try {
        await navigator.clipboard.writeText(session.code);
        panel.querySelector("p").textContent = "✓ " + t("Copy code");
      } catch {
        window.getSelection().selectAllChildren(panel.querySelector("code"));
      }
    }
  };
  if (session) {
    show();
    sync();
  }
}
