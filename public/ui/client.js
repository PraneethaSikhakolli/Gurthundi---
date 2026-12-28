import { t } from "../js/i18n.js";
import { validResponse } from "../domain/contracts.js";
const recent = [];
export async function request(action, data, signal) {
  const start = performance.now();
  let response, result;
  try {
    response = await fetch("/api/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: signal || AbortSignal.timeout(165000),
    });
    result = await response.json();
    if (!response.ok || !validResponse(action, result))
      throw Object.assign(
        Error(result?.error || "Service unavailable. Retry shortly."),
        { code: result?.code || "UPSTREAM_UNAVAILABLE" },
      );
    return result;
  } catch (e) {
    if ((e.code && typeof e.code === "string") || signal?.aborted) throw e;
    throw Object.assign(
      Error("Connection interrupted. Check your network and retry."),
      { code: "UPSTREAM_UNAVAILABLE" },
    );
  } finally {
    recent.unshift({
      action,
      status: response?.status || "Offline",
      ms: Math.round(performance.now() - start),
      id: result?.requestId,
      metrics: Array.isArray(result?.metrics)
        ? result.metrics.filter(
            (m) => m && Number.isFinite(m.ms) && Number.isInteger(m.status),
          )
        : [],
    });
    recent.length = Math.min(10, recent.length);
  }
}
export function diagnostics(live, esc) {
  return `<h2>API health</h2><p>${live ? "Server key configured. Check recent responses below." : "No server connection or key. Check your network and server configuration."}</p><p class="muted">This tab only · No reading text or recordings in the log.</p>
 ${recent.map((r) => `<div class="trace"><b>${esc(r.action)} · ${r.status} · ${r.ms} ms</b><small>${esc(r.id || "No response")}</small>${r.metrics.map((m) => `<small>${esc(m.model || "Document job")} · ${m.status} · ${m.ms} ms</small>`).join("")}</div>`).join("") || "<p>No API calls yet.</p>"}
 <div class="actions"><button data-do="probe" class="primary">Test live translation</button><button data-do="close">Close</button></div><p role="status"></p>`;
}
let media, controller;
export function silence() {
  controller?.abort();
  media?.pause();
  media = null;
}
export async function play(text, lang, api, speed, button) {
  if (button.dataset.playing) {
    silence();
    return;
  }
  silence();
  const abort = new AbortController();
  controller = abort;
  const label = [...button.childNodes];
  button.dataset.playing = "1";
  button.textContent = t("Cancel");
  const clear = () => {
    button.replaceChildren(...label);
    delete button.dataset.playing;
  };
  abort.signal.addEventListener("abort", clear, { once: true });
  try {
    const r = await api(
      "listen",
      { text, lang },
      AbortSignal.any([abort.signal, AbortSignal.timeout(50000)]),
    );
    if (abort.signal.aborted || !button.isConnected) return;
    const clip = (media = new Audio("data:audio/wav;base64," + r.audio));
    clip.playbackRate = speed;
    button.textContent = t("Stop");
    clip.onended = clear;
    clip.onerror = clear;
    await clip.play();
  } catch (e) {
    clear();
    if (!abort.signal.aborted) throw e;
  }
}
