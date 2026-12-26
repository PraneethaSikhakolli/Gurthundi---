import { t } from "./i18n.js";
const paths = {
  book: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
  library: "M4 4v16M9 4v16M14 5l5 15M3 8h7",
  recall: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v6l3 2",
  fire: "M12 2c1 6-9 9-7 15a7.5 7.5 0 0 0 14-5l-2-4-2 4q1-6-3-10Z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3M12 17h.01",
  upload: "M12 16V3m-6 6 6-6 6 6M3 15v5h18v-5",
  text: "M4 7V4h16v3M12 4v16m-4 0h8",
  lang: "M2 5h12M8 2v3m3 0Q10 14 3 17M5 9l6 6m1 6 5-13 5 13m-8-5h6",
  camera:
    "M3 6h4l2-3h6l2 3h4q1 0 1 2v11q0 1-2 1H4q-2 0-2-1V8q0-2 1-2M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  file: "M3 5h7l2 3h9v12H3Z M3 10h18",
  right: "M5 12h14m-6-6 6 6-6 6",
  back: "M19 12H5m6 6-6-6 6-6",
  mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 11a7 7 0 0 0 14 0m-7 7v4",
  sound: "M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q6 7 0 14",
  stop: "M5 5h14v14H5Z",
};
const icon = (k) =>
  k
    ? '<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="' +
      paths[k] +
      '"/></svg>'
    : "";
const btn = (action, label, i = "", cl = "") =>
  '<button class="' +
  cl +
  '" data-do="' +
  action +
  '">' +
  icon(i) +
  t(label) +
  "</button>";

export { icon, btn };
