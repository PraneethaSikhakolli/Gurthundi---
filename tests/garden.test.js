import test from "node:test";
import assert from "node:assert/strict";
import { plantStage } from "../public/js/reading.js";

test("plantStage reflects real reading progress and due reviews without erasing progress", () => {
  const today = "2026-12-29";
  assert.deepEqual(plantStage({ id: "a" }, [], today), {
    stage: "seedling",
    due: false,
    accuracy: null,
    right: 0,
    total: 0,
  });
  assert.equal(
    plantStage({ id: "b", finished: today }, [], today).stage,
    "sapling",
  );
  assert.equal(
    plantStage(
      { id: "c", finished: today, reviews: [{ day: today, right: 1, total: 2 }] },
      [],
      today,
    ).stage,
    "blooming",
  );
  const mastered = plantStage(
    {
      id: "d",
      finished: today,
      days: [today],
      reviews: [{ day: today, right: 4, total: 4 }],
    },
    [],
    today,
  );
  assert.equal(mastered.stage, "fruiting");
  assert.equal(mastered.due, true);
  assert.equal(mastered.accuracy, 100);

  // Missed card sets due lantern but never downgrades an already blooming plant!
  const withDueCard = plantStage(
    { id: "e", recalled: true, days: ["2027-01-05"] },
    [{ readingId: "e", due: "2026-12-29", reviews: [{ right: 0, total: 1 }] }],
    today,
  );
  assert.equal(withDueCard.stage, "blooming");
  assert.equal(withDueCard.due, true);
});
