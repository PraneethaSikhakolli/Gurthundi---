// Original SVG plates. Coordinates share the 510 × 212 book viewBox.
// Each subject returns the background, middle distance and foreground in order.
const repeat = (n, draw) =>
  Array.from({ length: n }, (_, i) => draw(i)).join("");
const place = (x, y, art, angle = 0, scale = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${art}</g>`;
const point = (x, y, r, fill) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const star =
  '<path d="M0 -7Q1 0 6 0Q1 0 0 7Q-1 0 -6 0Q-1 0 0 -7" fill="#cc843a"/>';
function gradient(id, stops, radial = false) {
  const kind = radial ? "radialGradient" : "linearGradient";
  const axis = radial ? 'cx=".38" cy=".34" r=".69"' : 'x2="0.28" y2="1"';
  return `<${kind} id="${id}" ${axis}>${stops.map((color, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${color}"/>`).join("")}</${kind}>`;
}
export const definitions = `
${gradient("blood", ["#f37954", "#a12f2e", "#e95843", "#ffb485", "#aa2b2a"], true)}
${gradient("vessel", ["#b44735", "#f69873", "#f7b291", "#d05943", "#853c31"])}
${gradient("marrow", ["#fffbea", "#e6dccb", "#a6949a"], true)}
${gradient("vellum", ["#f4dca1", "#fff2cf", "#dbb477"])}
${gradient("brass", ["#fce8ad", "#c6873a", "#f7d697", "#986122"])}
${gradient("tealInk", ["#75a799", "#356c61", "#133f3a"])}
${gradient("planet", ["#fff1be", "#f3bf73", "#c97842", "#674b3d"], true)}
${gradient("cortex", ["#ffe4bd", "#eea27f", "#a55548"])}
<pattern id="etching" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(34)"><path d="M0 0V3" stroke="#50351f" stroke-opacity=".36" stroke-width=".9"/></pattern>
<clipPath id="globe"><circle r="57"/></clipPath>
<path id="branch" d="M0 0Q16 9 37 0M7 2Q15 -15 23 -12Q20 -1 7 2M17 4Q28 18 33 11Q27 4 17 4M26 3Q36 -10 43 -6Q38 2 26 3" fill="#79927a" stroke="#567b63" stroke-width=".7"/>
`;

const nature = () => [
  '<image href="/assets/book.jpg" width="510" height="212"/>',
  '<path class="glow" d="M250 147Q248 131 282 126Q304 121 276 116Q261 112 280 107L296 102Q302 100 279 97" fill="none" stroke="#ffe699" stroke-width="3" stroke-linecap="round"/>',
  '<g class="birds" fill="#173d35"><path d="M0 0Q7 -2 11 3Q13 -4 22 -5Q15 -1 12 7Q7 1 0 0"/><path transform="translate(25 7) scale(.7)" d="M0 0Q7 -2 11 3Q13 -4 22 -5Q15 -1 12 7Q7 1 0 0"/></g>',
];

function biology() {
  const cell = `<ellipse rx="24" ry="14" cy="4" fill="#8c3231"/><ellipse rx="24" ry="14" fill="url(#blood)" stroke="#b64033"/>
 <ellipse rx="12" ry="6" fill="#a02e2e" opacity=".48"/><path d="M-20 -4Q-10 -16 11 -10M-9 2Q0 8 10 1" stroke="#ffd8a6" stroke-width="1.5" fill="none" opacity=".74"/>`;
  const artery = "M46 130C105 98 152 17 234 76S351 165 460 81";
  const white = `<circle r="34" fill="url(#marrow)" stroke="#907783"/>${repeat(64, (i) => place(0, 0, point(8 + ((i * 7) % 25), 0, 0.7 + (i % 3) * 0.4, "#b69da5"), i * 137))}
 <path d="M-15 3Q-25 -24 -3 -23C14 -23 9 -6 16 -4C35 0 17 26 7 14Q-4 2 -6 14C-12 35 -35 10 -15 3" fill="#6c526c" stroke="#453346"/>
 <path d="M-15 -10Q-14 -23 -1 -19M-19 9L-15 13M14 0L18 5" fill="none" stroke="#b291aa" stroke-width="4" stroke-linecap="round"/>`;
  return [
    `<circle cx="244" cy="113" r="108" fill="#f2dfc9"/><path d="M54 117Q143 -9 292 48T450 91" fill="none" stroke="#c39168" stroke-dasharray="2 4"/>
 <g fill="none" stroke="#b56552" opacity=".59"><path d="M102 94Q108 63 72 44M108 79Q129 65 131 34M385 107Q381 52 426 31M397 60L387 34" stroke-width="4"/><path d="M94 60L96 31M79 50L52 57M125 52L156 27M402 49L435 58M406 47L413 21"/></g>`,
    `<g class="tide" fill="none"><path d="${artery}" stroke="#923e35" stroke-width="51"/><path d="${artery}" stroke="url(#vessel)" stroke-width="49"/>
 ${repeat(9, (i) => `<path d="${artery}" transform="translate(0 ${i * 5 - 20})" stroke="${i % 2 ? "#912c27" : "#ffdbb5"}" opacity=".32" stroke-width=".9"/>`)}
 <g transform="translate(460 81) rotate(-38)"><ellipse rx="8" ry="25" fill="#ffb99c" stroke="#ac493b"/><ellipse rx="6" ry="20" fill="#762d28"/></g></g>`,
    [
      [81, 106, -36, 0.74],
      [137, 68, -26, 0.89],
      [193, 61, 15, 0.68],
      [241, 81, 34, 1],
      [294, 115, 23, 0.72],
      [353, 129, -5, 0.9],
      [412, 110, -27, 1],
    ]
      .map(([x, y, r, s], i) =>
        place(
          x,
          y,
          `<g class="drifter" style="--time:${7 + i * 0.6}s;--phase:-${i * 1.56}s">${cell}</g>`,
          r,
          s,
        ),
      )
      .join("") +
      place(
        311,
        49,
        `<g class="drifter" style="--time:10s;--phase:-4s">${white}</g>`,
      ) +
      repeat(11, (i) =>
        point(123 + i * 23, 26 + ((i * 57) % 83), 1 + (i % 3), "#d69b56"),
      ),
  ];
}

function history() {
  const leaf = '<use href="#branch"/>';
  const manuscript = `<path d="M-79 -42H84Q67 -8 85 47H-72Q-92 34 -79 -42" fill="url(#vellum)" stroke="#a47646"/>
 <path d="M-80 -42Q-93 -41 -92 -29L-89 43Q-80 58 -69 43L-68 -30Q-70 -44 -80 -42" fill="url(#brass)" stroke="#865629"/>
 <path d="M-56 -29H63V35H-56Z" stroke="#bd8447" fill="none"/>
 ${repeat(7, (i) => `<path d="M-48 ${i * 8 - 22}h${i === 6 ? 62 : 103}" stroke="#855538" stroke-width="2.7" stroke-dasharray="7 1 3 2 6 3 2 1 8 4" stroke-dashoffset="${i * 8}"/>`)}`;
  const coin = `<circle r="52" fill="url(#brass)" stroke="#734321" stroke-width="2"/><circle r="46" stroke="#704922" stroke-width="3" stroke-dasharray="1 3" fill="none"/><circle r="41" fill="url(#etching)" stroke="#8c5424"/>
 <g fill="#795029" stroke="#ffeab4" stroke-width=".9"><path d="M-29 2Q-30 -10 -13 -10L6 -8L15 -30L18 -23L23 -27L24 -18L34 -9L30 -4L19 -11L16 5L29 14L25 18L9 9L4 4L-10 6L-20 24L-26 24L-19 4Q-31 -9 -34 15Q-39 4 -29 2Z"/><path d="M-10 8L-1 22H5L-4 7M13 8L10 24H16L20 13"/></g><path d="M-21 29H22" stroke="#865729" stroke-width="3"/>`;
  return [
    `<circle cx="266" cy="120" r="112" fill="#f6e4bc"/><path d="M39 128Q156 4 314 70T470 101V164H39Z" fill="#cad2b3"/>
 <g fill="#9b7352">${repeat(11, (i) => `<path d="M${270 + i * 13} 119v-46h8v46zm-2 -43v-6h12v6Z"/>`)}<path d="M258 69L337 33L416 69Z"/><path fill="#edcf93" d="M281 64L337 41L393 64Z"/></g>`,
    place(197, 85, manuscript, -12, 1.22) +
      place(110, 126, leaf, -135, 1.5) +
      place(383, 120, leaf, -29, 1.6),
    place(305, 96, coin, 8) +
      place(
        254,
        75,
        `<g class="quill"><path d="M-8 38Q-12 -46 74 -73Q69 -41 47 -28L57 -28Q35 4 -8 38" fill="url(#tealInk)"/><path d="M-19 55L67 -63" stroke="#ddb96e" stroke-width="2.5"/>${repeat(10, (i) => `<path d="M${i * 6 - 2} ${31 - i * 8}l4 -21m-4 21l16 -6" stroke="#abd1af" fill="none" opacity=".65"/>`)}</g>`,
        -11,
        0.84,
      ),
  ];
}

function science() {
  const ring = (front) =>
    repeat(
      9,
      (i) =>
        `<path d="M${-123 + i * 3} 0a${123 - i * 3} ${19 - i * 0.67} 0 1 ${front ? 0 : 1} ${246 - i * 6} 0" fill="none" stroke="${["#835730", "#dfab64", "#ffe7ac"][i % 3]}" stroke-width="${i === 6 ? 3 : 1}"/>`,
    );
  const planet = `<circle r="57" fill="url(#planet)" stroke="#ab713e"/><g clip-path="url(#globe)">
 ${repeat(26, (i) => `<path d="M-62 ${i * 5 - 76}q62 ${24 + (i % 3)} 124 -2" fill="none" stroke="${["#ffecc8", "#b85a2b", "#753e24"][i % 3]}" stroke-width="${(i % 4) + 1}" opacity=".34"/>`)}
 <path d="M0 -60Q54 -12 6 60H70V-60Z" fill="url(#etching)"/></g>`;
  const moon =
    '<circle r="12" fill="#7eaba2" stroke="#426c68"/><path d="M-4 -11Q10 -3 1 12A12 12 0 0 0 -4 -11" fill="#315956"/><circle cx="-5" cy="-3" r="3" fill="#5f8c83"/>';
  return [
    `<g stroke="#95aaa1" fill="none">${[0, 1, 2].map((i) => `<ellipse cx="254" cy="104" rx="${207 - i * 22}" ry="${62 - i * 11}" transform="rotate(${i * 10 - 12} 254 104)" stroke-dasharray="${i === 1 ? "3 4" : "none"}"/>`).join("")}</g>
 ${repeat(23, (i) => place(57 + ((i * 119) % 391), 13 + ((i * 53) % 99), star, 0, 0.34 + (i % 4) * 0.17))}`,
    place(252, 79, ring(false) + planet + ring(true), -17),
    place(114, 52, `<g class="drifter">${moon}</g>`, 16, 1.34) +
      place(
        383,
        90,
        `<g class="drifter" style="--phase:-3s">${moon}</g>`,
        0,
        0.81,
      ) +
      place(333, 19, star) +
      place(180, 24, star),
  ];
}

function computing() {
  const route = repeat(8, (i) => {
    const y = i * 8 - 30,
      x = 88 + Math.abs(i - 4) * 12;
    return `<path d="M52 ${y}H${x}l34 ${y * 0.72}h${76 - i * 5}" stroke="${i % 3 ? "#447363" : "#bc8742"}" fill="none" stroke-width="1.6"/>
 ${point(x + 110 - i * 5, y * 1.72, 3.4, "#ba843e")}${point(x + 110 - i * 5, y * 1.72, 1.6, "#fff1d5")}`;
  });
  const pins = repeat(
    15,
    (i) =>
      `<path d="M${i * 7 - 50} -51v-15h4v15" stroke="#805d2d" fill="url(#brass)"/>`,
  );
  const die = `<rect x="-57" y="-57" width="114" height="114" rx="9" fill="url(#tealInk)" stroke="#183e3c" stroke-width="4"/>
 <rect x="-44" y="-44" width="88" height="88" rx="3" stroke="#edc079" fill="#28594f"/>
 ${repeat(4, (i) => place(0, 0, pins, 90 * i))}
 ${repeat(16, (i) => `<rect x="${-38 + (i % 4) * 20}" y="${-38 + Math.floor(i / 4) * 20}" width="16" height="16" rx="2" fill="${["#639083", "#a4b69a", "#dbb46c", "#8daf98", "#548675"][i % 5]}"/>`)}
 <path d="M-54 -48H51V54" stroke="#faf3c7" opacity=".5" stroke-width="2" fill="none"/>`;
  return [
    `<circle cx="255" cy="113" r="103" fill="#dfebd8"/>${place(255, 88, route)}${place(255, 88, route, 180)}`,
    `<g transform="translate(255 85) scale(1.28 .78) rotate(45)"><rect x="-48" y="-48" width="114" height="114" rx="9" fill="#0e3732"/>${die}</g>`,
    `<g class="glow">${repeat(8, (i) => point(79 + i * 47, 61 + (i % 3) * 22, 3.2, "#ffcd6e"))}</g>${place(373, 36, star)}`,
  ];
}
function psychology() {
  const neuron = `<g stroke="#826042" stroke-width="1.25" fill="none">
 ${repeat(7, (i) => place(0, 0, '<path d="M0 0Q12 -6 21 1T44 0L51 -7M36 2L46 11M22 2L32 -11L36 -21M32 -11L45 -11"/>', i * 51.43, 0.76 + (i % 3) * 0.18))}
 </g>${point(0, 0, 11, "#d98949")}${point(-2, -2, 6, "#975138")}`;
  const lobe = `<path d="M-3 19Q-32 4 -53 28Q-76 26 -84 51Q-109 69 -89 94Q-86 118 -53 116Q-26 139 -4 120Q4 76 -3 19Z" fill="url(#cortex)" stroke="#8e4639" stroke-width="2.6"/>
 <g fill="none" stroke="#994f42" stroke-width="3.2" stroke-linecap="round">
 <path d="M-51 28Q-55 45 -38 44T-19 59Q-17 70 -32 75M-8 32Q-29 41 -27 26M-84 51Q-73 43 -67 56Q-61 72 -46 60M-75 63Q-60 87 -84 93M-59 114Q-63 98 -46 96T-22 82M-31 117Q-30 104 -12 105M-9 72Q-13 88 -7 91M-54 78Q-41 86 -35 69"/>
 <path d="M-69 104Q-59 84 -45 90M-57 47Q-37 55 -33 49M-17 38L-9 48" stroke="#ffdaae" stroke-width="2"/></g>`;
  return [
    `<circle cx="256" cy="101" r="99" fill="#ebdfbf"/>${place(116, 79, neuron, -23, 1.1)}${place(398, 73, neuron, 30, 0.96)}`,
    `<g transform="translate(255 6)">${lobe}<g transform="scale(-1 1)">${lobe}</g></g>`,
    `<g class="glow" fill="#ffe7a7">${[
      [195, 62],
      [232, 42],
      [281, 91],
      [315, 52],
      [249, 104],
      [388, 76],
    ]
      .map(([x, y]) => point(x, y, 3.5, "#ffedac"))
      .join("")}</g>`,
  ];
}
export const subjects = {
  Nature: nature,
  Biology: biology,
  History: history,
  Computing: computing,
  Science: science,
  Psychology: psychology,
};
