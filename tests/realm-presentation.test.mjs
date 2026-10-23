import test from "node:test";
import assert from "node:assert/strict";
import { realmPresentation, realmFor } from "../lib/realmPresentation.js";
import { advanceSession, initialSession } from "../lib/levelSession.js";

test("the onion presentation follows the needle and seven stitches and retains checkpoint progress", () => {
  const rules = { phases: 3, attempts: 3, marksByStage: [1, 3, 4] };
  let session = advanceSession(initialSession(), { type: "start", seed: 5 }, rules);
  let previous = 0;
  for (let count = 1; count <= 8; count++) {
    session = advanceSession(session, { type: "correct" }, rules);
    const visual = realmPresentation("pantano", session);
    assert.ok(visual.progress > previous);
    assert.equal(visual.progress, count / 8);
    assert.equal(visual.solved, count === 8);
    previous = visual.progress;
    if (session.status === "checkpoint") session = advanceSession(session, { type: "continue" }, rules);
  }
});

test("visual feedback never changes a puzzle session or awards a mark for an error", () => {
  const state = Object.freeze({ stage: 1, marks: 2, failures: 1, feedback: "wrong", status: "playing" });
  const visual = realmPresentation("duloc", state);
  assert.equal(visual.feedback, "error");
  assert.equal(visual.progress, 6 / 9);
  assert.equal(visual.solved, false);
  assert.equal(state.feedback, "wrong");
  assert.equal(state.marks, 2);
});

test("all seven locations map to a realm and reflection angles stay finite", () => {
  for (const id of ["luciernagas", "pantano", "bosque", "guardias", "duloc", "torre", "castillo"]) {
    assert.ok(["pantano", "duloc", "castillo"].includes(realmFor(id)));
    const visual = realmPresentation(id, initialSession());
    assert.equal(visual.progress, 0);
    assert.equal(Number.isFinite(visual.angle), true);
  }
  const held = realmPresentation("castillo", { ...initialSession(2), status: "playing", angle: -1.7 });
  assert.equal(held.angle, -1.7);
  assert.equal(held.solved, false);
});
