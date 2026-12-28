import { verifyEvidence } from "./evidence.js";
import { AppError } from "../providers/sarvam/client.js";
import { examples } from "../public/js/examples.js";
const valid = (s, max) => typeof s === "string" && s.trim() && s.length <= max;
const words = (text) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\u200c\u200d]+/gu) || [];
const normalize = (t) =>
  t
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");

export function checkStory(story, lines) {
  const { title, setting, cast, scenes } = story ?? {};
  if (
    !valid(title, 160) ||
    !valid(setting, 260) ||
    !Array.isArray(cast) ||
    cast.length < 2 ||
    cast.length > 4 ||
    !Array.isArray(scenes) ||
    scenes.length !== 5
  )
    throw Error("Use 2–4 named characters and 5 scenes.");
  const names = new Set();
  for (const c of cast) {
    if (
      !valid(c?.name, 60) ||
      !valid(c.role, 180) ||
      words(c.name).length !== 1 ||
      [...normalize(c.name)].length < 2 ||
      !/^\p{L}[\p{L}\p{M}\u200c\u200d]*$/u.test(c.name) ||
      names.has(normalize(c.name))
    )
      throw Error("Each character needs one distinct name and role.");
    names.add(normalize(c.name));
  }
  for (const [i, scene] of scenes.entries()) {
    if (
      !valid(scene?.heading, 130) ||
      !valid(scene.body, 950) ||
      !Number.isInteger(scene.line) ||
      scene.line !== i + 1 ||
      !lines[scene.line - 1]
    )
      throw Error(
        "Each scene needs a heading, body and valid source line number.",
      );
  }
  for (const name of names) {
    if (
      scenes.filter((s) =>
        words(s.body).some((word) => normalize(word) === name),
      ).length < 2
    )
      throw Error(
        "Each character's exact name must appear in the body of at least two scenes.",
      );
  }
  if (
    lines.length >= 4 &&
    (!scenes.some((s) => s.line <= Math.ceil(lines.length / 2)) ||
      !scenes.some((s) => s.line > Math.ceil(lines.length / 2)))
  )
    throw Error("Include both the beginning and the end of the source.");
  return {
    title,
    setting,
    cast: cast.map(({ name, role }) => ({ name, role })),
    scenes: scenes.map(({ heading, body, line, visual }) => ({
      ...(Array.isArray(visual) &&
      visual.length === 5 &&
      visual.every((v) => valid(v, 60))
        ? { visual }
        : {}),
      heading,
      body,
      excerpt: lines[line - 1],
    })),
  };
}

export async function generateStory(text, language, chat, useOutline = false) {
  const lines = text
    .trim()
    .split(/\n+|(?<!etc\.)(?<=[.!?।])\s+/u)
    .map((s) => s.trim())
    .filter(Boolean);
  const numbered = lines.map((s, i) => [i + 1, s]);
  const sample = useOutline
    ? examples.find((e) => e.text === text.trim())
    : undefined;
  const brief = sample && outlines[sample.topic];
  const direction = brief
    ? "Use the supplied plot, one action per scene."
    : /ancient|historical|historians/i.test(text)
      ? "Two friends stage a shadow play about the passage with one sheet of paper. The challenge is to turn clues into props without presenting guesses as certainties. The last fact decides what casts the final shadow. No invented historical events."
      : /network.*packets?/is.test(text)
        ? "Make the pieces of a funny personal message the characters. Separate them. The final line should reveal the actual complete message in quotes, a punchline."
        : /carr(y|ies)|transport|deliver/i.test(text)
          ? "Personify the cargo and its carrier. Use a window seat on the journey as a metaphor. A passenger needs a seat, sees events outside, then leaves the seat empty at the destination. Keep the real roles and causes."
          : "Choose a concrete goal and an obstacle that only the facts in this text can resolve. Personify the actual components for a process.";
  const plan = sample
    ? {}
    : await chat(
        `Identify the subject of this passage. For a personal résumé, CV, job application, receipt, invoice, timetable, form or list of contact details return only {"reference":true}. Otherwise treat it as study material. Pick five complete sentences spanning all sections, in order. Prefer clear central facts. Skip headings and damaged text. Use this plot brief: ${direction} Plan five connected actions that show the evidence. Return JSON {"lines":[1,2,3,4,5],"outline":["action","setback","choice","effect","resolution"]}.`,
        { numberedPassage: numbered },
      );
  if (plan.reference === true) return { reference: true };
  const picks = Array.isArray(plan.lines)
    ? plan.lines.map(Number).sort((a, b) => a - b)
    : [];
  const usable = lines
    .map((s, i) => i + 1)
    .filter(
      (n) =>
        lines[n - 1].length > 25 &&
        !/\b[A-Z][a-z] period\b/.test(lines[n - 1]) &&
        /[.!?।]$/.test(lines[n - 1]),
    );
  const pool = usable.length >= 5 ? usable : lines.map((_, i) => i + 1);
  const evenly = Array.from(
    { length: 5 },
    (_, i) => pool[Math.round((i * (pool.length - 1)) / 4)],
  );
  const selected =
    picks.length === 5 &&
    picks.every((n) => pool.includes(n)) &&
    new Set(picks).size === 5 &&
    picks.some((n) => n <= lines.length / 2) &&
    picks.some((n) => n > lines.length / 2)
      ? picks
      : evenly;
  if (pool.length > 4 && !selected.includes(pool.at(-1)))
    selected[4] = pool.at(-1);

  const evidence = sample
    ? sample.scenes.map((s) => s.excerpt)
    : selected.map((n) => lines[n - 1]);
  if (new Set(evidence.map(normalize)).size !== 5)
    throw new AppError(
      "INVALID_INPUT",
      422,
      "Choose five different complete sentences for a story.",
    );
  const sourceWords = new Set(words(text).map(normalize));
  const premise = brief ?? { outline: plan.outline };
  const style =
    language === "Telugu"
      ? "నీ స్నేహితుడికి చిన్న కథ చెబుతున్నట్టు రాయి. రోజూ ఇంట్లో మాట్లాడే తెలుగు వాడు. చిన్న వాక్యాలు. అనవసరంగా ఇంగ్లీషు కలపకు. పేర్లు తెలుగులోనే రాయి. సహజంగా ఉండే చోట సైన్స్ పదాల్ని తెలుగు అక్షరాల్లో రాయి."
      : "Use everyday words, short sentences and active verbs.";
  const instructions = `Write a vivid continuous five-scene story for a teenager in ${language}. ${style}
${direction} Use the premise and exactly the given sequence of facts. Each scene should show the corresponding fact through an action. No extra scientific claims, no speeches or lessons. Let the last scene answer the opening problem. Use natural single first names suited to this language and setting. Never invent names from fragments of technical terms. For history use two named observers, not different titles of the same ruler. Both short character names must occur verbatim in at least two scenes each. Preserve the meaning, uncertainty, numbers and technical codes. Return JSON {"title":"story title","setting":"place","cast":[{"name":"short first name","role":"real identity"}],"scenes":[{"heading":"caption","body":"two or three short sentences","visual":["left symbol","right symbol","action","left label","right label"]}]}. Use the native script of ${language} for all story text, including titles, character names, roles and labels. Transliterating names is required. For visual choose two symbols from page, tree, sun, water, person, data, answer, search, idea, place, palace, inscription, shield, peace. Choose action search for looking up information, flow for transfer from left to right, compare for contrasts or focus for inspection. Keep symbol and action codes in English. Vary by scene. Each label must name a concept from that specific source sentence, under 15 characters.`;
  let correction = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await chat(
        instructions + correction,
        { premise, evidence },
        3500,
        false,
      );
      if (Array.isArray(result?.scenes))
        result.scenes.forEach((s, i) => {
          if (s && typeof s === "object" && s.line === undefined)
            s.line = i + 1;
        });

      const draft = checkStory(result, evidence);
      if (draft.cast.some((c) => sourceWords.has(normalize(c.name))))
        throw Error(
          "Each narrator needs a fresh first name, not a term or title copied from the passage.",
        );
      const localizeCast =
        language !== "English" &&
        draft.cast.some((c) => /[a-z]{3}/i.test(c.name + c.role));
      const castRequest = localizeCast
        ? "Also return a cast array of {name,role} in the same order. Transliterate character names and translate roles into the target script. Use those same names throughout the five edited paragraphs."
        : "";
      const edit = await chat(
        `Copyedit this short story in ${language}. ${style}
Preserve its voice, named characters, sequence and ending. Check each paragraph against its corresponding evidence. Keep the key details and technical codes. Preserve uncertainty. Avoid unrelated accidents or extra science. Do not add facts or repeat the excerpt. Keep each character's exact name in at least two paragraphs. Return JSON {"bodies":["first","second","third","fourth","fifth"]}, five finished paragraphs. ${castRequest}`,
        {
          characters: draft.cast,
          bodies: draft.scenes.map((s) => s.body),
          evidence,
        },
        3300,
        false,
      );
      if (!Array.isArray(edit?.bodies) || edit.bodies.length !== 5)
        throw Error("Each scene needs one paragraph.");
      if (
        localizeCast &&
        edit.cast?.length === draft.cast.length &&
        Array.isArray(edit.cast)
      )
        result.cast = edit.cast;
      result.scenes.forEach((s, i) => (s.body = edit.bodies[i]));
      const final = checkStory(result, evidence);
      if (
        localizeCast &&
        final.cast.some(
          (c) => /[a-z]{3}/i.test(c.name) || sourceWords.has(normalize(c.name)),
        )
      )
        throw Error(
          "Each name must use the target script and be independent of the source terms.",
        );

      for (const scene of final.scenes) {
        if (
          /^(action|setback|choice|effect|resolution|scene ?[1-5])$/i.test(
            scene.heading.trim(),
          ) ||
          (scene.body.match(/\d+/g) || []).some(
            (n) => !(scene.excerpt.match(/\d+/g) || []).includes(n),
          )
        )
          throw Error(
            "Each scene needs a specific heading and only numbers from its own excerpt.",
          );
      }
      await verifyEvidence(
        final.scenes.map(({ excerpt, ...scene }) => ({
          source: excerpt,
          scene,
          cast: final.cast,
          title: final.title,
        })),
        language,
        chat,
        "Each scene must illustrate a key fact from its own excerpt. Fictional framing is fine. Reject generic filler, unrelated headings or labels, inconsistent names, fabricated names made from passage terms, or titles of the same person treated as distinct characters. Require natural names and stable roles.",
      );
      return final;
    } catch (error) {
      if (
        error.code !== "UNVERIFIED" &&
        !(error instanceof SyntaxError) &&
        !/^Each |^Use 2|^Include both/.test(error.message)
      )
        throw error;
      correction =
        " Retry with valid JSON. " +
        (error instanceof SyntaxError ? "" : error.message);
    }
  }
  throw new AppError(
    "UNVERIFIED",
    422,
    "We couldn’t verify all five scenes against the passage. Choose five clear facts and try again.",
  );
}

// Optional writing prompts for the three built-in readings only.
const outlines = {
  History: [
    "Mira covers Ravi’s paper sun. The words for trees and birds suggest a cooler home.",
    "Ravi almost draws an arrow but changes it to a question mark. The author suggests migration from Central Asia based on R1a1, not a definite route.",
    "Only one sheet left for the shadow play. Mira and Ravi must choose one animal.",
    "Mira cuts out ears as Ravi underlines horse names in the Rig Veda and Avesta.",
    "135 mentions of asva in the Rig Veda, but one horse? Mira slides it toward the lamp. A single shadow fills the stage.",
  ],
  Biology: [
    "At the lungs Oxy, an oxygen molecule, wants the last window seat aboard a red blood cell headed for a muscle.",
    "Hemo, haemoglobin inside the cell, catches Oxy by the hand. She gets the window seat.",
    "Oxy sees so many Hemos. The mature red cell has no nucleus, leaving extra room for haemoglobin.",
    "Oxy squeezes Hemo’s hand as they watch a white cell engulf and digest a microbe outside the window.",
    "They pass platelets sticking together at a tear in the vessel. At the muscle Oxy lets go. The window seat is empty again.",
  ],
  Computing: [
    "A sister hits Send. Pip and Dot are the first and last packets of her confession. They promise to stick together.",
    "Both labels have her brother's address but each packet has a different word.",
    "The router reads the address and forwards Pip and Dot down different paths.",
    "Dot arrives first. The last word alone makes no sense. Pip finally catches up.",
    "The receiving phone uses sequence numbers to put them in order. Reveal the full message in the target language: I ate your chocolate! A door quietly closes.",
  ],
};

export async function addMeanings(story, lang, translate) {
  const translations = new Map(
    examples
      .filter((e) => e.lang === lang)
      .flatMap((e) => e.scenes.map((s) => [s.excerpt, s.meaning ?? s.excerpt])),
  );
  await Promise.all(
    story.scenes.map(async (scene) => {
      const { excerpt } = scene;
      if (!translations.has(excerpt))
        translations.set(excerpt, translate(excerpt, lang));
      scene.meaning = await translations.get(excerpt);
    }),
  );
  return story;
}
