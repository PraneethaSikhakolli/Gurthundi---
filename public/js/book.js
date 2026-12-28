import { t } from "./i18n.js";
import { icon } from "./icons.js";
import { definitions, subjects } from "./book-art.js";
import { setAmbientPaused } from "../ui/ambient.js";

const names = Object.keys(subjects);
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let current = 0,
  opened = false,
  paused = localStorage.bookPaused === "true";

export function motionControl() {
  return `<button type="button" class="secondary motionControl" data-do="toggleMotion">${t(paused ? "Play animation" : "Pause animation")}</button>`;
}
export function toggleMotion(button) {
  paused = !paused;
  localStorage.bookPaused = String(paused);
  setAmbientPaused(paused);
  if (paused) {
    document.querySelector(".bookArt .hinge")?.remove();
    document.querySelector(".bookArt .opening")?.classList.remove("opening");
    document
      .querySelectorAll(".bookArt .emerging")
      .forEach((layer) => layer.classList.remove("emerging"));
  }
  document.querySelector(".bookArt")?.classList.toggle("paused", paused);
  document.querySelectorAll('[data-do="toggleMotion"]').forEach((el) => {
    el.textContent = t(paused ? "Play animation" : "Pause animation");
  });
}

function plate() {
  const layers = subjects[names[current]]();
  return `<g class="plate">${layers.map((art, i) => `<g class="plane" style="--layer:${i}">${art}</g>`).join("")}</g>`;
}

// The sheet pivots about the spine, with separate faces for the curl and the gutter shadow.
const paper = `<span class="hinge"><span class="sheet">
 <svg viewBox="0 0 216 108" preserveAspectRatio="none">
 <defs><linearGradient id="paperShade">
 <stop stop-color="#bf9862"/><stop offset=".07" stop-color="#f6dfaf"/>
 <stop offset=".34" stop-color="#fff8df"/><stop offset=".78" stop-color="#fff3d3"/>
 <stop offset="1" stop-color="#d4b47c"/></linearGradient></defs>
 <path d="M0 11Q97 -4 194 10Q197 55 215 99Q96 84 0 108Z" fill="url(#paperShade)" stroke="#b3925c"/>
 <path d="M17 20Q87 10 179 18L194 88Q86 77 17 94Z" stroke="#b3925c" fill="none" opacity=".44"/>
 <path d="M25 29Q98 21 167 27M25 36Q98 28 171 34M25 43Q98 35 172 41M25 50Q98 42 148 47M25 65Q98 57 174 64M25 72Q98 64 175 71M25 79Q98 71 113 77" fill="none" stroke="#966e36" stroke-width="2" opacity=".27"/>
 </svg>
 </span></span>`;

export function mountBook(root) {
  root.classList.toggle("paused", paused);
  root.innerHTML = `<div class="spreadBook">
 <span class="bookFloat" aria-hidden="true">
 <svg viewBox="0 0 510 212">
 <defs>
 ${definitions}
 <clipPath id="abovePages"><path d="M0 0H510V142H475L453 121Q305 110 250 151Q191 107 45 121L28 142H0Z"/></clipPath>
 <clipPath id="pages"><path d="M0 142H28L45 121Q191 107 250 151Q305 110 453 121L475 142H510V212H320V192H277V212H0Z"/></clipPath>
 <clipPath id="tail"><path d="M277 191H320V212H277Z"/></clipPath>
 <image id="bookPrint" href="/assets/book.jpg" width="510" height="212"/>
 <clipPath id="leftSide"><rect width="250" height="212"/></clipPath>
 <clipPath id="rightSide"><rect x="250" width="260" height="212"/></clipPath>
 <g id="printedPages" clip-path="url(#pages)"><use href="#bookPrint"/></g>
 </defs>
 <g>
 <g clip-path="url(#rightSide)"><use href="#printedPages"/></g>
 <g class="leftLeaf"><g clip-path="url(#leftSide)"><use href="#printedPages"/></g>
 <g class="binding">
 <path fill="#164f45" stroke="#113e37" stroke-width="3" d="M250 149Q177 111 48 122L21 179Q145 170 250 198Z"/>
 <path fill="none" stroke="#e3be79" stroke-width="1.5" d="M241 152Q168 120 54 128L35 172Q143 166 241 191Z"/>
 <use href="#branch" transform="translate(110 149) scale(1.35)"/>
 </g></g></g>
 <g class="bookmarkTail"><use href="#bookPrint" clip-path="url(#tail)"/></g>
 <g class="gallery" clip-path="url(#abovePages)"><path fill="white" d="M0 0H510V160H0z"/>${plate()}</g></svg>
 </span></div>
 <span class="bookSparks" aria-hidden="true">
   <i style="--x:26%;--s:6px;--d:4.4s;--delay:0s;--drift:-14px"></i>
   <i style="--x:38%;--s:4px;--d:5.1s;--delay:1.1s;--drift:10px"></i>
   <i style="--x:51%;--s:7px;--d:4.2s;--delay:0.5s;--drift:6px"></i>
   <i style="--x:62%;--s:5px;--d:5.4s;--delay:1.8s;--drift:-10px"></i>
   <i style="--x:74%;--s:6px;--d:4.7s;--delay:2.3s;--drift:15px"></i>
   <i style="--x:45%;--s:4px;--d:6.0s;--delay:2.9s;--drift:-8px"></i>
 </span>
 <div class="bookNav"><button class="previous" aria-label="${t("Back")}">${icon("back")}</button>
 <b aria-live="polite">${t(names[current])}</b>
 <button class="forward" aria-label="${t("Next")}">${icon("right")}</button></div>`;
  const spread = root.querySelector(".spreadBook");
  const gallery = root.querySelector(".gallery");
  if (!opened && !paused && !reduced.matches) {
    root.closest(".hero").classList.add("entering");
    spread.classList.add("opening");
    spread.onanimationend = spread.onanimationcancel = (event) => {
      if (event.animationName === "unfold") spread.classList.remove("opening");
    };
  }
  opened = true;
  function turn(delta) {
    current = (current + delta + names.length) % names.length;
    const label = root.querySelector(".bookNav b");
    label.getAnimations().forEach((a) => a.cancel());
    const name = t(names[current]);
    if (paused || reduced.matches) label.textContent = name;
    else {
      const fade = label.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 235,
      });
      fade.onfinish = () => {
        label.textContent = name;
        label.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 330 });
      };
    }
    const old = gallery.lastElementChild;
    old.insertAdjacentHTML("afterend", plate());
    const next = gallery.lastElementChild;
    if (paused || reduced.matches) {
      gallery.querySelectorAll(".plate").forEach((p) => {
        if (p !== next) p.remove();
      });
      return;
    }
    spread.classList.remove("opening");
    const book = spread.querySelector(".bookFloat");
    if (!book.querySelector(".hinge")) {
      book.insertAdjacentHTML("beforeend", paper);
      const hinge = book.lastElementChild;
      hinge.classList.toggle("reverse", delta < 0);
      hinge.onanimationend = hinge.onanimationcancel = () => hinge.remove();
    }
    const ease = "cubic-bezier(0.45, 0, 0.55, 1)";
    // Fade the outgoing plate cleanly before the incoming plate settles to avoid ghosting.
    gallery.querySelectorAll(".plate").forEach((p) => {
      if (p !== old && p !== next) p.remove();
    });
    const exit = old.animate(
      [
        { opacity: 1, transform: "translateX(0px)" },
        { opacity: 0, transform: `translateX(${-delta * 14}px)` },
      ],
      { duration: 300, easing: ease, fill: "forwards" },
    );
    exit.onfinish = () => old.remove();
    next.animate(
      [
        { opacity: 0, transform: `translateX(${delta * 20}px)` },
        { opacity: 1, transform: "translateX(0px)" },
      ],
      { duration: 640, delay: 110, easing: ease, fill: "backwards" },
    );
    next.style.setProperty("--drift", delta * 3 + "px");
    next.classList.add("emerging");
  }
  spread.onpointerenter = (event) => {
    if (
      event.pointerType === "mouse" &&
      !paused &&
      !reduced.matches &&
      !spread.matches(".opening") &&
      !spread.querySelector(".hinge")
    )
      turn(1);
  };
  root.querySelector(".previous").onclick = () => turn(-1);
  root.querySelector(".forward").onclick = () => turn(1);
}
