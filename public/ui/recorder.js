import { wav, speechClips, appendSpeech } from "../js/audio.js";
import { icon } from "../js/icons.js";
import { t } from "../js/i18n.js";
let recording;
export function cancelRecording() {
  recording?.cancel();
}
export async function recordAnswer(
  b,
  { stop, language, live, api, notify, root = document },
) {
  if (recording) {
    recording.finish();
    return;
  }
  stop();
  const $ = (selector) => root.querySelector(selector);
  const area = $("textarea");
  const info = $("[data-mic-status]") || $("#micStatus");
  const voiceLang = $("#voiceLang")?.value || language;
  const lockAnswer = (disabled) =>
    root
      .querySelectorAll(
        '#gradeWord,#skipWord,#voiceLang,#gap,#explain,[data-do="check"],[data-do="compare"],[data-do="checkStory"],[data-do="passQuestion"]',
      )
      .forEach((el) => (el.disabled = disabled));
  let tick,
    timeout,
    cancelled = false;
  const clearTimers = () => {
    clearTimeout(timeout);
    clearInterval(tick);
  };
  const reset = () => {
    clearTimers();
    if (cancelled || !area.isConnected) return;
    recording = null;
    const listenButton = $('[data-do="listen"]');
    if (listenButton) listenButton.disabled = false;
    b.innerHTML =
      icon("mic") + (area.value.trim() ? t("Add speech") : t("Speak answer"));
    info.textContent = area.value.trim()
      ? t("Check the transcript or add more before grading.")
      : t("No speech detected. Try again or type.");
    lockAnswer(false);
  };
  if (!live) {
    notify(
      "Offline practice uses browser dictation. Type instead to keep your answer local.",
    );
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech)
      throw Error(
        t("Browser dictation unavailable. Type an answer or connect Sarvam."),
      );
    const rec = new Speech();
    rec.lang = voiceLang;
    rec.continuous = true;
    rec.onresult = (e) => {
      if (cancelled || !area.isConnected) return;
      for (let i = e.resultIndex; i < e.results.length; i++)
        if (e.results[i].isFinal)
          area.value = appendSpeech(area.value, e.results[i][0].transcript);
    };
    rec.onend = reset;
    rec.onerror = (e) => {
      if (e.error !== "aborted")
        notify(
          t(
            "Dictation unavailable. Check microphone access or type your answer.",
          ),
        );
    };
    rec.start();
    recording = {
      cancel: () => {
        cancelled = true;
        recording = null;
        clearTimers();
        rec.abort();
      },
      finish: () => rec.stop(),
    };
  } else {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    let endWave;
    const close = () => {
      endWave?.();
      stream.getTracks().forEach((t) => t.stop());
    };
    if (!area.isConnected) {
      close();
      return;
    }
    const chunks = [];
    let rec;
    try {
      rec = new MediaRecorder(stream);
    } catch (error) {
      close();
      throw error;
    }
    rec.ondataavailable = (e) => chunks.push(e.data);

    rec.onstop = async () => {
      close();
      clearTimers();
      if (cancelled || !area.isConnected) return;
      b.disabled = true;
      b.textContent = t("Transcribing…");
      try {
        const ctx = new OfflineAudioContext(1, 16000, 16000);
        const decoded = await ctx.decodeAudioData(
          await new Blob(chunks).arrayBuffer(),
        );
        const clips = [...speechClips(decoded.getChannelData(0))];
        for (const [i, clip] of clips.entries()) {
          if (cancelled || !area.isConnected) return;
          info.textContent =
            t("Transcribing part") + " " + (i + 1) + "/" + clips.length;
          const result = await api("voice", {
            audio: wav(clip),
            lang: voiceLang,
            mode: $("#voiceLang") ? "codemix" : "transcribe",
          });
          area.value = appendSpeech(area.value, result.text);
        }
      } catch (e) {
        notify(e.message);
      } finally {
        b.disabled = false;
        if (area.isConnected) reset();
      }
    };
    try {
      rec.start();
    } catch (error) {
      close();
      throw error;
    }
    endWave = meter(stream, b);
    recording = {
      cancel: () => {
        cancelled = true;
        recording = null;
        clearTimers();
        close();
        if (rec.state === "recording") rec.stop();
      },
      finish: () => {
        if (rec.state === "recording") rec.stop();
      },
    };
  }
  const began = Date.now();
  info.textContent = t("Recording") + " · 90 " + t("seconds left");
  tick = setInterval(() => {
    info.textContent =
      t("Recording") +
      " · " +
      Math.max(0, 90 - Math.floor((Date.now() - began) / 1000)) +
      " " +
      t("seconds left");
  }, 1000);
  timeout = setTimeout(() => recording?.finish(), 90000);
  const listenButton = $('[data-do="listen"]');
  if (listenButton) listenButton.disabled = true;
  lockAnswer(true);
  b.innerHTML = icon("stop") + t("Stop recording");
}

// Only sample a microphone stream already opened by the recorder.
function meter(stream, button) {
  if (
    !window.AudioContext ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  let context;
  try {
    context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 256;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Uint8Array(analyser.frequencyBinCount);
    const wave = document.createElement("span");
    wave.className = "micWave";
    wave.setAttribute("aria-hidden", "true");
    wave.innerHTML = "<i></i>".repeat(10);
    button.after(wave);
    let frame;
    function draw() {
      analyser.getByteFrequencyData(samples);
      [...wave.children].forEach(
        (bar, i) =>
          (bar.style.transform =
            "scaleY(" + (0.12 + samples[1 + i * 2] / 300) + ")"),
      );
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => {
      cancelAnimationFrame(frame);
      wave.remove();
      context.close().catch(() => {});
    };
  } catch {
    context?.close().catch(() => {});
  }
}
