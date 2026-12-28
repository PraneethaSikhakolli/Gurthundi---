import test from "node:test";
import assert from "node:assert/strict";
import { room } from "../server/rooms.js";
import { validResponse } from "../public/domain/contracts.js";

test("Reject invalid room input before network access", async () => {
  const input = {
    op: "join",
    name: "Reader",
    seconds: 60,
    goal: 5,
    code: "0123456789AB",
  };
  for (const patch of [
    { name: "<script>" },
    { goal: 50 },
    { code: "123" },
    { seconds: 301 },
    { op: "sync" },
    { op: "delete" },
  ])
    await assert.rejects(room({ ...input, ...patch }), {
      code: "INVALID_INPUT",
    });
});
test("Room responses validate progress and rendered identifiers", () => {
  const member = {
    id: "a".repeat(24),
    name: "విద్య",
    goal: 5,
    seconds: 50,
    cheers: 1,
    self: false,
    cheered: true,
  };
  const check = (m) =>
    validResponse("room", {
      code: "AA0123456789",
      members: [{ ...member, ...m }],
    });
  assert.ok(check({}));
  assert.ok(!check({ id: "<script>" }));
  assert.ok(!check({ seconds: 301 }));
});
