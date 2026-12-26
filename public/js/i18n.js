import { messages } from "./messages.js";
let labels = {};
export function setLanguage(lang) {
  labels = messages[lang] || {};
  document.documentElement.lang = lang === "od-IN" ? "or-IN" : lang;
}
export function t(key) {
  return Object.hasOwn(labels, key) ? labels[key] : key;
}
