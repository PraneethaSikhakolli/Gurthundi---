// Render the spelling directly so Romanization cannot translate or rewrite words.
const sounds =
  "k kh g gh ng ch chh j jh ny t th d dh n t th d dh n p ph b bh m y r r l l v sh sh s h".split(
    " ",
  );
const consonants = Object.fromEntries(
  [..."కఖగఘఙచఛజఝఞటఠడఢణతథదధనపఫబభమయరఱలళవశషసహ"].map((letter, i) => [
    letter,
    sounds[i],
  ]),
);
const signs = {
  "ా": "aa",
  "ి": "i",
  "ీ": "ee",
  "ు": "u",
  "ూ": "oo",
  "ృ": "ru",
  "ౄ": "roo",
  "ె": "e",
  "ే": "e",
  "ై": "ai",
  "ొ": "o",
  "ో": "o",
  "ౌ": "au",
  "్": "",
};
const vowels = {
  అ: "a",
  ఆ: "aa",
  ఇ: "i",
  ఈ: "ee",
  ఉ: "u",
  ఊ: "oo",
  ఋ: "ru",
  ఎ: "e",
  ఏ: "e",
  ఐ: "ai",
  ఒ: "o",
  ఓ: "o",
  ఔ: "au",
  "ః": "h",
  "ఁ": "m",
};
export function romanizeTelugu(input) {
  const chars = [...input.normalize("NFC")];
  let output = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i],
      next = chars[i + 1];
    if (consonants[ch]) {
      output +=
        consonants[ch] + (Object.hasOwn(signs, next) ? signs[chars[++i]] : "a");
    } else if (ch === "ం")
      output += next && "కఖగఘచఛజఝటఠడఢతథదధ".includes(next) ? "n" : "m";
    else if (ch >= "౦" && ch <= "౯") output += String(ch.charCodeAt(0) - 0xc66);
    else output += vowels[ch] ?? ch;
  }
  return output;
}
