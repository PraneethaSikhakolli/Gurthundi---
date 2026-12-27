import { messages } from "./messages.js";
let labels = {};
export let websiteLanguage = "en-IN";
export function setLanguage(lang) {
  websiteLanguage = lang;
  labels = messages[lang] || {};
  document.documentElement.lang = lang === "od-IN" ? "or-IN" : lang;
}
export function t(key) {
  return Object.hasOwn(labels, key) ? labels[key] : key;
}
