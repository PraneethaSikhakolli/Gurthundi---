// Use exact boundary events where available. For untimed audio, estimate
// sentence position by the proportion of text played, without another TTS call.
export function readAlong(source, lang, player) {
  const body = document.querySelector(
    ".scene:not([hidden]) p, .reader p.prose",
  );
  if (!body || !source.startsWith(body.textContent)) return;
  const original = body.textContent;
  const lines = Array.from(
    new Intl.Segmenter(lang, { granularity: "sentence" }).segment(original),
    ({ segment, index }) => {
      const node = document.createElement("span");
      node.textContent = segment;
      return { node, index };
    },
  );
  body.replaceChildren(...lines.map((l) => l.node));
  const fact = body.parentElement.querySelector(".meaning");
  const update = (pos) => {
    for (const [i, line] of lines.entries())
      line.node.classList.toggle(
        "spoken",
        pos >= line.index && pos < (lines[i + 1]?.index ?? original.length),
      );
    fact?.classList.toggle("spoken", pos >= original.length);
  };
  const timed = () => {
    if (player.duration)
      update((source.length * player.currentTime) / player.duration);
  };
  const boundary = (e) => update(e.charIndex);
  player.addEventListener("timeupdate", timed);
  player.addEventListener("boundary", boundary);
  update(0);
  return () => {
    player.removeEventListener("timeupdate", timed);
    player.removeEventListener("boundary", boundary);
    body.textContent = original;
    fact?.classList.remove("spoken");
  };
}
