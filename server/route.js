import { room } from "./rooms.js";
import { validResponse } from "../public/domain/contracts.js";
import { api, key } from "./sarvam.js";
import { context, failure, httpError } from "../providers/sarvam/client.js";
const calls = new Map();
const actions = new Set([
  "room",
  "scan",
  "transliterate",
  "slide",
  "word",
  "story",
  "listen",
  "voice",
  "dictate",
  "lesson",
  "questions",
  "grade",
  "sense",
  "simplify",
  "summary",
  "teach",
]);
export async function route(req, local = false) {
  const id = crypto.randomUUID(),
    events = [];
  const action = req.url.split("?")[0].split("/").pop();
  if (action === "status")
    return { status: 200, body: { live: Boolean(key()), requestId: id } };
  if (!actions.has(action))
    return {
      status: 404,
      body: { code: "INVALID_INPUT", error: "Unknown action", requestId: id },
    };
  try {
    if (
      req.method !== "POST" ||
      !req.headers["content-type"]?.startsWith("application/json")
    )
      throw httpError(400);
    if (
      req.headers.origin &&
      req.headers.origin !== (local ? "http://" : "https://") + req.headers.host
    )
      throw httpError(400);
    const ip = local
      ? req.socket.remoteAddress
      : req.headers["x-real-ip"] || req.socket.remoteAddress;
    const now = Date.now();
    for (const [k, v] of calls) if (v.until <= now) calls.delete(k);
    const bucket = (action === "room" ? "room:" : "study:") + ip;
    const usage = calls.get(bucket) || { count: 0, until: now + 60000 };
    calls.set(bucket, usage);
    if (++usage.count > (action === "room" ? 360 : 120)) throw httpError(429);
    if (action === "room")
      return {
        status: 200,
        body: { ...(await room(req.body)), requestId: id },
      };
    if (!local && !key()) throw httpError(401);
    const data = await context.run({ id, events }, () => api(action, req.body));
    if (!validResponse(action, data)) throw httpError(502);
    return {
      status: 200,
      body: {
        ...data,
        requestId: id,
        metrics: events.map(({ model, status, ms }) => ({ model, status, ms })),
      },
    };
  } catch (e) {
    return failure(e, id);
  }
}
