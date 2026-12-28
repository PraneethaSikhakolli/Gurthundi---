import { t } from "../js/i18n.js";

export function shareLink(story) {
  const cards = story.scenes.map(({ heading, body, meaning }) => [
    heading,
    body,
    meaning || "",
  ]);
  const data = JSON.stringify([story.title, cards]);
  return (
    location.origin + location.pathname + "#cards=" + encodeURIComponent(data)
  );
}

export function sharedCards(hash, root, home) {
  let title, cards;
  try {
    if (hash.length > 60000) throw Error();
    [title, cards] = JSON.parse(decodeURIComponent(hash.slice(7)));
    if (
      typeof title !== "string" ||
      !Array.isArray(cards) ||
      cards.length !== 5 ||
      cards.some(
        (c) =>
          !Array.isArray(c) ||
          c.length !== 3 ||
          c.some((s) => typeof s !== "string"),
      )
    )
      throw Error();
  } catch {
    home();
    return;
  }
  let i = 0;
  root.innerHTML = `<section class="reader"><button data-do="home">Gurthundi</button>
    <article class="panel shared"><small></small><h2></h2><h3></h3><p></p><aside class="meaning"></aside>
    <div class="actions"><button class="secondary">${t("Back")}</button><button class="primary">${t("Next")}</button></div></article></section>`;
  const box = root.querySelector(".shared");
  box.querySelector("h2").textContent = title;
  const [back, next] = box.querySelectorAll("button");
  function paint() {
    box.querySelector("small").textContent =
      t("Scene") + " " + (i + 1) + " / 5";
    ["h3", "p", "aside"].forEach(
      (tag, n) => (box.querySelector(tag).textContent = cards[i][n]),
    );
    back.disabled = i === 0;
    next.disabled = i === 4;
  }
  back.onclick = () => {
    i--;
    paint();
  };
  next.onclick = () => {
    i++;
    paint();
  };
  paint();
}
