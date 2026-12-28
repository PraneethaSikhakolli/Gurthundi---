import { t } from "../js/i18n.js";

export const owlArt = `<svg viewBox="0 0 72 68" aria-hidden="true">
    <path fill="#266550" d="M7 5Q20 15 36 9Q52 15 65 5L62 29Q70 62 36 62T10 29Z"/>
    <path fill="#ffedca" d="M36 22C8 -3 0 49 36 48C72 49 64 -3 36 22"/>
    <path fill="#ed8a3d" d="M31 32H41L36 39Z"/>
    <g fill="#12382d" class="pupils"><circle cx="23" cy="30" r="5"/><circle cx="49" cy="30" r="5"/></g>
    <path class="lids" fill="none" stroke="#12382d" stroke-width="3" d="M16 29q7 8 14 0m12 0q7 8 14 0"/>
    <path stroke="#175240" stroke-width="2" fill="#fff9e7" d="M36 65Q23 56 5 57V39Q23 38 36 47Q49 38 67 39V57Q49 56 36 65V47"/>
    <path stroke="#cf9460" stroke-width="2" d="M12 46l17 4m14 0 17-4"/>
  </svg>`;

export function mountBuddy(meter) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "bookOwl";
  button.setAttribute("aria-label", t("Reading buddy"));
  button.setAttribute("data-hint", t("Reading buddy"));
  button.innerHTML = owlArt;
  const bubble = document.createElement("span");
  bubble.className = "owlNote";
  bubble.setAttribute("role", "status");
  meter.after(button, bubble);
  const expand = (open) => button.setAttribute("aria-expanded", String(open));
  expand(localStorage.owlSmall !== "1");
  button.onclick = () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    expand(open);
    localStorage.owlSmall = open ? "0" : "1";
  };
  return (reading, celebrate) => {
    button.classList.toggle("asleep", !reading);
    if (!celebrate) return;
    bubble.innerHTML = `<strong>${t("Daily goal reached!")}</strong>
      <button type="button" data-do="goalRecall">${t("Quick recall")}</button>
      <button type="button">${t("Keep reading")}</button>`;
    const dismiss = () => bubble.replaceChildren();
    bubble.lastElementChild.onclick = dismiss;
    setTimeout(() => {
      if (!bubble.matches(":focus-within, :hover")) dismiss();
    }, 20000);
  };
}
