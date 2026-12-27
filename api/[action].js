import { api, key } from "../server/sarvam.js";

const calls = new Map();
const actions = new Set([
  "scan",
  "transliterate",
  "slide",
  "word",
  "story",
  "listen",
  "voice",
  "lesson",
  "questions",
  "grade",
]);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const action = req.url.split("?")[0].split("/").pop();
  if (action === "status")
    return res.status(200).json({ live: Boolean(key()) });
  if (!actions.has(action))
    return res.status(404).json({ error: "Unknown action" });
  if (req.method !== "POST")
    return res.status(405).json({ error: "POST required" });
  if (
    req.headers.origin &&
    req.headers.origin !== "https://" + req.headers.host
  )
    return res.status(403).json({ error: "Use the Gurthundi website." });
  if (!key())
    return res
      .status(503)
      .json({ error: "Try Bodyville while Sarvam is offline." });
  if (!req.headers["content-type"]?.startsWith("application/json"))
    return res.status(415).json({ error: "JSON required" });
  const ip = req.headers["x-real-ip"] || req.socket.remoteAddress;
  const now = Date.now();
  for (const [id, usage] of calls) if (usage.until <= now) calls.delete(id);
  const usage = calls.get(ip) || { count: 0, until: now + 60000 };
  calls.set(ip, usage);
  if (++usage.count > 35)
    return res.status(429).json({ error: "Take a minute and try again." });
  try {
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body))
      return res.status(400).json({ error: "Check your input." });
    return res.status(200).json(await api(action, body));
  } catch {
    return res.status(400).json({ error: "Check your input and try again." });
  }
}
