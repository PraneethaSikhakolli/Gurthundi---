import { bodyville } from "./bodyville.js";
import { t } from "./i18n.js";
// Questions for the built-in chapters stay entirely local.
const banks = {
  Biology: [
    [
      "What do red blood cells carry from the lungs to the tissues?",
      "ఊపిరితిత్తుల నుంచి ఎర్ర రక్తకణాలు ఏం తీసుకెళ్తాయి?",
      "Oxygen",
      "ఆక్సిజన్",
      /oxygen|\bo2\b|o₂|ఆక్సి|ఆక్సీ/i,
    ],
    [
      "What binds oxygen inside a red blood cell?",
      "ఎర్ర రక్తకణంలో ఆక్సిజన్‌ని ఏది పట్టుకుంటుంది?",
      "Haemoglobin",
      "హీమోగ్లోబిన్",
      /ha?emoglobin|\bhb\b|హ[ీిెే]మోగ్లోబిన్/i,
    ],
    [
      "Why does a mature human red blood cell lack a nucleus?",
      "పూర్తిగా ఎదిగిన ఎర్ర రక్తకణంలో న్యూక్లియస్ లేకపోవడం వల్ల లాభమేంటి?",
      "More room for haemoglobin.",
      "హీమోగ్లోబిన్‌కి ఎక్కువ చోటు ఉంటుంది.",
      /ha?emoglobin|\bhb\b|హ[ీిెే]మోగ్లోబిన్/i,
      /room|space|more|fit|extra|చోట|స్థల|ఎక్కువ/i,
    ],
    [
      "Which cells surround and digest microbes?",
      "సూక్ష్మజీవుల్ని చుట్టుముట్టి జీర్ణం చేసే కణాలేవి?",
      "Some white blood cells.",
      "కొన్ని తెల్ల రక్తకణాలు.",
      /white|wbc|leu[ck]ocyte|తెల్ల|శ్వేత/i,
    ],
    [
      "What sticks together at a damaged vessel to help stop bleeding?",
      "రక్తనాళం దెబ్బతిన్న చోట రక్తం కారకుండా ఏవి అతుక్కుంటాయి?",
      "Platelets",
      "ప్లేట్‌లెట్లు",
      /platelet|ప్లేట్/i,
    ],
  ],
  History: [
    [
      "Which two regions does the author suggest looking in?",
      "రచయిత ఏ రెండు ప్రాంతాల్లో వెతకమంటున్నారు?",
      "Eastern Europe and Central Asia.",
      "తూర్పు ఐరోపా, మధ్య ఆసియా.",
      /east.*europe|తూర్పు.*(ఐరోపా|యూరప్)/i,
      /central asia|మధ్య ఆసియా|సెంట్రల్ ఆసియా/i,
    ],
    [
      "Which genetic marker does the author discuss?",
      "రచయిత ప్రస్తావించిన జన్యు గుర్తు ఏది?",
      "R1a1",
      "R1a1",
      /r1a1/i,
    ],
    [
      "Which animal did the author consider central to Aryan culture?",
      "ఆర్యుల సంస్కృతిలో ఏ జంతువు ముఖ్యమని రచయిత అంటున్నారు?",
      "The horse",
      "గుర్రం",
      /horse|గుర్ర|అశ్వ/i,
    ],
    [
      "How many times does the passage say forms of asva appear in the Rig Veda?",
      "ఋగ్వేదంలో అశ్వ అనే పదం వివిధ రూపాల్లో ఎన్నిసార్లు వచ్చిందని పాఠం చెబుతోంది?",
      "135 times",
      "135 సార్లు",
      /\b135\b|నూట ముప్పై ఐదు|one hundred (and )?thirty[ -]five/i,
    ],
  ],
  Computing: [
    [
      "What are the smaller units of a message called?",
      "మెసేజ్‌లోని చిన్న భాగాల్ని ఏమంటారు?",
      "Packets",
      "ప్యాకెట్లు",
      /packet|ప్యాకె/i,
    ],
    [
      "What does a router check before forwarding a packet?",
      "రౌటర్ ప్యాకెట్‌ని పంపేముందు ఏం చూస్తుంది?",
      "The destination address.",
      "చేరాల్సిన అడ్రస్.",
      /address|అడ్ర|చిరునామా/i,
    ],
    [
      "Why can packets arrive out of order?",
      "ప్యాకెట్లు పంపిన వరుసలోనే ఎందుకు చేరకపోవచ్చు?",
      "They can take different routes.",
      "వేర్వేరు దారుల్లో వెళ్లొచ్చు.",
      /different|separate|alternate|వేరు|వేర్వేరు|వివిధ/i,
      /route|path|road|way|దార|మార్గ/i,
    ],
    [
      "What does the receiver use to restore the order?",
      "అందుకున్న ప్యాకెట్లను సరైన వరుసలో పెట్టడానికి ఏవి వాడతారు?",
      "Sequence numbers.",
      "సీక్వెన్స్ నంబర్లు.",
      /sequence|సీక్వెన్స్|వరుస నంబ/i,
    ],
  ],
};
export function sampleQuestions(item) {
  const te = item.lang === "te-IN";
  return banks[item.topic].map((row) => ({
    question: row[te ? 1 : 0],
    answer: row[te ? 3 : 2],
  }));
}
// The original three-question editions used indices 0, 1 and 4 of the full bank.
const extraBiology = {
  "hi-IN": [
    "परिपक्व लाल रक्त कोशिका में केंद्रक न होने से क्या फायदा होता है?",
    "हीमोग्लोबिन के लिए ज़्यादा जगह।",
    "कौन सी कोशिकाएँ रोगाणुओं को घेरकर पचाती हैं?",
    "कुछ सफेद रक्त कोशिकाएँ।",
  ],
  "ta-IN": [
    "முதிர்ந்த சிவப்பு இரத்த அணுவில் உட்கரு இல்லாததால் என்ன பயன்?",
    "ஹீமோகுளோபினுக்கு அதிக இடம்.",
    "எந்த அணுக்கள் கிருமிகளைச் சூழ்ந்து செரிக்கின்றன?",
    "சில வெள்ளை இரத்த அணுக்கள்.",
  ],
  "kn-IN": [
    "ಪ್ರಬುದ್ಧ ಕೆಂಪು ರಕ್ತಕಣದಲ್ಲಿ ಕೋಶಕೇಂದ್ರ ಇಲ್ಲದಿರುವ ಪ್ರಯೋಜನವೇನು?",
    "ಹಿಮೋಗ್ಲೋಬಿನ್‌ಗೆ ಹೆಚ್ಚು ಜಾಗ.",
    "ಯಾವ ಕಣಗಳು ರೋಗಾಣುಗಳನ್ನು ಸುತ್ತುವರಿದು ಜೀರ್ಣಿಸುತ್ತವೆ?",
    "ಕೆಲವು ಬಿಳಿ ರಕ್ತಕಣಗಳು.",
  ],
  "ml-IN": [
    "മുതിർന്ന ചുവന്ന രക്താണുവിൽ ന്യൂക്ലിയസ് ഇല്ലാത്തതിന്റെ പ്രയോജനം എന്താണ്?",
    "ഹീമോഗ്ലോബിന് കൂടുതൽ സ്ഥലം.",
    "രോഗാണുക്കളെ പൊതിഞ്ഞ് ദഹിപ്പിക്കുന്ന കോശങ്ങൾ ഏവ?",
    "ചില വെളുത്ത രക്താണുക്കൾ.",
  ],
  "mr-IN": [
    "परिपक्व लाल रक्तपेशीत केंद्रक नसल्याने काय फायदा होतो?",
    "हिमोग्लोबिनसाठी अधिक जागा.",
    "कोणत्या पेशी जंतूंना वेढून पचवतात?",
    "काही पांढऱ्या रक्तपेशी.",
  ],
  "bn-IN": [
    "পরিণত লোহিত রক্তকণিকায় নিউক্লিয়াস না থাকায় কী সুবিধা হয়?",
    "হিমোগ্লোবিনের জন্য বেশি জায়গা।",
    "কোন কোষ জীবাণু ঘিরে হজম করে?",
    "কিছু শ্বেত রক্তকণিকা।",
  ],
  "gu-IN": [
    "પરિપક્વ લાલ રક્તકણમાં કેન્દ્રક ન હોવાથી શું ફાયદો થાય છે?",
    "હિમોગ્લોબિન માટે વધુ જગ્યા.",
    "કયા કોષો જીવાણુઓને ઘેરીને પચાવે છે?",
    "અમુક સફેદ રક્તકણો.",
  ],
  "pa-IN": [
    "ਪਰਿਪੱਕ ਲਾਲ ਰਕਤਾਣੂ ਵਿੱਚ ਨਿਊਕਲੀਅਸ ਨਾ ਹੋਣ ਦਾ ਕੀ ਫਾਇਦਾ ਹੈ?",
    "ਹੀਮੋਗਲੋਬਿਨ ਲਈ ਵੱਧ ਥਾਂ।",
    "ਕਿਹੜੇ ਸੈੱਲ ਕੀਟਾਣੂਆਂ ਨੂੰ ਘੇਰ ਕੇ ਪਚਾਉਂਦੇ ਹਨ?",
    "ਕੁਝ ਚਿੱਟੇ ਰਕਤਾਣੂ।",
  ],
  "od-IN": [
    "ପରିପକ୍ୱ ଲାଲ ରକ୍ତ କଣିକାରେ ନ୍ୟଷ୍ଟି ନଥିଲେ କି ଲାଭ ହୁଏ?",
    "ହିମୋଗ୍ଲୋବିନ ପାଇଁ ଅଧିକ ଜାଗା।",
    "କେଉଁ କୋଷ ଜୀବାଣୁକୁ ଘେରି ହଜମ କରେ?",
    "କିଛି ଧଳା ରକ୍ତ କଣିକା।",
  ],
};
export function biologyPractice(lang, count = 5) {
  const chapter = bodyville(lang);
  const questions = chapter.questions?.slice() || sampleQuestions(chapter);
  if (questions.length === 3) {
    const [q, a, q2, a2] = extraBiology[lang];
    questions.splice(
      2,
      0,
      { question: q, answer: a },
      { question: q2, answer: a2 },
    );
  }
  return {
    lang,
    questions:
      count === 3 ? [questions[0], questions[1], questions[4]] : questions,
    facts: chapter.scenes.map((s) => s.meaning || s.excerpt),
  };
}
export function localGrade(item, index, answer) {
  if (
    item.topic === "Biology" &&
    item.questions?.length === 3 &&
    index === 2 &&
    ["en-IN", "te-IN"].includes(item.lang)
  )
    index = 4;
  if (item.topic === "Biology" && !["te-IN", "en-IN"].includes(item.lang)) {
    const clean = (value) =>
      value
        .normalize("NFC")
        .toLowerCase()
        .replace(/[\s\p{P}\p{Cf}]/gu, "");
    return [
      item.questions[index].answer,
      [
        "oxygen",
        "haemoglobin",
        "more room for haemoglobin",
        "some white blood cells",
        "platelets",
      ][item.questions.length === 3 && index === 2 ? 4 : index],
    ].some((term) => clean(answer) === clean(term));
  }
  if (item.topic === "History" && index === 3) {
    const count = answer
      .toLowerCase()
      .trim()
      .replace(/[౦-౯]/g, (d) => String(d.charCodeAt(0) - 0xc66));
    return /^(?:135|నూట ముప్పై ఐదు|one hundred (?:and )?thirty[ -]five)(?:\s*(?:times|సార్లు))?[.!।]?$/u.test(
      count,
    );
  }
  const patterns = banks[item.topic][index].slice(4);
  const clean = answer.toLowerCase().trim();
  return (
    !/\b(no|not|less|isn't|doesn't|never)\b|తక్కువ|కాదు/.test(clean) &&
    patterns.every((p) => p.test(clean))
  );
}
export function blanks(item) {
  return item.scenes
    .map((s) => {
      const sentence = s.meaning || s.excerpt;
      const answer = sentence
        .match(/[\p{L}\p{M}\p{N}]+/gu)
        ?.sort((a, b) => b.length - a.length)[0];
      if (answer)
        return {
          question: sentence.replaceAll(answer, "_____"),
          answer,
          blank: true,
        };
    })
    .filter(Boolean);
}

import { date } from "./core.js";
export const intervals = [1, 3, 7, 14];
const plus = (today, n) => date(n, new Date(today + "T12:00:00"));
export function studyPlan(today = date()) {
  return {
    dates: intervals.map((n) => plus(today, n)),
    done: 0,
    missed: [],
    retry: null,
  };
}
export function due(plan) {
  return plan?.retry || plan?.extra || plan?.dates[plan.done];
}
export function startRound(plan, count, today = date()) {
  const scheduled = !!due(plan) && due(plan) <= today;
  const all = Array.from({ length: count }, (_, i) => i);
  // Older saved quizzes may have more questions than a newly verified set.
  const missed = plan.missed.filter((i) => all.includes(i));
  const queue =
    scheduled && (plan.retry || plan.extra) && missed.length
      ? missed
      : [...missed, ...all.filter((i) => !missed.includes(i))];
  return { queue, index: 0, missed: [], scheduled, today, extra: !!plan.extra };
}
export function complete(plan, run) {
  const { scheduled, today, missed } = run;
  const before = plan.done;
  if (scheduled && run.extra) {
    plan.missed = [...missed];
    plan.extra = missed.length ? plus(today, 1) : null;
    if (plan.extra >= plan.dates[plan.done]) plan.extra = null;
    return false;
  }
  if (scheduled && !missed.length) {
    plan.done++;
    plan.retry = null;
    plan.missed = [];
    // Spread any overdue backlog across separate local calendar days.
    for (let i = plan.done; i < 4; i++) {
      const earliest = plus(today, i - plan.done + 1);
      if (plan.dates[i] < earliest) plan.dates[i] = earliest;
    }
  } else if (scheduled || missed.length) {
    plan.missed = scheduled
      ? [...missed]
      : [...new Set([...plan.missed, ...missed])];
    if (scheduled) plan.retry = plus(today, 1);
    else if (!plan.retry && (!due(plan) || due(plan) > plus(today, 1)))
      plan.extra = plus(today, 1);
  }
  return plan.done > before;
}

export function syncDates(item) {
  const next = due(item.plan);
  item.days = next ? [next] : [];
}
export function schedulePanel(item, btn, esc, today) {
  const { plan, demo, run } = item;
  const next = due(plan);
  const action = run
    ? btn("resumeQuiz", "Resume quiz", "right", "primary")
    : btn(
        "beginQuiz",
        next <= today ? t("Review now") : t("Practice recall"),
        "recall",
        "secondary",
      );
  return `<section class="tracker">
 <div class="tag">${t("Review schedule")}</div>
 <h3>${esc(item.readTitle || (item.label ? t(item.label) : item.title))} · ${plan.done} ${t("of 4 reviews done")}</h3>
 <div class="milestones">${intervals.map((d, i) => `<div class="${i < plan.done ? "complete" : ""}">${t("Day")} ${d}<small>${i < plan.done ? "✓ " + t("Done") : plan.dates[i]}</small></div>`).join("")}</div>
 <p>${next ? (next <= today ? t("Due now") : t("Next review") + " · " + next) : t("All four reviews complete")}${plan.missed.length ? " · " + plan.missed.length + " " + t("to revisit") : ""}</p>
 ${rewardMap(item, plan, esc)}${action}
 <div class="simulation"><b>${t("Demo")}${demo ? " · " + demo.done + " " + t("of 4 reviews done") : ""}</b>
 <small>${t("Try future reviews without changing your real dates.")}</small>
 ${!run && due(demo || plan) ? btn("skipReview", "Skip to next review", "right", "secondary") : ""}
 ${demo ? rewardMap(item, demo, esc) : ""}${demo ? btn("resetDemo", "Reset demo") : ""}</div></section>`;
}
export function rewardMap(item, plan, esc) {
  const body = item.sample && item.topic === "Biology";
  const stops = body
    ? [t("Lung Port"), t("Haemoglobin Hall"), t("Guard Post"), t("Muscle Town")]
    : item.scenes
        .slice(1)
        .map((s, i) =>
          item.readLang && item.readLang !== item.lang
            ? item.reading?.scenes[i + 1]?.heading || t("Scene") + " " + (i + 2)
            : s.heading,
        );
  const icons = [
    "M24 4v18m0-8L12 25m12-11 12 11M18 12Q3 15 4 37Q18 43 18 29ZM30 12Q45 15 44 37Q30 43 30 29Z",
    "M4 18L24 5 44 18ZM6 40H42M10 23V35M24 23V35M38 23V35",
    "M24 4L41 11Q43 33 24 43Q5 33 7 11Z M16 22L23 29 33 17",
    "M4 40H44M8 40V18L18 9 28 18V40M28 23H40V40M15 40V28H21V40M34 23V5L44 9 34 13",
  ];
  return `<div class="world"><div class="tag">${body ? "Bodyville" : esc(item.readTitle || item.title)} · ${plan.done}/4 ${t("unlocked")}</div>
 <ol>${stops.map((name, i) => `<li class="${i < plan.done ? "earned" : ""}"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${i < plan.done ? icons[body ? i : 3] : "M12 20H36V40H12ZM17 20V13a7 7 0 0114 0V20M24 28V33"}"/></svg>${i < plan.done ? esc(name) : t("Review") + " " + (i + 1)}</li>`).join("")}</ol>
 <small>${plan.done ? t("Unlocked") + " · " + esc(stops[plan.done - 1]) : t("Complete a scheduled review to open the first stop.")}</small></div>`;
}
export function demoButton(btn) {
  return (
    btn("bodyville", "Try Bodyville · Blood cells", "book", "secondary") +
    "<small>" +
    t("5 scenes · 10 Indian languages + English") +
    "</small>"
  );
}

// Only forgive one edit in a substantial word. Never guess numbers or short codes.
export function spellingHint(reply, expected) {
  const words = (s) =>
    s
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const given = words(reply),
    key = words(expected);
  if (!key.length || given.length !== key.length) return false;
  const changes = key.filter((word, i) => word !== given[i]);
  if (changes.length !== 1) return false;
  const i = key.findIndex((word, j) => word !== given[j]);
  let a = given[i],
    b = key[i];
  if (b.length < 5 || /\p{N}/u.test(a + b) || Math.abs(a.length - b.length) > 1)
    return false;
  if (a.length > b.length) [a, b] = [b, a];
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  if (a.length !== b.length) return a.slice(at) === b.slice(at + 1);
  return (
    a.slice(at + 1) === b.slice(at + 1) ||
    (a[at] === b[at + 1] &&
      a[at + 1] === b[at] &&
      a.slice(at + 2) === b.slice(at + 2))
  );
}
