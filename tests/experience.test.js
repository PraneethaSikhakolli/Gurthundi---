import assert from "node:assert/strict";
import test from "node:test";
import { recapFor } from "../public/ui/focus.js";
import { play } from "../public/ui/client.js";
import { api } from "../server/sarvam.js";
import { messages } from "../public/js/messages.js";
import { readings } from "../public/domain/samples.js";
import { room } from "../server/rooms.js";

test("Concurrent recap actions reuse one request and retry errors", async () => {
  let count = 0;
  const item = { id: "1", lang: "te-IN" };
  const call = async () => ++count;
  const run = (n) => recapFor(item, n, "same", call);
  assert.deepEqual(await Promise.all([run(0), run(0)]), [1, 1]);
  assert.equal(await run(1), 2);
  item.lang = "en-IN";
  await assert.rejects(
    recapFor(item, 0, "same", async () => {
      throw Error();
    }),
  );
  assert.equal(await run(0), 3);
});
test("An interrupted pronunciation restores the actual SVG and label", async () => {
  const icon = {},
    label = {};
  const button = {
    dataset: {},
    childNodes: [icon, label],
    replaceChildren(...children) {
      this.childNodes = children;
    },
  };
  await assert.rejects(
    play(
      "text",
      "en-IN",
      async () => {
        button.childNodes = [];
        throw Error();
      },
      1,
      button,
    ),
  );
  assert.deepEqual(button.childNodes, [icon, label]);
});
test("Every locale has starter card titles and controls", () => {
  for (const locale of Object.values(messages))
    for (const key of [
      "10 Indian languages + English",
      "Try a 2-minute read",
      "Try a sample",
      ...readings.map((r) => r.title),
    ])
      assert.ok(locale[key]);
});
test("Lookups validate the selected occurrence and send its sentence", async (t) => {
  const prior = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "offline-test";
  t.after(() => {
    if (prior) process.env.SARVAM_API_KEY = prior;
    else delete process.env.SARVAM_API_KEY;
  });
  const context = "She visited the bank. A tree grew by the river bank.";
  const offset = context.lastIndexOf("bank");
  t.mock.method(globalThis, "fetch", async (_, opts) => {
    const input = JSON.parse(JSON.parse(opts.body).messages[1].content);
    assert.equal(input.offset, offset);
    assert.equal(input.sentence, "A tree grew by the river bank.");
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"meaning":"Edge of a river."}' } }],
      }),
    };
  });
  await assert.rejects(api("word", { word: "bank", context, offset: 1 }));
  await api("word", { word: "bank", context, offset });
});
test("A room requires a membership token for takeaways", async () => {
  await assert.rejects(
    room({
      op: "takeaway",
      note: "My idea",
      code: "1234567890AB",
      goal: 5,
      seconds: 300,
    }),
    { code: "INVALID_INPUT" },
  );
});
