import { t } from "../js/i18n.js";
import { icon } from "../js/icons.js";
import { appendSpeech, wav } from "../js/audio.js";

let active;
export const cancelNotes = () => active?.cancel();

export function dictationBar() {
  return `<div class="dictation"><button class="secondary" type="button">${icon("mic")}${t("Dictate notes")}</button>
 <small role="status"></small></div>`;
}

export function bindDictation(root, lang, api, stop) {
  const button = root.querySelector(".dictation button");
  if (!button) return;
  const area = root.querySelector("textarea"),
    status = root.querySelector(".dictation small");
  const idle = button.innerHTML;
  status.textContent = t("Audio goes to Sarvam. Stop to finish. Up to 30 min.");
  const controls = [
    ...root.querySelectorAll(
      ".choices,.convert,.writing,[data-do=compare],[data-do=listen]",
    ),
  ];
  const lock = (value) => {
    for (const el of controls) el.inert = value;
  };
  button.onclick = async () => {
    if (active) {
      active.finish();
      return;
    }
    if (area.readOnly) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      status.textContent = t("Check microphone access or type your answer.");
      return;
    }
    stop();
    let context,
      stream,
      node,
      timer,
      timeout,
      stopping = false,
      done = false,
      cancelled = false;
    let degraded = false,
      hasWords = false,
      failed = false,
      waiting = 0,
      chain = Promise.resolve();
    const abort = new AbortController();
    const close = () => {
      clearInterval(timer);
      clearTimeout(timeout);
      stream?.getTracks().forEach((track) => track.stop());
      node?.disconnect();
      if (context && context.state !== "closed")
        context.close().catch(() => {});
    };
    function reset() {
      close();
      window.removeEventListener("pagehide", cancel);
      if (active?.cancel === cancel) active = null;
      lock(false);
      button.disabled = false;
      button.innerHTML = idle;
    }
    function cancel() {
      cancelled = true;
      abort.abort();
      reset();
    }
    function finish() {
      if (stopping || cancelled || done || !node) return;
      stopping = true;
      clearInterval(timer);
      clearTimeout(timeout);
      button.disabled = true;
      button.textContent = t("Transcribing…");
      status.textContent = t("Transcribing…");
      node.port.postMessage("finish");
      timeout = setTimeout(() => {
        failed = true;
        complete();
      }, 2000);
    }
    async function complete() {
      if (done || cancelled) return;
      done = true;
      close();
      await chain;
      if (cancelled) return;
      reset();
      status.textContent = failed
        ? t(
            "Some audio could not be transcribed. Check your text and record the missing part again.",
          )
        : degraded
          ? t("Raw transcript — check the wording.")
          : hasWords
            ? t("Review your notes before studying.")
            : t("No speech detected. Try again or type.");
    }
    function receive({ data }) {
      if (done || cancelled) return;
      if (data === null) {
        complete();
        return;
      }
      waiting++;
      chain = chain
        .then(async () => {
          if (cancelled || failed) return;
          const r = await api(
            "dictate",
            { audio: wav(data), lang },
            AbortSignal.any([abort.signal, AbortSignal.timeout(35000)]),
          );
          if (cancelled || !area.isConnected) return;
          degraded ||= r.degraded;
          if (!r.text) return;
          const focused = document.activeElement === area;
          const start = area.selectionStart,
            end = area.selectionEnd,
            oldLength = area.value.length;
          const next = appendSpeech(area.value, r.text);
          if (area.maxLength > 0 && next.length > area.maxLength)
            throw Error("limit");
          area.value = next;
          if (focused && start < oldLength) area.setSelectionRange(start, end);
          area.dispatchEvent(new Event("input", { bubbles: true }));
          hasWords = true;
        })
        .catch(() => {
          if (!cancelled) {
            failed = true;
            finish();
          }
        })
        .finally(() => waiting--);
      if (waiting >= 4) finish();
    }
    active = { cancel, finish };
    lock(true);
    button.disabled = true;
    window.addEventListener("pagehide", cancel, { once: true });
    try {
      context = new AudioContext({ sampleRate: 16000 });
      await context.resume();
      await context.audioWorklet.addModule("/ui/dictate-worklet.js");
      if (cancelled) return;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      if (cancelled || !area.isConnected) {
        cancel();
        return;
      }
      node = new AudioWorkletNode(context, "study-notes", {
        channelCount: 1,
        channelCountMode: "explicit",
      });
      node.port.onmessage = receive;
      node.onprocessorerror = () => {
        failed = true;
        complete();
      };
      stream.getAudioTracks()[0].onended = finish;
      context.createMediaStreamSource(stream).connect(node);
      node.connect(context.destination);
      button.disabled = false;
      button.innerHTML = icon("stop") + t("Stop recording");
      const began = Date.now();
      const update = () => {
        const seconds = Math.floor((Date.now() - began) / 1000);
        status.textContent =
          t("Recording") +
          " · " +
          Math.floor(seconds / 60) +
          ":" +
          String(seconds % 60).padStart(2, "0") +
          (waiting ? " · " + t("Transcribing…") : "");
      };
      update();
      timer = setInterval(update, 1000);
      timeout = setTimeout(finish, 30 * 60000);
    } catch {
      reset();
      status.textContent = t("Check microphone access or type your answer.");
    }
  };
}
