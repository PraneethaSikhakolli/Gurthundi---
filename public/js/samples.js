const samples = [
  {
    title: "Why We Sleep",
    category: "Science",
    text: "Studying late can feel productive, but sleep is part of learning too. During deep sleep, the brain replays patterns of activity from earlier in the day. This replay helps stabilize new memories. Think of learning a piano sequence. After a night of sleep, you may find the same sequence easier to play, even without extra practice.",
    explanation:
      "The sleeping brain revisits what you learned while awake. This replay helps new memories stick.",
    question: "How does deep sleep help you remember a new skill?",
    answer:
      "The brain replays activity from practice, helping to strengthen the memory.",
    terms: [
      "replay",
      "repeat",
      "revisit",
      "practice again",
      "rehears",
      "strengthen",
      "stabiliz",
    ],
  },
  {
    title: "The Hidden Forest",
    category: "Nature",
    text: "Below the forest floor, fine fungal threads wrap around or grow into tree roots. The threads extend far beyond the reach of the roots and collect water and minerals. In exchange, trees supply the fungi with sugars made from sunlight. This partnership is called mycorrhiza.",
    explanation:
      "Fungi extend the reach of tree roots. Trees pay for the extra water and minerals with sugar.",
    question: "What do trees give fungi in exchange for water and minerals?",
    answer: "Trees supply sugars made through photosynthesis.",
    terms: ["sugar", "glucose", "carbohydrate"],
  },
  {
    title: "Power of Habits",
    category: "Psychology",
    text: "A new habit is easier to start when it follows something you already do. For example, put a book beside your breakfast cup and read one page after your first sip of tea. The familiar action becomes a cue for the new one. Over time the cup itself can remind you to read.",
    explanation:
      "Attach one small reading action to a routine you already have. The routine becomes a reminder.",
    question:
      "Why might leaving a book beside your breakfast cup help you read more?",
    answer: "The familiar routine acts as a cue or reminder to read.",
    terms: ["cue", "trigger", "remind", "signal", "prompt"],
  },
];
function art(i) {
  const a = [
    '<circle cx="52" cy="28" r="19" fill="#ffe7a8"/><circle cx="60" cy="21" r="17" fill="#334a69"/><path d="M0 63L22 42 45 65 57 53 80 76V90H0" fill="#8797ac"/><path d="M0 58L29 77 58 61 80 70V90H0" fill="#132941"/>',
    '<circle cx="39" cy="32" r="21" fill="#fff0bc"/>' +
      [0, 1, 2, 3, 4, 5, 6]
        .map(
          (j) =>
            '<path fill="' +
            (j % 2 ? "#497969" : "#1c5043") +
            '" transform="translate(' +
            (j * 14 - 4) +
            " " +
            (10 + ((j * 9) % 31)) +
            ')" d="M0 0l-10 25h5l-12 22h8l-13 23H22L9 47h8L5 25h5Z"/>',
        )
        .join("") +
      '<path d="M0 70Q35 87 80 63V90H0" fill="#123c36"/>',
    '<circle cx="40" cy="33" r="21" fill="#df6434"/><path d="M0 40Q20 38 80 65V90H0" fill="#e69256"/><path d="M0 78Q50 43 80 45V90H0" fill="#a74e31"/><path d="M0 60Q50 63 80 83V90H0" fill="#63312b"/>',
  ];
  return (
    '<svg class="art" viewBox="0 0 80 90" preserveAspectRatio="xMidYMid slice"><rect width="80" height="90" fill="' +
    ["#334a69", "#bbd4b9", "#ffda99"][i] +
    '"/>' +
    a[i] +
    Array.from(
      { length: 25 },
      (_, j) =>
        '<circle cx="' +
        ((j * 17) % 80) +
        '" cy="' +
        ((j * 29) % 55) +
        '" r=".7" fill="ivory"/>',
    ).join("") +
    "</svg>"
  );
}

export { samples, art };
