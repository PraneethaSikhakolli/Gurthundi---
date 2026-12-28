// Gurthundi Ambient Motion & Micro-Interaction Engine
// Sunlit study dust motes, gentle botanical leaves & faint multilingual script whispers,
// plus cursor-spotlight cards, scroll progress hairline, hero book 3D parallax,
// and celebratory bursts for recalls, saved words, and completed reads.

const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");
const GLYPHS = ["అ", "अ", "அ", "ಕ", "অ", "ગ", "ਪ", "ଓ", "A", "✦", "✧"];
const LEAF_COLORS = ["#5f9d7d", "#8ab88b", "#d99b52", "#c87a4b", "#a7c496"];

let paused = localStorage.bookPaused === "true";
let canvas, ctx, width = 0, height = 0, dpr = 1, raf = 0, lastTime = 0;
let particles = [];
let bursts = [];
let pointer = { x: -999, y: -999, active: false };
let scrollBar;
let mounted = false;

export function isAmbientPaused() {
  return paused || REDUCED.matches;
}

export function setAmbientPaused(next) {
  paused = Boolean(next);
  document.documentElement.classList.toggle("motion-paused", isAmbientPaused());
  if (isAmbientPaused()) {
    cancelAnimationFrame(raf);
    raf = 0;
    if (ctx) ctx.clearRect(0, 0, width, height);
    bursts = [];
  } else {
    resize();
    startLoop();
  }
}

function makeAmbientParticle(randomY = true) {
  const roll = Math.random();
  const kind = roll < 0.56 ? "mote" : roll < 0.8 ? "leaf" : "glyph";
  return {
    kind,
    x: Math.random() * (width || innerWidth),
    y: randomY ? Math.random() * (height || innerHeight) : -24 - Math.random() * 60,
    vx: (Math.random() - 0.5) * (kind === "mote" ? 10 : 18),
    vy: kind === "mote" ? 6 + Math.random() * 14 : kind === "leaf" ? 14 + Math.random() * 18 : 8 + Math.random() * 12,
    size: kind === "mote" ? 1.4 + Math.random() * 2.4 : kind === "leaf" ? 5 + Math.random() * 5 : 11 + Math.random() * 6,
    phase: Math.random() * Math.PI * 2,
    sway: 8 + Math.random() * 18,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.9,
    alpha: kind === "mote" ? 0.16 + Math.random() * 0.24 : kind === "leaf" ? 0.18 + Math.random() * 0.16 : 0.08 + Math.random() * 0.09,
    color: kind === "mote" ? (Math.random() < 0.72 ? "#d9a441" : "#6ca88a") : LEAF_COLORS[Math.floor(Math.random() * LEAF_COLORS.length)],
    glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
  };
}

function seedParticles() {
  const area = Math.min(1, ((width || innerWidth) * (height || innerHeight)) / (1440 * 900));
  const target = Math.max(18, Math.round(34 * Math.max(0.55, area)));
  while (particles.length < target) particles.push(makeAmbientParticle(true));
  if (particles.length > target) particles.length = target;
}

function resize() {
  if (!canvas) return;
  dpr = Math.min(2, window.devicePixelRatio || 1);
  width = innerWidth;
  height = innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  seedParticles();
}

function drawLeaf(p, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(0, -p.size);
  ctx.quadraticCurveTo(p.size * 0.95, -p.size * 0.1, 0, p.size);
  ctx.quadraticCurveTo(-p.size * 0.95, -p.size * 0.1, 0, -p.size);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,253,245,0.45)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, -p.size * 0.75);
  ctx.lineTo(0, p.size * 0.75);
  ctx.stroke();
  ctx.restore();
}

function drawMote(p, x, y, t) {
  const twinkle = 0.72 + 0.28 * Math.sin(t * 0.0018 + p.phase);
  ctx.save();
  ctx.globalAlpha = p.alpha * twinkle;
  const g = ctx.createRadialGradient(x, y, 0, x, y, p.size * 2.4);
  g.addColorStop(0, p.color);
  g.addColorStop(1, "rgba(217,164,65,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, p.size * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlyph(p, x, y, t) {
  const pulse = 0.75 + 0.25 * Math.sin(t * 0.0011 + p.phase);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 0.0007 + p.phase) * 0.18);
  ctx.globalAlpha = p.alpha * pulse;
  ctx.fillStyle = "#1d5d4d";
  ctx.font = `500 ${p.size}px Georgia, "Noto Sans Telugu", "Noto Sans Devanagari", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(p.glyph, 0, 0);
  ctx.restore();
}

function drawBurst(b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.rot);
  ctx.globalAlpha = Math.max(0, b.life);
  ctx.fillStyle = b.color;
  if (b.kind === "petal") {
    ctx.beginPath();
    ctx.moveTo(0, -b.size);
    ctx.quadraticCurveTo(b.size * 0.9, 0, 0, b.size);
    ctx.quadraticCurveTo(-b.size * 0.9, 0, 0, -b.size);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -b.size);
    ctx.quadraticCurveTo(b.size * 0.2, -b.size * 0.2, b.size, 0);
    ctx.quadraticCurveTo(b.size * 0.2, b.size * 0.2, 0, b.size);
    ctx.quadraticCurveTo(-b.size * 0.2, b.size * 0.2, -b.size, 0);
    ctx.quadraticCurveTo(-b.size * 0.2, -b.size * 0.2, 0, -b.size);
    ctx.fill();
  }
  ctx.restore();
}

function tick(now) {
  if (isAmbientPaused() || document.hidden) {
    raf = 0;
    return;
  }
  const dt = Math.min(0.05, (now - (lastTime || now)) / 1000);
  lastTime = now;
  ctx.clearRect(0, 0, width, height);

  // Subtle ambient warm-paper atmosphere near top-right hero area when on home screen
  const hero = document.querySelector(".hero");
  if (hero && scrollY < 500) {
    const rect = hero.querySelector(".bookArt")?.getBoundingClientRect();
    if (rect) {
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.45;
      const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, rect.width * 0.72);
      halo.addColorStop(0, "rgba(255, 224, 152, 0.19)");
      halo.addColorStop(0.55, "rgba(182, 224, 198, 0.08)");
      halo.addColorStop(1, "rgba(250, 249, 243, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, rect.width * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    p.phase += dt * 0.9;
    p.x += (p.vx + Math.sin(p.phase) * p.sway * 0.35) * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;

    // Gentle cursor breeze — motes and leaves softly drift away from the pointer
    if (pointer.active) {
      const dx = p.x - pointer.x;
      const dy = p.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 130) {
        const push = ((130 - dist) / 130) * 54 * dt;
        p.x += (dx / dist) * push;
        p.y += (dy / dist) * push;
      }
    }

    if (p.y > height + 36 || p.x < -50 || p.x > width + 50) {
      particles[i] = makeAmbientParticle(false);
      continue;
    }

    if (p.kind === "mote") drawMote(p, p.x, p.y, now);
    else if (p.kind === "leaf") drawLeaf(p, p.x, p.y);
    else drawGlyph(p, p.x, p.y, now);
  }

  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.vy += 260 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vx *= 0.985;
    b.rot += b.vrot * dt;
    b.life -= dt * b.decay;
    if (b.life <= 0) {
      bursts.splice(i, 1);
      continue;
    }
    drawBurst(b);
  }

  raf = requestAnimationFrame(tick);
}

function startLoop() {
  if (isAmbientPaused() || document.hidden || raf) return;
  lastTime = performance.now();
  raf = requestAnimationFrame(tick);
}

// Public celebration burst (recall mastered, word saved, session finished!)
export function celebrate(originX, originY, count = 26) {
  if (isAmbientPaused() || !canvas) return;
  const cx = Number.isFinite(originX) ? originX : innerWidth * 0.5;
  const cy = Number.isFinite(originY) ? originY : innerHeight * 0.36;
  const palette = ["#126252", "#47a37e", "#f0b44c", "#e07a3d", "#ffd98a", "#7ec49f"];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
    const speed = 110 + Math.random() * 210;
    bursts.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 95 - Math.random() * 75,
      size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 8,
      life: 1,
      decay: 0.72 + Math.random() * 0.45,
      color: palette[i % palette.length],
      kind: i % 3 === 0 ? "spark" : "petal",
    });
  }
  startLoop();
}

export function celebrateElement(el, count = 22) {
  if (!el) return celebrate(undefined, undefined, count);
  const r = el.getBoundingClientRect();
  celebrate(r.left + r.width / 2, r.top + r.height / 2, count);
}

function updateScrollBar() {
  if (!scrollBar) return;
  const max = document.documentElement.scrollHeight - innerHeight;
  const pct = max > 4 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
  scrollBar.style.transform = `scaleX(${pct})`;
}

export function mountAmbient() {
  if (mounted || typeof document === "undefined") return;
  mounted = true;

  // Ambient floating canvas behind content, pointer-events: none
  canvas = document.createElement("canvas");
  canvas.id = "ambientCanvas";
  canvas.setAttribute("aria-hidden", "true");
  document.body.prepend(canvas);
  ctx = canvas.getContext("2d");

  // Crisp top reading/scroll progress hairline
  scrollBar = document.createElement("div");
  scrollBar.id = "scrollProgress";
  scrollBar.setAttribute("aria-hidden", "true");
  document.body.prepend(scrollBar);

  // Subtle decorative sunlit corner sheen on page background
  const wash = document.createElement("div");
  wash.id = "ambientWash";
  wash.setAttribute("aria-hidden", "true");
  document.body.prepend(wash);

  document.documentElement.classList.toggle("motion-paused", isAmbientPaused());
  resize();
  updateScrollBar();

  addEventListener("resize", () => {
    resize();
    updateScrollBar();
  }, { passive: true });
  addEventListener("scroll", updateScrollBar, { passive: true });

  // Pointer breeze + card spotlight tracking + gentle hero book 3D parallax
  addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = e.pointerType === "mouse";

    if (e.pointerType !== "mouse" || isAmbientPaused()) return;

    const card = e.target.closest?.(".starters button, .storyTile, .sample, .entry, .reviewDeck");
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      card.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    }

    const book = document.querySelector(".hero .spreadBook");
    if (book && !book.matches(".opening")) {
      const r = book.getBoundingClientRect();
      if (e.clientY < r.bottom + 180) {
        const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (innerWidth * 0.45)));
        const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (innerHeight * 0.45)));
        book.style.setProperty("--tilt-y", `${dx * 4.2}deg`);
        book.style.setProperty("--tilt-x", `${-dy * 2.8}deg`);
      }
    }
  }, { passive: true });

  addEventListener("pointerleave", () => {
    pointer.active = false;
    const book = document.querySelector(".hero .spreadBook");
    if (book) {
      book.style.setProperty("--tilt-x", "0deg");
      book.style.setProperty("--tilt-y", "0deg");
    }
  }, { passive: true });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      startLoop();
    }
  });

  REDUCED.addEventListener?.("change", () => {
    document.documentElement.classList.toggle("motion-paused", isAmbientPaused());
    if (isAmbientPaused()) {
      cancelAnimationFrame(raf);
      raf = 0;
      ctx.clearRect(0, 0, width, height);
    } else {
      startLoop();
    }
  });

  // Auto-celebrate subtle delight moments when saving words/ideas or finishing quizzes
  document.addEventListener("click", (e) => {
    const btn = e.target.closest?.("button");
    if (!btn) return;
    if (["saveSense", "saveWord", "remembered", "idea"].includes(btn.id)) {
      celebrateElement(btn, 18);
    }
  });

  // Keep top scroll bar accurate when SPA views swap
  const observer = new MutationObserver(() => requestAnimationFrame(updateScrollBar));
  const main = document.querySelector("main");
  if (main) observer.observe(main, { childList: true });

  startLoop();
}
