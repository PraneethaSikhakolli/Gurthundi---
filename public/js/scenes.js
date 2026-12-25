// Art is assembled from trusted shapes. Only escaped scene text enters a caption.
const circle = (x, y, r, c) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const path = (d, fill, stroke = "none", width = 2) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const place = (x, y, art, k = 1) =>
  `<g transform="translate(${x} ${y}) scale(${k})">${art}</g>`;
const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const eyes = (c) =>
  circle(-6, -2, 2, c) + circle(6, -2, 2, c) + path("M-4 4Q0 8 4 4", "none", c);
const ink = "#163e39",
  cream = "#fff8de",
  gold = "#ffc35e",
  green = "#297563";
const red =
  `<ellipse rx="70" ry="42" fill="#a33140" cy="7"/><ellipse rx="70" ry="42" fill="url(#ruby)"/><ellipse rx="47" ry="24" fill="#af3040"/>` +
  path("M-51 -20Q-18 -40 30 -29", "none", "#ffcfab", 4);
const oxy =
  circle(0, 0, 19, "#116783") +
  circle(0, -2, 18, "#78dce4") +
  circle(-8, -12, 4, "#e5ffff") +
  eyes(ink);
const hemo =
  repeat(4, (i) =>
    circle(i % 2 ? 10 : -10, i < 2 ? -9 : 9, 13, i % 2 ? "#ffb445" : "#ffdb78"),
  ) + eyes("#73382c");
const horse = path(
  "M-36 -10Q-20 -19 2 -11L15 -34 19 -44 23 -34 43 -20 39 -14 25 -18 17 3 31 24 22 25 5 9 -12 10 -30 27 -39 26 -27 2Q-33 -9 -44 9L-59 6Q-47 -15 -36 -10Z",
  "#49302e",
);
const tree =
  path("M0 0V-54", "none", ink, 5) +
  path("M-25 -15L0 -70 25 -15Z", green) +
  path("M-19 -34L0 -80 19 -34Z", "#459278");

function biology(i, move) {
  const vessel =
    path(
      "M0 28Q140 0 310 27T640 25V164Q490 128 300 161T0 155Z",
      "#ffd5c4",
      "#e68478",
      6,
    ) + repeat(10, (j) => place(14 + j * 70, 45 + 85 * (j % 2), red, 0.24));
  const germ =
    circle(0, 0, 17, "#638b43") +
    repeat(8, (j) =>
      circle(18 * Math.cos(j * 0.785), 18 * Math.sin(j * 0.785), 4, "#638b43"),
    ) +
    eyes(cream);
  const white =
    circle(0, 0, 48, "#bb9fcf") +
    circle(0, -3, 46, "#fff9f6") +
    path("M-31 1Q-36 -27 -17 -27T-4 -4T9 0T21 -11T27 15Q5 42 -31 1", "#a390ce");
  const lungs =
    path("M0 -62V-26L-28 -1M0 -26L28 -1", "none", "#a74144", 9) +
    [-1, 1]
      .map(
        (d) =>
          `<g transform="scale(${d} 1)">${path("M7 -14Q39 -58 58 29Q61 54 12 39Q4 38 7 -14Z", "#ed776e", "#aa3a43", 3) + path("M10 -15L33 8V22M33 8L46 4", "none", "#ffe1ce", 4)}</g>`,
      )
      .join("");
  const clot = repeat(9, (j) =>
    move(
      circle(0, 0, 10, j % 2 ? "#d89a27" : "#ffcf56") +
        circle(-3, -3, 3, cream),
      [52 + j * 43, 40 + (j % 3) * 24],
      [346 + (j % 5) * 15, 145 + Math.floor(j / 5) * 14],
      j * 0.055,
    ),
  );
  const action = [
    place(95, 94, lungs) +
      move(red, [330, 100], [505, 90]) +
      move(oxy, [138, 58], [438, 67]),
    place(320, 100, red, 1.82) +
      place(343, 97, hemo, 1.3) +
      move(oxy, [89, 47], [296, 87]),
    place(320, 90, red, 1.91) +
      repeat(7, (j) =>
        move(
          hemo,
          [320, 90],
          [239 + (j % 4) * 52 + (j > 3 ? 24 : 0), j < 4 ? 69 : 111],
          j * 0.065,
          0.83,
        ),
      ) +
      place(490, 70, oxy),
    place(155, 103, red) +
      place(149, 79, oxy) +
      move(germ, [487, 84], [397, 88]) +
      move(white, [289, 92], [397, 88], 0.13),
    path("M342 156L371 125 398 150 416 177H328Z", "#bb4655") +
      clot +
      place(145, 91, red) +
      move(oxy, [148, 68], [509, 89], 0.23) +
      repeat(4, (j) =>
        path("M535 " + (59 + j * 18) + "l72 -14", "none", "#c66b59", 10),
      ),
  ];
  return vessel + action[i];
}

function history(i, move) {
  const map =
    path(
      "M78 37L210 14 358 39 553 13V143L358 169 210 145 78 169Z",
      cream,
      "#c69f66",
      2,
    ) + path("M210 14V145M358 39V169", "none", "#dfcb9f");
  const stage =
    path("M0 0H640V180H0Z", "#f9e4b9") +
    path(
      "M0 0H82Q90 94 33 115L54 180H0ZM640 0H558Q550 94 607 115L586 180H640Z",
      "#973f35",
    );
  return [
    circle(464, 57, 38, gold) +
      path("M0 147L124 64 184 114 299 47 467 131 640 85V180H0Z", "#aaba91") +
      repeat(5, (j) => place(45 + j * 77, 172, tree, 0.65 + j * 0.11)) +
      move(
        circle(0, 0, 43, "#f4ead4") +
          circle(-41, 10, 28, "#f4ead4") +
          circle(41, 10, 28, "#f4ead4"),
        [612, 28],
        [464, 56],
      ),
    map +
      path("M149 57Q276 138 388 66", "none", "#b66b49", 3) +
      circle(149, 57, 9, "#cf653c") +
      move(
        '<text font-family="Georgia" font-size="76" fill="#854328">?</text>',
        [460, 5],
        [380, 109],
      ),
    stage +
      move(
        path("M-80 -60H80V60H-80Z", cream, "#d4a761") + horse,
        [130, 90],
        [320, 90],
      ),
    stage +
      repeat(5, (j) =>
        move(
          horse,
          [305, 90],
          [135 + 94 * j, 85 + 23 * (j % 2)],
          j * 0.09,
          0.72,
        ),
      ),
    stage +
      path("M115 93L528 0V180Z", "#fff6d9") +
      circle(115, 93, 18, gold) +
      move(horse, [292, 105], [191, 105], 0, 0.62) +
      move(horse, [325, 103], [421, 104], 0, 1.95) +
      '<text x="280" y="45" font-size="27" font-family="Georgia" fill="#8a422a">135</text>',
  ][i];
}

function packets(i, move) {
  const packet = (n) =>
    path("M-26 -19H26V19H-26Z", ["#ffbc64", "#8ed8c4", "#f79578"][n], ink) +
    `<text x="0" y="8" text-anchor="middle" font-family="Arial" font-weight="bold" font-size="22" fill="${ink}">${n + 1}</text>`;
  const phone =
    path("M-43 -66H43V66H-43Z", cream, ink, 6) +
    path("M-11 -56H11", "none", ink, 4) +
    circle(0, 55, 4, ink);
  const route = path(
    "M58 90H193L322 28H427L562 90 427 152H322L193 90",
    "none",
    "#87b6aa",
    4,
  );
  return [
    place(95, 90, phone) +
      repeat(3, (j) => move(packet(j), [95, 90], [246 + j * 109, 90], j * 0.1)),
    repeat(3, (j) =>
      place(
        154 + j * 160,
        90,
        packet(j) +
          move(
            path("M0 0L-10 -16A12 12 0 1 1 10 -16Z", green) +
              circle(0, -22, 4, cream),
            [0, -71],
            [0, -23],
            j * 0.1,
          ),
      ),
    ),
    route +
      place(
        193,
        90,
        circle(0, 0, 30, ink) +
          path("M-14 0H12M4 -8L12 0 4 8", "none", cream, 4),
      ) +
      move(packet(0), [193, 90], [353, 28]) +
      move(packet(2), [193, 90], [353, 152], 0.14),
    route +
      place(569, 90, phone) +
      move(packet(2), [420, 145], [570, 90]) +
      move(packet(0), [90, 86], [350, 25], 0.35),
    repeat(3, (j) =>
      move(packet(j), [135 + (2 - j) * 126, 46], [222 + j * 76, 121], j * 0.1),
    ) +
      place(546, 90, phone) +
      place(546, 90, path("M-20 0L-6 15 21 -15", "none", green, 7)),
  ][i];
}

export function illustration(item, i, t) {
  const scene = item.scenes[i];
  const text = scene.excerpt;
  const move = (art, a, b, delay = 0, k = 1) => {
    const p = Math.max(0, Math.min(1, ((t ?? 1) - delay) / 0.55));
    const pos = a.map((v, j) => v + (b[j] - v) * p);
    const animate =
      t === undefined &&
      typeof window !== "undefined" &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return `<g transform="translate(${(animate ? a : pos).join(" ")})">${animate ? `<animateTransform attributeName="transform" type="translate" from="${a.join(" ")}" to="${b.join(" ")}" dur="2.2s" begin="${delay * 4}s" fill="freeze"/>` : ""}${place(0, 0, art, k)}</g>`;
  };
  let art, bg;
  if (/blood cell|haemoglobin|platelet/i.test(text)) {
    bg = "#f4a39a";
    art = biology(
      /platelet/i.test(text)
        ? 4
        : /white blood/i.test(text)
          ? 3
          : /nucleus/i.test(text)
            ? 2
            : /bind/i.test(text)
              ? 1
              : 0,
      move,
    );
  } else if (/Rig Veda|Aryan|R1a1/i.test(item.text)) {
    bg = "#fae5bd";
    art = history(
      /135/.test(text)
        ? 4
        : /names/i.test(text)
          ? 3
          : /horse/i.test(text)
            ? 2
            : /marker|migration|Delhi/i.test(text)
              ? 1
              : 0,
      move,
    );
  } else if (
    /packets?|routers?|sequence numbers/i.test(text) ||
    (/packets/i.test(item.text) && /order/i.test(text))
  ) {
    bg = "#dcefe6";
    art = packets(
      /sequence/i.test(text)
        ? 4
        : /order|routes/i.test(text)
          ? 3
          : /router/i.test(text)
            ? 2
            : /address/i.test(text)
              ? 1
              : 0,
      move,
    );
  } else {
    bg = "#e5f0de";
    const caption = scene.heading
      .slice(0, 35)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;");
    art =
      path("M0 150Q240 72 382 139T640 108V180H0Z", "#b4d5b5") +
      move(circle(0, 0, 22, gold), [23, 131], [66 + i * 124, 44]) +
      `<text x="320" y="100" font-family="Georgia" text-anchor="middle" font-size="22" fill="${ink}">${caption}</text>`;
  }
  return `<svg class="panorama" aria-hidden="true" viewBox="0 0 640 180"><defs><linearGradient id="ruby" x2="0" y2="1"><stop stop-color="#ff9a7a"/><stop offset="1" stop-color="#d83f49"/></linearGradient></defs><rect width="640" height="180" fill="${bg}"/>${art}</svg>`;
}
