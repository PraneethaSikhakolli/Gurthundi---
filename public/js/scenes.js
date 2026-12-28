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
        [460, 68],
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

// The model can select symbols and short captions, never supply SVG.
const sheet =
  path("M-27 -34H13L27 -20V34H-27Z", cream, ink, 3) +
  path("M13 -34V-20H27M-15 -8H15M-15 4H15M-15 16H4", "none", green, 4);
const lens =
  circle(0, 0, 20, "#d9f6ff99") +
  path("M14 14L34 34", "none", ink, 9) +
  '<circle r="21" fill="none" stroke="#163e39" stroke-width="5"/>';
const symbols = {
  palace:
    path("M-45 32H45M-38 24H38", "none", ink, 6) +
    repeat(4, (i) =>
      place(-30 + i * 20, 0, path("M0 -14V20", "none", "#bc7944", 10)),
    ) +
    path("M-45 -15L0 -42 45 -15Z", gold, ink),
  inscription:
    path("M-33 35V-18Q-28 -46 10 -40L32 -24V35Z", "#dfbd8b", ink, 3) +
    repeat(4, (i) =>
      place(0, -18 + i * 12, path("M-19 0H-9M-2 0H18", "none", "#85462a", 4)),
    ),
  shield:
    path(
      "M-33 -26L0 -39 33 -26Q33 18 0 39Q-33 18 -33 -26Z",
      "#ad543b",
      ink,
      3,
    ) + circle(0, -4, 13, gold),
  peace:
    path("M-31 32L25 -27", "none", ink, 4) +
    repeat(3, (i) =>
      place(
        -20 + i * 15,
        20 - i * 15,
        path("M0 0Q-25 -8 -16 -30Q1 -21 0 0M0 0Q10 22 32 12Q22 -4 0 0", green),
      ),
    ),

  page: sheet,
  tree: place(0, 39, tree),
  sun: circle(0, 0, 30, gold),
  water: path("M0 -39C-95 61 95 61 0 -39", "#4daaca", ink, 3),
  person: circle(0, -16, 19, gold) + path("M-32 32Q0 -21 32 32Z", green),
  data: repeat(3, (i) =>
    place(
      0,
      i * 20 - 21,
      path("M-33 0V16C-33 34 33 34 33 16V0", "#80c6ae", ink, 3) +
        '<ellipse rx="33" ry="10" fill="#d4f2db" stroke="#163e39" stroke-width="3"/>',
    ),
  ),
  answer:
    path("M-40 -30H40V21H-12L-29 35V21H-40Z", green) +
    path("M-16 -5L-5 6 16 -15", "none", cream, 6),
  search: lens,
  idea: circle(0, -9, 27, gold) + path("M-10 21H10M-6 30H6", "none", ink, 6),
  place:
    path("M-40 30L-12 -30 4 -4 16 -22 43 30Z", green) +
    circle(27, -24, 11, gold),
};
function retrievalScene(text, move) {
  const documentStack =
    place(-12, -9, sheet) + place(0, 0, sheet) + place(12, 9, sheet);
  const question =
    circle(0, 0, 28, gold) +
    '<text text-anchor="middle" y="14" font-size="44" fill="#163e39">?</text>';
  const machine =
    path("M-52 -36H52V32H-52Z", cream, ink, 4) +
    place(0, 0, eyes(ink), 2) +
    path("M-24 42H24", "none", ink, 5);
  const flow = path("M130 74H514", "none", "#90b9a7", 3);
  if (/external sources|search|collection|looks? up|databases?/i.test(text)) {
    return (
      flow +
      place(89, 74, symbols.data) +
      repeat(4, (j) => place(206 + j * 70, 74, sheet, 0.85)) +
      move(lens, [195, 59], [365, 87], 0) +
      move(sheet, [415, 74], [527, 74], 0.38, 0.85) +
      move(symbols.answer, [553, 91], [561, 48], 0.45, 0.55)
    );
  }
  if (
    /answer|generat(e|es)\b/i.test(text) &&
    !/augmented generation/i.test(text)
  ) {
    return (
      flow +
      place(88, 74, documentStack) +
      move(sheet, [161, 75], [290, 74], 0, 0.6) +
      place(320, 74, machine) +
      move(symbols.answer, [388, 74], [537, 74], 0.36)
    );
  }
  if (/passages?|context|evidence|relevant/i.test(text)) {
    return (
      flow +
      place(91, 74, documentStack) +
      move(sheet, [155, 74], [446, 74], 0, 0.8) +
      move(question, [270, 74], [385, 74], 0.27, 0.7) +
      place(539, 74, machine)
    );
  }
  if (/asks?|reader/i.test(text))
    return (
      flow +
      place(94, 74, symbols.person) +
      move(question, [145, 74], [425, 74], 0.08) +
      place(539, 74, machine)
    );
  return (
    flow +
    place(94, 74, symbols.person) +
    move(question, [149, 74], [257, 74], 0, 0.8) +
    place(333, 74, documentStack) +
    move(lens, [320, 46], [390, 85], 0.19, 0.83) +
    place(539, 74, machine)
  );
}

function waterScene(text, move) {
  const cloud =
    circle(-36, 0, 22, "white") +
    circle(0, -10, 34, "white") +
    circle(36, 0, 24, "white") +
    path("M-40 0H38V22H-40Z", "white");
  const lake = path(
    "M0 119Q80 102 160 118T320 118T480 118T640 118V180H0Z",
    "#87cddd",
  );
  const drop = place(0, 0, symbols.water, 0.19);
  if (/river|flows?/i.test(text)) {
    return (
      lake +
      place(115, 76, symbols.place, 1.7) +
      path("M127 79Q220 74 264 103T490 119", "none", "#4daaca", 14) +
      repeat(5, (j) =>
        move(circle(0, 0, 5, cream), [164, 81], [394, 123], j * 0.09),
      )
    );
  }
  if (/rain|precipitat/i.test(text)) {
    return (
      lake +
      place(320, 47, cloud) +
      repeat(7, (j) =>
        move(drop, [260 + j * 20, 59], [254 + j * 20, 121], (j % 3) * 0.14),
      )
    );
  }
  if (/condens|droplets?|clouds?/i.test(text)) {
    return (
      lake +
      place(320, 64, cloud) +
      repeat(8, (j) =>
        move(
          drop,
          [80 + j * 69, 100],
          [278 + 12 * j, 65 - (j % 2) * 16],
          j * 0.05,
        ),
      )
    );
  }
  return (
    lake +
    (/sun|heat|warm/i.test(text) ? place(102, 51, symbols.sun) : "") +
    repeat(8, (j) =>
      move(
        circle(0, 0, 4 + (j % 3), "#42859a"),
        [205 + j * 33, 120],
        [232 + j * 33, 30 + (j % 3) * 12],
        j * 0.05,
      ),
    )
  );
}
function diagram(item, i, move) {
  const s = item.scenes[i],
    text = s.excerpt;
  const retrieval =
    /\bRAG\b|retrieval[- ]augmented|retriever|external sources|training data/i.test(
      item.text || text,
    );
  let [left, right, action, a, b] =
    Array.isArray(s.visual) && s.visual.every((v) => typeof v === "string")
      ? s.visual
      : [];
  const caption = (x, label) => {
    const value = label.trim();
    const safe = value.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    return `<text x="${x}" y="154" text-anchor="middle" font-size="${Math.min(20, (x === 320 ? 730 : 330) / value.length)}" fill="${ink}">${safe}</text>`;
  };
  if (retrieval) return retrievalScene(text, move) + caption(320, s.heading);
  if (
    /evapora|water vapou?r|condens|rainwater|droplets?|precipitation|fall as rain/i.test(
      text,
    )
  )
    return waterScene(text, move) + caption(320, s.heading);
  // Older saved stories can lack visual codes. Derive a local scene from the excerpt.
  if (!a?.trim() || !b?.trim()) {
    const motifs = [
      [/edict|inscription|శాసన|शिलालेख/i, "inscription"],
      [/war|battle|యుద్ధ|युद्ध/i, "shield"],
      [/non.?violence|peace|అహింస|अहिंसा/i, "peace"],
      [/capital|empire|emperor|king|రాజధాని|సామ్రాజ్య|सम्राट/i, "palace"],
      [/Pataliputra|Ujjain|Taxila|Kalinga|city|నగర|नगर/i, "place"],
      [/computer|network|TCP|protocol|డేటా/i, "data"],
      [/tree|leaf|plant|చెట్టు/i, "tree"],
      [/river|ocean|water|నీరు/i, "water"],
    ];
    const matches = motifs
      .filter(([pattern]) => pattern.test(text))
      .map(([, key]) => key);
    left = matches[0] || "page";
    right = matches[1] || ["person", "search", "idea", "answer", "page"][i];
    action = /versus|whereas|compared/i.test(text)
      ? "compare"
      : /from|to |through/i.test(text)
        ? "flow"
        : "focus";
    a = b = "";
  }
  const icon = (key) => (Object.hasOwn(symbols, key) ? symbols[key] : sheet);
  const x = 130,
    y = 510;
  let art = place(x, 71, icon(left, 1)) + place(y, 71, icon(right, 2));
  if (action === "search") {
    art += repeat(3, (j) => place(264 + j * 53, 68, sheet, 0.78));
    art +=
      move(lens, [229, 42], [373, 78], 0.06) +
      move(symbols.answer, [535, 99], [564, 49], 0.41, 0.55);
  } else if (action === "flow") {
    art += path("M200 72H437L423 59M437 72L423 85", "none", green, 4);
    art += move(circle(0, 0, 12, gold), [195, 72], [416, 72], 0.1);
  } else if (action === "compare") {
    art +=
      path("M320 28V109", "none", green, 3) +
      move(icon(left, 1), [164, 71], [270, 71], 0, 0.55) +
      move(icon(right, 2), [476, 71], [370, 71], 0, 0.55);
  } else {
    art +=
      move(
        '<circle r="47" fill="none" stroke="#e69734" stroke-width="4"/>',
        [320, 70],
        [510, 71],
        0.08,
      ) + move(lens, [285, 47], [501, 64], 0.16);
  }
  return (
    art + (a && b ? caption(x, a) + caption(y, b) : caption(320, s.heading))
  );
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
    return `<g transform="translate(${(animate ? a : pos).join(" ")})">${animate ? `<animateTransform attributeName="transform" type="translate" from="${a.join(" ")}" to="${b.join(" ")}" dur="2.2s" calcMode="spline" keyTimes="0;1" keySplines=".35 0 .2 1" begin="${delay * 4}s" fill="freeze"/>` : ""}${place(0, 0, art, k)}</g>`;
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
    /routers?|sequence numbers/i.test(text) ||
    (/packets?/i.test(text) &&
      /network|internet|address|router|data packet/i.test(item.text)) ||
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
    bg = "#e1f1ed";
    art = diagram(item, i, move);
  }
  return `<svg class="panorama" aria-hidden="true" viewBox="0 0 640 180"><defs><linearGradient id="ruby" x2="0" y2="1"><stop stop-color="#ff9a7a"/><stop offset="1" stop-color="#d83f49"/></linearGradient></defs><rect width="640" height="180" fill="${bg}"/>${art}</svg>`;
}
