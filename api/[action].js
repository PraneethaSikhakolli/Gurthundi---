import { route } from "../server/route.js";
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const { body, status } = await route(req);
  res.setHeader("X-Request-ID", body.requestId);
  return res.status(status).json(body);
}
