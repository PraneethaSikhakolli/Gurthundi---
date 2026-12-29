import { validGoal } from "../public/domain/contracts.js";
import { randomBytes, createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { AppError, httpError } from "../providers/sarvam/client.js";

const config = {
  ...(existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {}),
  ...process.env,
};
const invalid = () => {
  throw httpError(400);
};
const unavailable = () =>
  new AppError("ROOM_UNAVAILABLE", 503, "Room unavailable");
const digest = (value) => createHash("sha256").update(value).digest("hex");

async function store(method, query, data) {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, ROOM_SERVER_KEY } = config;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !ROOM_SERVER_KEY)
    throw unavailable();
  const response = await fetch(
    SUPABASE_URL + "/rest/v1/reading_rooms?" + query,
    {
      method,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        "x-room-key": ROOM_SERVER_KEY,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(6000),
      redirect: "error",
    },
  ).catch(() => {
    throw unavailable();
  });
  if (!response.ok) throw unavailable();
  const rows = await response.json();
  if (!Array.isArray(rows)) throw unavailable();
  return rows[0];
}

export async function room(input) {
  const { op, code, name, seconds, goal, target, token } = input || {};
  if (!["create", "join", "sync", "leave", "cheer", "takeaway"].includes(op))
    invalid();
  if (
    op !== "create" &&
    !/^[A-F0-9]{12}$/.test(typeof code === "string" ? code : "")
  )
    invalid();
  const enter = op === "create" || op === "join";
  if (
    enter &&
    (typeof name !== "string" ||
      !/^\p{L}[\p{L}\p{M}\p{N} _-]{0,23}$/u.test(name))
  )
    invalid();
  if (!enter && (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)))
    invalid();
  if (
    !validGoal(goal) ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > goal * 60
  )
    invalid();
  const secret = enter ? randomBytes(32).toString("hex") : token;
  const hash = digest(secret);
  const id = hash.slice(0, 24);
  const key =
    op === "create" ? randomBytes(6).toString("hex").toUpperCase() : code;
  const query = "code=eq." + key;
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = op === "create" ? { members: [] } : await store("GET", query);
    if (!row) throw new AppError("ROOM_EXPIRED", 404, "Room unavailable");
    let members = row.members;
    if (enter) {
      if (members.length >= 8)
        throw new AppError("ROOM_FULL", 409, "Room full");
      members.push({ id, hash, name, cheers: [], seconds, goal });
    }
    const me = members.find((m) => m.hash === hash);
    if (!me) throw new AppError("ROOM_EXPIRED", 404, "Room unavailable");
    let change = enter || me.seconds !== seconds || me.goal !== goal;
    Object.assign(me, { seconds, goal });
    if (op === "cheer") {
      const friend = members.find((m) => m.id === target && m !== me);
      if (!friend) invalid();
      if (!friend.cheers.includes(id)) {
        friend.cheers.push(id);
        change = true;
      }
    }
    if (op === "leave") {
      members = members.filter((m) => m !== me);
      change = true;
    }
    // End the shared session when all readers have met their own daily goals.
    let until = members.find((m) => m.until)?.until;
    if (
      !until &&
      members.length >= 2 &&
      members.every((m) => m.seconds === m.goal * 60)
    ) {
      until = Date.now() + 60000;
      change = true;
    }
    if (until) for (const member of members) member.until = until;
    if (op === "takeaway") {
      if (
        !until ||
        Date.now() > until ||
        me.note ||
        typeof input.note !== "string" ||
        !input.note.trim() ||
        input.note.length > 240
      )
        invalid();
      me.note = input.note.trim();
      change = true;
    }
    if (change) {
      const filter = query + "&revision=eq." + row.revision;
      const saved =
        op === "create"
          ? await store("POST", "", { code: key, members })
          : members.length
            ? await store("PATCH", filter, {
                members,
                revision: row.revision + 1,
              })
            : await store("DELETE", filter);
      if (!saved) continue;
    }
    return {
      code: key,
      until: op === "leave" ? 0 : until || 0,
      ...(enter ? { token: secret } : {}),
      members:
        op === "leave"
          ? []
          : members.map((m) => ({
              id: m.id,
              name: m.name,
              note: m.note || "",
              seconds: m.seconds,
              goal: m.goal,
              self: m === me,
              cheers: m.cheers.length,
              cheered: m.cheers.includes(id),
            })),
    };
  }
  throw unavailable();
}
